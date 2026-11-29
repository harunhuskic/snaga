import { useEffect, useState } from "react";

export default function useWorkoutWakeLock(active: boolean) {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem("snaga-keep-screen-on") !== "false"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("snaga-keep-screen-on", String(enabled)); } catch { /* Storage may be unavailable in private mode. */ }
  }, [enabled]);
  useEffect(() => {
    if (!active || !enabled || !("wakeLock" in navigator)) return;
    let disposed = false;
    let pending = false;
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      if (disposed || pending || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      pending = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed || document.visibilityState !== "visible") await next.release();
        else lock = next;
      } catch { /* Unsupported policies and battery restrictions must not interrupt logging. */ }
      finally { pending = false; }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", acquire);
      if (lock && !lock.released) void lock.release().catch(() => {});
    };
  }, [active, enabled]);
  return { enabled, setEnabled, supported: typeof navigator !== "undefined" && "wakeLock" in navigator };
}
