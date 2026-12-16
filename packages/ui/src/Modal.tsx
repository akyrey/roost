import { type ReactNode, useEffect, useRef } from "react";

export type ModalSize = "medium" | "wide";

const WIDTH_CLASS: Record<ModalSize, string> = {
  medium: "w-[32rem]",
  wide: "w-[56rem]",
};

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  /** `medium` (default) suits forms; `wide` suits tables and side-by-side panes. */
  size?: ModalSize;
};

export function Modal({ title, children, onClose, footer, size = "medium" }: Props) {
  const overlay = useRef<HTMLDivElement>(null);
  // Escape is handled on the overlay, so focus must be inside it; keep a field's autoFocus.
  useEffect(() => {
    const element = overlay.current;
    if (element && !element.contains(document.activeElement)) element.focus();
  }, []);
  return (
    <div
      ref={overlay}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 outline-none"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`${WIDTH_CLASS[size]} flex max-h-[85vh] max-w-[90vw] flex-col rounded-lg border border-zinc-700 bg-zinc-900 shadow-xl`}
      >
        <header className="shrink-0 border-b border-zinc-800 px-4 py-3 text-sm font-semibold">
          {title}
        </header>
        {/* Capped at 85% of the window: a tall form scrolls here, header and footer stay. */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <footer className="flex shrink-0 justify-end gap-2 border-t border-zinc-800 px-4 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
