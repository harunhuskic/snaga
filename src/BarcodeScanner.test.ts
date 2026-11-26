import { describe, expect, it, vi } from "vitest";
import { stopScanner } from "./BarcodeScanner";

describe("camera cleanup", () => {
  it("stops decoder and every acquired camera track", () => {
    const stopDecoder = vi.fn(),
      stopVideo = vi.fn(),
      stopOther = vi.fn();
    stopScanner(
      {
        getTracks: () =>
          [
            { stop: stopVideo },
            { stop: stopOther },
          ] as unknown as MediaStreamTrack[],
      },
      { stop: stopDecoder },
    );
    expect(stopDecoder).toHaveBeenCalledOnce();
    expect(stopVideo).toHaveBeenCalledOnce();
    expect(stopOther).toHaveBeenCalledOnce();
  });
  it("releases tracks even if decoder cleanup throws", () => {
    const stop = vi.fn();
    expect(() =>
      stopScanner(
        { getTracks: () => [{ stop }] as unknown as MediaStreamTrack[] },
        {
          stop: () => {
            throw new Error("decoder");
          },
        },
      ),
    ).toThrow("decoder");
    expect(stop).toHaveBeenCalledOnce();
    expect(() => stopScanner(null, null)).not.toThrow();
  });
});
