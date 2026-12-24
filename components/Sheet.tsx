"use client";

import { useEffect, useRef, type TouchEvent } from "react";
import { isUpright } from "./PlanSheet";

const DISMISS_PX = 72;

type Watcher = { onclose: (() => void) | null; destroy: () => void };

type Props = { label: string; open: boolean; onClose: () => void; children: React.ReactNode };

export function Sheet({ label, open, onClose, children }: Props) {
  const grabbedAt = useRef<number | null>(null);
  const close = useRef(onClose);

  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    // Android's back button should close the sheet, not leave the room.
    const { CloseWatcher } = window as { CloseWatcher?: new () => Watcher };
    if (CloseWatcher) {
      const watcher = new CloseWatcher();
      watcher.onclose = () => close.current();
      return () => watcher.destroy();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const pulled = (event: TouchEvent) =>
    grabbedAt.current === null
      ? 0
      : Math.max(0, event.changedTouches[0].clientY - grabbedAt.current);

  const release = (event: TouchEvent<HTMLElement>, dismiss: boolean) => {
    event.currentTarget.style.translate = "";
    grabbedAt.current = null;
    if (dismiss) onClose();
  };

  return (
    <div
      role="region"
      aria-label={label}
      className={`zone-sheet ${open ? "" : "max-sm:hidden"}`}
      onTouchStart={(event) => {
        const grabbed = isUpright() && event.currentTarget.scrollTop <= 0;
        grabbedAt.current = grabbed ? event.touches[0].clientY : null;
      }}
      onTouchMove={(event) => {
        event.currentTarget.style.translate = `0 ${pulled(event)}px`;
      }}
      onTouchEnd={(event) => release(event, pulled(event) > DISMISS_PX)}
      onTouchCancel={(event) => release(event, false)}
    >
      <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-sm bg-edge sm:hidden" />
      {children}
    </div>
  );
}
