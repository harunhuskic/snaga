import { useCallback, useEffect, useRef, useState } from "react";
import { tr, type Lang } from "./domain";
import { useFitnessStore } from "./store";
import { useTabIndicator } from "./fluid-ui";
import Sheet from "./Sheet";
import { acceptFriend, blockUser, buildWorkoutSummary, deletePost, feedPageSize, friendLeaderboard, getFeed, getSocialProfile, listFriends, publishSocialStats, publishWorkoutSummary, removeFriend, reportContent, saveSocialProfile, sendFriendRequest, setPostLike, validHandle, type Friendship, type SocialPost, type SocialProfile, type WorkoutSummary } from "./social";

type Cloud = { configured: boolean; userId: string | null; userEmail: string | null };
type Tab = "feed" | "friends" | "leaderboard";
type Action = { kind: "remove" | "block"; friend: Friendship } | { kind: "delete"; post: SocialPost } | { kind: "report"; target: { userId: string } | { postId: string } };

export default function Friends({ lang, cloud }: { lang: Lang; cloud: Cloud }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  if (!cloud.configured || !cloud.userId) return <section className="panel stack"><span className="eyebrow">{t("Your training circle", "Vaš krug treninga")}</span><h2>{t("Friends need an account", "Za prijatelje je potreban račun")}</h2><p>{t("Open Settings → Account to sign in. Your journal stays private; nothing is posted automatically.", "Otvorite Postavke → Račun i prijavite se. Vaš dnevnik ostaje privatan; ništa se ne objavljuje automatski.")}</p></section>;
  return <SignedInFriends key={cloud.userId} lang={lang} userId={cloud.userId} />;
}

function Summary({ summary, lang }: { summary: WorkoutSummary; lang: Lang }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  return <div className="social-summary stack compact"><h3>{summary.title || t("Workout", "Trening")}</h3><time dateTime={summary.date}>{summary.date}</time><dl className="social-numbers"><div><dt>{t("Working sets", "Radne serije")}</dt><dd>{summary.working_sets}</dd></div><div><dt>{t("Exercises", "Vježbe")}</dt><dd>{summary.exercises}</dd></div><div><dt>{t("Volume (kg × reps)", "Volumen (kg × ponavljanja)")}</dt><dd>{summary.volume_kg.toLocaleString(lang === "bs" ? "bs-BA" : "en")}</dd></div></dl>{summary.best_set && <p>{t("Best logged set", "Najbolja zabilježena serija")}: {summary.best_set}</p>}{summary.note && <p className="social-note">{summary.note}</p>}</div>;
}

