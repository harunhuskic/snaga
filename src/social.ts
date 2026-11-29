import { z } from "zod";
import { getCloudClient } from "./cloud";
import { localDate, today, type Lang, type WorkoutSession } from "./domain";
import { trainingRank } from "./ranks";

const handleSchema = z.string().regex(/^[a-z0-9_]{3,20}$/).refine(value => value === value.trim());
export const validHandle = (handle: string) => handleSchema.safeParse(handle).success;
const identitySchema = z.object({ user_id: z.string().uuid(), handle: handleSchema, display_name: z.string().min(1).max(40) });
const profileSchema = identitySchema.extend({ weekly_days: z.number().int().min(0).max(7), xp: z.number().int().nonnegative(), updated_at: z.string() });
export type SocialProfile = z.infer<typeof profileSchema>;
const friendshipSchema = identitySchema.extend({ requester: z.string().uuid(), addressee: z.string().uuid(), status: z.enum(["pending", "accepted"]) });
export type Friendship = z.infer<typeof friendshipSchema>;
export const workoutSummarySchema = z.object({
  title: z.string().max(150), date: z.string().date(), working_sets: z.number().int().min(0).max(900),
  exercises: z.number().int().min(0).max(30), best_set: z.string().max(200), volume_kg: z.number().finite().min(0).max(450000000),
  note: z.string().max(280).optional(),
}).strict();
export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;
const postSchema = z.object({ id: z.string().uuid(), owner: z.string().uuid(), created_at: z.string(), summary: workoutSummarySchema,
  social_profiles: identitySchema, social_likes: z.array(z.object({ user_id: z.string().uuid() })) });
export type SocialPost = z.infer<typeof postSchema>;
export type FeedCursor = { created_at: string; id: string };
export const feedPageSize = 20;

/** Only this allow-list leaves the device. Session notes are never copied. */
export function buildWorkoutSummary(session: WorkoutSession, note = "", lang: Lang = "en"): WorkoutSummary {
  if (!session.finishedAt || !Number.isFinite(Date.parse(session.finishedAt))) throw new Error("Finish the workout before sharing.");
  let workingSets = 0, exercises = 0, volume = 0;
  let best: { text: string; score: number } | undefined;
  for (const exercise of session.exercises) {
    if (exercise.skipped) continue;
    let counted = false;
    for (const set of exercise.sets) {
      if (!set.done || set.warmup || (set.reps <= 0 && set.seconds <= 0)) continue;
      workingSets++; counted = true; volume += set.load * set.reps;
      const score = set.load * set.reps || set.reps || set.seconds;
      if (!best || score > best.score) best = { score, text: `${lang === "bs" ? exercise.nameBs : exercise.name}: ${set.reps > 0 ? `${set.load} kg × ${set.reps}` : `${set.seconds} s`}`.slice(0, 200) };
    }
    if (counted) exercises++;
  }
  return workoutSummarySchema.parse({ title: session.title, date: session.date, working_sets: workingSets, exercises, best_set: best?.text ?? "", volume_kg: Math.round(volume * 100) / 100, ...(note.trim() ? { note: note.trim() } : {}) });
}

export function socialStats(workouts: WorkoutSession[], asOf = today()) {
  const date = new Date(`${asOf}T12:00:00`);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  const stats_week = localDate(date);
  return { xp: trainingRank(workouts, asOf).xp, weekly_days: trainingRank(workouts.filter(session => session.date >= stats_week), asOf).days, stats_week };
}

