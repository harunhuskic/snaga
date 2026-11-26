import { openDB, type DBSchema } from "idb";
import { z } from "zod";

const metadataSchema = z.object({
  id: z.string().uuid(),
  owner: z.string().min(1).max(120),
  date: z.string().date(),
  view: z.enum(["front", "side", "back"]),
  notes: z.string().max(500),
});
export type ProgressPhoto = z.infer<typeof metadataSchema> & { image: Blob };
interface PhotoDB extends DBSchema {
  photos: { key: string; value: ProgressPhoto; indexes: { owner: string } };
}
const database = () => openDB<PhotoDB>("snaga-private-photos", 1, {
  upgrade(db) {
    const photos = db.createObjectStore("photos", { keyPath: "id" });
    photos.createIndex("owner", "owner");
  },
});
export async function listPhotos(owner: string): Promise<ProgressPhoto[]> {
  const db = await database();
  try { return (await db.getAllFromIndex("photos", "owner", owner)).sort((a, b) => b.date.localeCompare(a.date)); }
  finally { db.close(); }
}
export async function savePhoto(photo: ProgressPhoto): Promise<void> {
  const metadata = metadataSchema.parse(photo);
  if (!(photo.image instanceof Blob) || photo.image.type !== "image/jpeg" || photo.image.size === 0 || photo.image.size > 5_000_000)
    throw new Error("Invalid processed photo / Neispravna obrađena fotografija");
  const db = await database();
  try { await db.put("photos", { ...metadata, image: photo.image }); }
  finally { db.close(); }
}
export async function deletePhoto(owner: string, id: string): Promise<void> {
  const db = await database();
  try {
    const tx = db.transaction("photos", "readwrite");
    if ((await tx.store.get(id))?.owner === owner) await tx.store.delete(id);
    await tx.done;
  } finally { db.close(); }
}
export async function clearPhotos(owner: string): Promise<void> {
  const db = await database();
  try {
    const tx = db.transaction("photos", "readwrite");
    for (const id of await tx.store.index("owner").getAllKeys(owner)) await tx.store.delete(id);
    await tx.done;
  } finally { db.close(); }
}
// Canvas re-encoding removes the original file's EXIF location metadata.
export async function preparePhoto(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size <= 0 || file.size > 15_000_000)
    throw new Error("Choose a JPEG, PNG or WebP up to 15 MB / Odaberite JPEG, PNG ili WebP do 15 MB");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000)
      throw new Error("Photo is too large to process / Fotografija je prevelika za obradu");
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing unavailable / Obrada slike nije dostupna");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not process photo / Obrada fotografije nije uspjela")), "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}
