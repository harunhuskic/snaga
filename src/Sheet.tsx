import { useEffect, type ReactNode } from "react";
import { useSheet } from "./fluid-ui";

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary";

/** Modal sheet: drag the header/handle down to dismiss; Escape, backdrop and close buttons exit the same way. */
export default function Sheet({
  labelledBy,
  onClose,
  onEscape,
  className = "",
  header,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  /** Overrides Escape (e.g. step back inside the sheet instead of closing it). */
  onEscape?: () => void;
  className?: string;
  header: (dismiss: () => void) => ReactNode;
  children: ReactNode;
}) {
  const { sheet, scrim, dismiss, grab } = useSheet(onClose);

  // Keep keyboard focus inside the sheet and hand it back to the trigger afterwards.
  useEffect(() => {
    const previous = document.activeElement;
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !sheet.current) return;
      const controls = [...sheet.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [sheet]);

  return (
    <div className="modal-backdrop fluid" onClick={(e) => e.target === e.currentTarget && dismiss()}>
      <div ref={scrim} className="sheet-scrim" aria-hidden="true" onClick={() => dismiss()} />
      <section
        ref={sheet}
        className={`modal sheet stack ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          if (onEscape) onEscape();
          else dismiss();
        }}
      >
        <div className="sheet-grab" {...grab}>
          <span className="sheet-handle" aria-hidden="true" />
          {header(() => dismiss())}
        </div>
        {children}
      </section>
    </div>
  );
}
