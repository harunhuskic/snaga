import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { clearPhotos, deletePhoto, listPhotos, preparePhoto, savePhoto, type ProgressPhoto } from "./progress-photos";

const photo = (owner: string): ProgressPhoto => ({ id: crypto.randomUUID(), owner, date: "2026-11-26", view: "front", notes: "private", image: new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" }) });
afterEach(async () => { await clearPhotos("guest"); await clearPhotos("account"); });
describe("device-only progress photos", () => {
  it("persists image bytes and metadata without leaking between owners", async () => {
    const local = photo("guest"), cloudOwner = photo("account");
    await savePhoto(local); await savePhoto(cloudOwner);
    const restored = await listPhotos("guest");
    expect(restored.map(p => p.id)).toEqual([local.id]);
    expect(restored[0].notes).toBe("private");
    expect(await restored[0].image.arrayBuffer()).toEqual(await local.image.arrayBuffer());
    await deletePhoto("guest", cloudOwner.id);
    expect((await listPhotos("account"))[0].id).toBe(cloudOwner.id);
    await clearPhotos("guest");
    expect(await listPhotos("guest")).toEqual([]);
    expect((await listPhotos("account"))[0].id).toBe(cloudOwner.id);
    await deletePhoto("account", cloudOwner.id);
    expect(await listPhotos("account")).toEqual([]);
  });
  it("rejects invalid metadata and non-processed image formats before persistence", async () => {
    await expect(savePhoto({ ...photo("guest"), date: "2026-02-30" })).rejects.toThrow();
    await expect(savePhoto({ ...photo("guest"), image: new Blob(["svg"], { type: "image/svg+xml" }) })).rejects.toThrow();
    await expect(savePhoto({ ...photo("guest"), image: new Blob([], { type: "image/jpeg" }) })).rejects.toThrow();
    await expect(preparePhoto(new File(["svg"], "unsafe.svg", { type: "image/svg+xml" }))).rejects.toThrow();
    expect(await listPhotos("guest")).toEqual([]);
  });
});
