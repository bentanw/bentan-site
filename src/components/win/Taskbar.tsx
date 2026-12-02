"use client";

import { useEffect, useState } from "react";
import { WindowsLogo } from "../icons";
import { INSETS } from "@/lib/constants/layout";

export type TaskbarItem = { id: string; label: string; icon: React.ReactNode; open: boolean; active: boolean };

type TaskbarProps = {
  items: TaskbarItem[];
  onItemClick: (id: string) => void;
  startOpen: boolean;
  onStartClick: () => void;
};

export function useClock() {
  // Client-side only so the server's time never mismatches the visitor's.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Windows 11 taskbar: centered Start button and app buttons, system tray on the right. */
export function Taskbar({ items, onItemClick, startOpen, onStartClick }: TaskbarProps) {
  const now = useClock();
  return (
    // Three columns keep the app buttons centred while the tray stays on the right, even on phones.
    <div
      className="win-taskbar z-chrome fixed inset-x-0 bottom-0 grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-1 select-none sm:px-2"
      style={{ height: INSETS.win.bottom }}
    >
      <div className="col-start-2 flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
        <button
          type="button"
          aria-label="Start"
          aria-expanded={startOpen}
          aria-haspopup="menu"
          title="Start"
          onClick={onStartClick}
          // Keep the Start menu's outside-click handler from instantly closing the menu we're opening.
          onPointerDown={(e) => e.stopPropagation()}
          className={`win-task ${startOpen ? "active" : ""}`}
        >
          <WindowsLogo className="h-6 w-6" />
        </button>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            onClick={() => onItemClick(item.id)}
            className={`win-task ${item.open ? "open" : ""} ${item.active ? "active" : ""}`}
          >
            <span className="h-6 w-6">{item.icon}</span>
            <span className="win-task-dot" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="flex items-center justify-self-end text-xs sm:gap-0.5">
        {now && (
          <time
            dateTime={now.toISOString()}
            title={now.toLocaleDateString(undefined, { dateStyle: "full" })}
            className="win-tray-btn flex-col items-end justify-center leading-tight"
          >
            <span>{now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
            <span className="hidden sm:inline">
              {now.toLocaleDateString(undefined, { month: "numeric", day: "numeric", year: "numeric" })}
            </span>
          </time>
        )}
      </div>
    </div>
  );
}
