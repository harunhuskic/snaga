import { useCallback, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { animateSpring, project, rubberband, velocityTracker, type Spring } from "./fluid";

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const INTERACTIVE = "button, a, input, select, textarea, summary, label";

/**
 * A modal that behaves like a physical sheet: springs in from below, follows the finger 1:1
 * from its header, rubber-bands upward, projects flicks and can be grabbed mid-animation.
 */
export function useSheet(onClose: () => void) {
  const sheet = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const live = useRef({ y: 0, closing: false, spring: null as Spring | null });
  const drag = useRef<{ id: number; startY: number; origin: number; active: boolean } | null>(null);
  const tracker = useRef(velocityTracker());
  const close = useRef(onClose);
  close.current = onClose;

  const height = () => sheet.current?.getBoundingClientRect().height || 600;
  const apply = useCallback((y: number) => {
    live.current.y = y;
    if (sheet.current) sheet.current.style.transform = `translate3d(0, ${y}px, 0)`;
    if (scrim.current) scrim.current.style.opacity = String(Math.min(1, Math.max(0, 1 - y / height())));
  }, []);
  const springTo = (target: number, opts: Parameters<typeof animateSpring>[2], done?: () => void) => {
    live.current.spring?.stop();
    live.current.spring = animateSpring(live.current.y, target, opts, apply, done);
  };

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    apply(height());
    springTo(0, { damping: 1, response: 0.35 });
    return () => live.current.spring?.stop();
  }, []);

  /** Exit the way it entered: back down, continuing any flick velocity. */
  const dismiss = (velocity = 0) => {
    if (live.current.closing) return;
    live.current.closing = true;
    if (reducedMotion()) return close.current();
    springTo(height() + 24, { damping: 1, response: 0.3, velocity: Math.max(velocity, 0) }, () => close.current());
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest(INTERACTIVE) || reducedMotion()) return;
    // Grabbing mid-flight interrupts from the on-screen value, even during a dismissal.
    live.current.spring?.stop();
    live.current.closing = false;
    drag.current = { id: e.pointerId, startY: e.clientY, origin: live.current.y, active: false };
    tracker.current.reset();
    tracker.current.add(live.current.y);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    let dy = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(dy) < 8) return; // hysteresis before committing to a drag
      d.active = true;
      d.startY += Math.sign(dy) * 8;
      dy -= Math.sign(dy) * 8;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const y = d.origin + dy;
    apply(y < 0 ? -rubberband(-y, height()) : y);
    tracker.current.add(live.current.y);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.active) {
      if (live.current.y !== 0) springTo(0, { damping: 1, response: 0.35 });
      return;
    }
    const velocity = tracker.current.velocity();
    if (live.current.y + project(velocity) > height() * 0.45) dismiss(velocity);
    else springTo(0, { damping: Math.abs(velocity) > 300 ? 0.8 : 1, response: 0.35, velocity });
  };

  return {
    sheet,
    scrim,
    dismiss,
    grab: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

/** A tab highlight that travels between options so the change has a place to come from. */
export function useTabIndicator(nav: RefObject<HTMLElement | null>, active: string) {
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const place = () => {
      const chip = el.querySelector<HTMLElement>(".chip.active");
      if (!chip) return;
      el.style.setProperty("--tab-x", `${chip.offsetLeft}px`);
      el.style.setProperty("--tab-y", `${chip.offsetTop}px`);
      el.style.setProperty("--tab-w", `${chip.offsetWidth}px`);
      el.style.setProperty("--tab-h", `${chip.offsetHeight}px`);
    };
    place();
    // Only animate after the first placement, so the highlight never slides in from the corner.
    requestAnimationFrame(() => el.classList.add("tabs-ready"));
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [nav, active]);
}