async function clientFor(userId: string) {
  const client = getCloudClient();
  if (!client) throw new Error("Cloud is not configured.");
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  if (data.user?.id !== userId) throw new Error("Account changed. Reopen Friends.");
  return client;
}
function checked<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}
export async function getSocialProfile(userId: string): Promise<SocialProfile | null> {
  const client = await clientFor(userId);
  const data = checked(await client.from("social_profiles").select("*").eq("user_id", userId).maybeSingle());
  return data ? profileSchema.parse(data) : null;
}
export async function saveSocialProfile(userId: string, handle: string, displayName: string, existing: boolean) {
  handleSchema.parse(handle);
  const display_name = z.string().trim().min(1).max(40).parse(displayName);
  const client = await clientFor(userId);
  checked(existing
    ? await client.from("social_profiles").update({ handle, display_name, updated_at: new Date().toISOString() }).eq("user_id", userId)
    : await client.from("social_profiles").insert({ user_id: userId, handle, display_name }));
}
export async function publishSocialStats(userId: string, workouts: WorkoutSession[]) {
  const client = await clientFor(userId);
  checked(await client.from("social_profiles").update({ ...socialStats(workouts), updated_at: new Date().toISOString() }).eq("user_id", userId));
}
export async function findProfile(userId: string, handle: string) {
  handleSchema.parse(handle);
  const client = await clientFor(userId);
  const rows = identitySchema.array().parse(checked(await client.rpc("find_profile", { p_handle: handle })));
  return rows[0] ?? null;
}
export async function sendFriendRequest(userId: string, handle: string) {
  const target = await findProfile(userId, handle);
  if (!target) throw new Error("No available profile with that handle.");
  if (target.user_id === userId) throw new Error("Choose someone else's handle.");
  const client = await clientFor(userId);
  checked(await client.from("friendships").insert({ requester: userId, addressee: target.user_id }));
}
export async function listFriends(userId: string): Promise<Friendship[]> {
  const client = await clientFor(userId);
  return friendshipSchema.array().parse(checked(await client.rpc("list_social_friends")));
}
export async function acceptFriend(userId: string, requester: string) {
  const client = await clientFor(userId);
  checked(await client.from("friendships").update({ status: "accepted" }).eq("requester", requester).eq("addressee", userId).eq("status", "pending"));
}
/** Declining, cancelling and unfriending all remove the same relationship. */
export async function removeFriend(userId: string, friendship: Pick<Friendship, "requester" | "addressee">) {
  if (friendship.requester !== userId && friendship.addressee !== userId) throw new Error("Not your friendship.");
  const client = await clientFor(userId);
  checked(await client.from("friendships").delete().eq("requester", friendship.requester).eq("addressee", friendship.addressee));
}
export async function blockUser(userId: string, target: string) {
  const client = await clientFor(userId);
  checked(await client.rpc("block_social_user", { p_target: target }));
}
export async function getFeed(userId: string, cursor?: FeedCursor): Promise<SocialPost[]> {
  const client = await clientFor(userId);
  let query = client.from("social_posts").select("id,owner,created_at,summary,social_profiles(user_id,handle,display_name),social_likes(user_id)").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(feedPageSize);
  if (cursor) {
    const id = z.string().uuid().parse(cursor.id);
    const created = z.string().datetime({ offset: true }).parse(cursor.created_at);
    query = query.or(`created_at.lt.${created},and(created_at.eq.${created},id.lt.${id})`);
  }
  return postSchema.array().parse(checked(await query));
}
export async function shareWorkout(userId: string, session: WorkoutSession, note = "", lang: Lang = "en") {
  return publishWorkoutSummary(userId, buildWorkoutSummary(session, note, lang));
}
export async function publishWorkoutSummary(userId: string, summary: WorkoutSummary) {
  const payload = workoutSummarySchema.parse(summary);
  const client = await clientFor(userId);
  checked(await client.from("social_posts").insert({ owner: userId, kind: "workout", summary: payload }));
}
export async function deletePost(userId: string, postId: string) {
  const client = await clientFor(userId);
  checked(await client.from("social_posts").delete().eq("id", postId).eq("owner", userId));
}
export async function setPostLike(userId: string, postId: string, liked: boolean) {
  const client = await clientFor(userId);
  checked(liked ? await client.from("social_likes").insert({ post_id: postId, user_id: userId })
    : await client.from("social_likes").delete().eq("post_id", postId).eq("user_id", userId));
}
export async function friendLeaderboard(userId: string): Promise<SocialProfile[]> {
  const client = await clientFor(userId);
  return profileSchema.array().parse(checked(await client.rpc("friend_leaderboard")));
}
export async function reportContent(userId: string, target: { userId: string } | { postId: string }, reason: string) {
  const client = await clientFor(userId);
  checked(await client.from("report_content").insert({ reporter: userId, ...("userId" in target ? { target_user: target.userId } : { target_post: target.postId }), reason: z.string().trim().min(1).max(500).parse(reason) }));
}