function SignedInFriends({ lang, userId }: { lang: Lang; userId: string }) {
  const { state: { workouts } } = useFitnessStore();
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [tab, setTab] = useState<Tab>("feed");
  const nav = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<SocialProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  useTabIndicator(nav, loaded && profile ? tab : "loading");
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [leaders, setLeaders] = useState<SocialProfile[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const alive = useRef(true);
  const version = useRef(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [editing, setEditing] = useState(false);
  const [friendHandle, setFriendHandle] = useState("");
  const [sharing, setSharing] = useState(false);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<WorkoutSummary | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const recent = workouts.filter(workout => workout.finishedAt && Number.isFinite(Date.parse(workout.finishedAt)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.finishedAt!.localeCompare(a.finishedAt!)).slice(0, 30);
  const selectedWorkout = recent.find(workout => workout.id === selected);

  const refresh = useCallback(async () => {
    const request = ++version.current;
    const own = await getSocialProfile(userId);
    if (own) await publishSocialStats(userId, workouts);
    const [relationships, feed, board] = own ? await Promise.all([listFriends(userId), getFeed(userId), friendLeaderboard(userId)]) : [[], [], []];
    if (!alive.current || request !== version.current) return;
    setProfile(own); setFriends(relationships); setPosts(feed); setLeaders(board); setMore(feed.length === feedPageSize); setLoaded(true);
    if (own) { setHandle(own.handle); setDisplayName(own.display_name); }
  }, [userId, workouts]);
  useEffect(() => {
    alive.current = true;
    void refresh().catch(err => { if (alive.current) setError(err instanceof Error ? err.message : String(err)); });
    return () => { alive.current = false; version.current++; };
  }, [refresh]);

  async function run(task: () => Promise<void>, reload = true) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try { await task(); if (reload) await refresh(); }
    catch (err) { if (alive.current) setError(err instanceof Error ? err.message : String(err)); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  function profileForm() {
    return <form className="stack" onSubmit={event => { event.preventDefault(); void run(async () => { await saveSocialProfile(userId, handle, displayName, !!profile); setEditing(false); }); }}>
      <label className="field">{t("Handle", "Korisničko ime")}<input autoComplete="off" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={20} pattern="[a-z0-9_]{3,20}" required value={handle} onChange={event => setHandle(event.target.value.toLowerCase())} aria-describedby="social-handle-help" /></label>
      <small id="social-handle-help">{t("3–20 lowercase letters, numbers or underscores. Share this exact handle with friends.", "3–20 malih slova, brojeva ili donjih crta. Podijelite tačno ovo korisničko ime s prijateljima.")}</small>
      <label className="field">{t("Display name", "Ime za prikaz")}<input autoComplete="nickname" required maxLength={40} value={displayName} onChange={event => setDisplayName(event.target.value)} /></label>
      <p className="notice">{t("Only accepted friends see your posts, weekly training days and total XP. People with your exact handle can find your name. No journal entries are shared automatically.", "Samo prihvaćeni prijatelji vide Vaše objave, sedmične dane treninga i ukupni XP. Osobe s Vašim tačnim korisničkim imenom mogu pronaći Vaše ime. Zapisi iz dnevnika se ne dijele automatski.")}</p>
      <button className="btn primary" disabled={busy || !validHandle(handle) || !displayName.trim()}>{t("Save profile", "Spremite profil")}</button>
    </form>;
  }
  const errors = error && <div className="notice" role="alert"><strong>{t("Could not complete this. Check your connection and try again.", "Radnja nije dovršena. Provjerite vezu i pokušajte ponovo.")}</strong><p>{error}</p></div>;
  if (!loaded) return <section className="panel stack"><h2>{t("Friends", "Prijatelji")}</h2>{errors || <p role="status">{t("Loading your circle…", "Učitavanje Vašeg kruga…")}</p>}{error && <button className="btn secondary" disabled={busy} onClick={() => void run(async () => undefined)}>{t("Try again", "Pokušajte ponovo")}</button>}</section>;
  if (!profile) return <section className="panel stack"><span className="eyebrow">{t("Private by default", "Privatno od početka")}</span><h2>{t("Pick your handle", "Odaberite korisničko ime")}</h2>{errors}{profileForm()}</section>;

  async function confirmAction() {
    if (!action) return;
    if (action.kind === "remove") await removeFriend(userId, action.friend);
    if (action.kind === "block") await blockUser(userId, action.friend.user_id);
    if (action.kind === "delete") await deletePost(userId, action.post.id);
    if (action.kind === "report") { await reportContent(userId, action.target, reason); setNotice(t("Report sent for review.", "Prijava je poslana na pregled.")); }
    setAction(null); setReason("");
  }
  return <section className="social-screen stack" aria-busy={busy}>
    <header className="panel social-heading"><div><span className="eyebrow">{t("Your training circle", "Vaš krug treninga")}</span><h2>{t("Friends", "Prijatelji")}</h2><p>@{profile.handle}</p></div><button className="btn secondary small" disabled={busy} onClick={() => setEditing(true)}>{t("Edit profile", "Uredite profil")}</button></header>
    {errors}{notice && <p className="notice" role="status">{notice}</p>}
    <div ref={nav} className="tabs" aria-label={t("Friends sections", "Odjeljci prijatelja")}>
      {([['feed', 'Feed', 'Objave'], ['friends', 'Friends', 'Prijatelji'], ['leaderboard', 'Leaderboard', 'Poredak']] as const).map(([id, en, bs]) => <button key={id} className={`chip ${tab === id ? "active" : ""}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{t(en, bs)}</button>)}
    </div>
    <button className="btn secondary small social-refresh" disabled={busy} onClick={() => void run(async () => undefined)}>{t("Refresh", "Osvježite")}</button>
    {tab === "feed" && <div className="stack">
      <div className="panel stack compact"><p>{t("A small circle, not a public feed. Share only the workouts you choose.", "Mali krug, ne javne objave. Podijelite samo treninge koje Vi odaberete.")}</p><button className="btn primary" disabled={busy || !recent.length} onClick={() => { setSelected(recent[0]?.id ?? ""); setNote(""); setPreview(null); setSharing(true); }}>{t("Share a workout", "Podijelite trening")}</button>{!recent.length && <small>{t("Finish a workout first; it will appear here to share.", "Prvo završite trening; zatim ga ovdje možete podijeliti.")}</small>}</div>
      {!posts.length && <p className="notice">{t("No posts yet. Add a friend by their exact handle, or share your first workout.", "Još nema objava. Dodajte prijatelja pomoću tačnog korisničkog imena ili podijelite prvi trening.")}</p>}
      {posts.map(post => {
        const liked = post.social_likes.some(like => like.user_id === userId);
        return <article className="panel social-post stack" key={post.id}><header><strong>{post.social_profiles.display_name}</strong><span className="muted"> @{post.social_profiles.handle}</span></header><Summary summary={post.summary} lang={lang} /><div className="row wrap"><button className="btn secondary small" aria-pressed={liked} disabled={busy} onClick={() => void run(async () => { await setPostLike(userId, post.id, !liked); setPosts(current => current.map(item => item.id === post.id ? { ...item, social_likes: liked ? item.social_likes.filter(like => like.user_id !== userId) : [...item.social_likes, { user_id: userId }] } : item)); }, false)}>{liked ? t("Liked", "Sviđa Vam se") : t("Like", "Sviđa mi se")} · {post.social_likes.length}</button>{post.owner === userId ? <button className="btn secondary small" disabled={busy} onClick={() => setAction({ kind: "delete", post })}>{t("Delete post", "Obrišite objavu")}</button> : <button className="btn secondary small" disabled={busy} onClick={() => { setReason(""); setAction({ kind: "report", target: { postId: post.id } }); }}>{t("Report", "Prijavite")}</button>}</div></article>;
      })}
      {more && <button className="btn secondary" disabled={busy} onClick={() => void run(async () => { const next = await getFeed(userId, posts[posts.length - 1]); setPosts(current => [...current, ...next]); setMore(next.length === feedPageSize); }, false)}>{t("Load older posts", "Učitajte starije objave")}</button>}
    </div>}
    {tab === "friends" && <div className="stack"><form className="panel stack" onSubmit={event => { event.preventDefault(); void run(async () => { await sendFriendRequest(userId, friendHandle); setFriendHandle(""); setNotice(t("Friend request sent.", "Zahtjev za prijateljstvo je poslan.")); }); }}><h3>{t("Add by exact handle", "Dodajte tačnim korisničkim imenom")}</h3><label className="field">{t("Friend's handle (without @)", "Korisničko ime prijatelja (bez @)")}<input required autoCapitalize="none" autoComplete="off" spellCheck={false} minLength={3} maxLength={20} pattern="[a-z0-9_]{3,20}" value={friendHandle} onChange={event => setFriendHandle(event.target.value.toLowerCase())} /></label><button className="btn primary" disabled={busy || !validHandle(friendHandle)}>{t("Send request", "Pošaljite zahtjev")}</button></form>
      {!friends.length && <p className="notice">{t("Your circle is empty. Ask a friend for their Snaga handle.", "Vaš krug je prazan. Zatražite Snaga korisničko ime prijatelja.")}</p>}
      {friends.map(friend => <article className="panel stack compact" key={friend.user_id}><h3>{friend.display_name} <small>@{friend.handle}</small></h3><p>{friend.status === "accepted" ? t("Friends", "Prijatelji") : friend.addressee === userId ? t("Wants to be your friend", "Želi biti Vaš prijatelj") : t("Request sent · awaiting acceptance", "Zahtjev poslan · čeka prihvatanje")}</p><div className="row wrap">
        {friend.status === "pending" && friend.addressee === userId && <button className="btn primary small" disabled={busy} onClick={() => void run(() => acceptFriend(userId, friend.requester))}>{t("Accept", "Prihvatite")}</button>}
        <button className="btn secondary small" disabled={busy} onClick={() => setAction({ kind: "remove", friend })}>{friend.status === "accepted" ? t("Remove", "Uklonite") : friend.addressee === userId ? t("Decline", "Odbijte") : t("Cancel request", "Otkažite zahtjev")}</button>
        <button className="btn secondary small" disabled={busy} onClick={() => setAction({ kind: "block", friend })}>{t("Block", "Blokirajte")}</button><button className="btn secondary small" disabled={busy} onClick={() => { setReason(""); setAction({ kind: "report", target: { userId: friend.user_id } }); }}>{t("Report", "Prijavite")}</button>
      </div></article>)}
    </div>}
    {tab === "leaderboard" && <div className="panel stack"><h3>{t("Consistency, not strength", "Dosljednost, ne snaga")}</h3><p>{t("This week's distinct training days, then total XP. One training day earns 100 XP; extra workouts on the same day earn no extra XP. Rest is part of training. Stats are self-reported and update when friends open this page.", "Različiti dani treninga ove sedmice, zatim ukupni XP. Jedan dan treninga donosi 100 XP; dodatni treninzi istog dana ne donose više XP-a. Odmor je dio treninga. Podaci su samostalno uneseni i ažuriraju se kada prijatelji otvore ovu stranicu.")}</p><ol className="social-leaderboard">{leaders.map(person => <li key={person.user_id}><div><strong>{person.display_name}{person.user_id === userId ? t(" (you)", " (Vi)") : ""}</strong><small>@{person.handle}</small></div><div><strong>{person.weekly_days} {t("days", "dana")}</strong><small>{person.xp.toLocaleString()} XP</small></div></li>)}</ol></div>}
    {editing && <Sheet labelledBy="social-edit-title" onClose={() => setEditing(false)} header={dismiss => <div className="row between"><h2 id="social-edit-title">{t("Edit profile", "Uredite profil")}</h2><button className="btn secondary small" disabled={busy} onClick={dismiss}>{t("Close", "Zatvorite")}</button></div>}>{errors}{profileForm()}</Sheet>}
    {sharing && <Sheet labelledBy="social-share-title" onClose={() => setSharing(false)} header={dismiss => <div className="row between"><h2 id="social-share-title">{preview ? t("Preview for friends", "Pregled za prijatelje") : t("Share a workout", "Podijelite trening")}</h2><button className="btn secondary small" disabled={busy} onClick={dismiss}>{t("Close", "Zatvorite")}</button></div>}>{errors}{preview ? <><Summary summary={preview} lang={lang} /><p className="notice">{t("Only accepted friends can see this post. The preview is everything being shared.", "Samo prihvaćeni prijatelji mogu vidjeti ovu objavu. Dijeli se isključivo sadržaj ovog pregleda.")}</p><div className="row wrap"><button className="btn secondary" disabled={busy} onClick={() => setPreview(null)}>{t("Back", "Nazad")}</button><button className="btn primary" disabled={busy} onClick={() => void run(async () => { await publishWorkoutSummary(userId, preview); setSharing(false); setNotice(t("Workout shared with friends.", "Trening je podijeljen s prijateljima.")); })}>{t("Share with friends", "Podijelite s prijateljima")}</button></div></> : <form className="stack" onSubmit={event => { event.preventDefault(); if (selectedWorkout) { try { setPreview(buildWorkoutSummary(selectedWorkout, note, lang)); setError(""); } catch (err) { setError(err instanceof Error ? err.message : String(err)); } } }}><label className="field">{t("Recent finished workout", "Nedavni završeni trening")}<select value={selected} onChange={event => setSelected(event.target.value)}>{recent.map(workout => <option key={workout.id} value={workout.id}>{workout.date} · {workout.title || t("Workout", "Trening")}</option>)}</select></label><label className="field">{t("Optional note for this post", "Neobavezna poruka za ovu objavu")}<textarea maxLength={280} rows={3} value={note} onChange={event => setNote(event.target.value)} /></label><small>{note.length}/280 · {t("Your private workout notes are never included.", "Vaše privatne bilješke o treningu se nikada ne uključuju.")}</small><button className="btn primary" disabled={!selectedWorkout}>{t("Preview", "Pregledajte")}</button></form>}</Sheet>}
    {action && <Sheet labelledBy="social-action-title" onClose={() => setAction(null)} header={dismiss => <div className="row between"><h2 id="social-action-title">{action.kind === "report" ? t("Report content", "Prijavite sadržaj") : action.kind === "delete" ? t("Delete this post?", "Obrisati ovu objavu?") : action.kind === "block" ? t("Block this person?", "Blokirati ovu osobu?") : t("Remove this connection?", "Ukloniti ovu vezu?")}</h2><button className="btn secondary small" disabled={busy} onClick={dismiss}>{t("Cancel", "Odustanite")}</button></div>}>{errors}<form className="stack" onSubmit={event => { event.preventDefault(); void run(confirmAction); }}>
      {action.kind === "report" ? <label className="field">{t("Reason (sent privately for review)", "Razlog (šalje se privatno na pregled)")}<textarea required maxLength={500} rows={4} value={reason} onChange={event => setReason(event.target.value)} /></label> : <p>{action.kind === "delete" ? t("This permanently deletes the shared post, not your workout journal.", "Trajno briše podijeljenu objavu, ali ne i trening iz dnevnika.") : action.kind === "block" ? t(`@${action.friend.handle} will lose access to your posts and cannot send requests. Your friendship is removed.`, `@${action.friend.handle} gubi pristup Vašim objavama i ne može slati zahtjeve. Prijateljstvo se uklanja.`) : t(`Remove your connection with @${action.friend.handle}? They will no longer see your posts.`, `Ukloniti vezu s @${action.friend.handle}? Više neće vidjeti Vaše objave.`)}</p>}
      <button className="btn primary" disabled={busy || (action.kind === "report" && !reason.trim())}>{action.kind === "report" ? t("Send report", "Pošaljite prijavu") : action.kind === "delete" ? t("Delete post", "Obrišite objavu") : action.kind === "block" ? t("Block", "Blokirajte") : t("Remove", "Uklonite")}</button>
    </form></Sheet>}
  </section>;
}
