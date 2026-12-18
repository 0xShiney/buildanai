"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle,
  Info,
  Warning,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { NoticeTone } from "@/game";
import { noticeText } from "@/i18n";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const TONE_ICON = {
  good: CheckCircle,
  info: Info,
  warn: Warning,
  bad: WarningOctagon,
} as const;

const TONE_CLASS: Record<NoticeTone, string> = {
  good: "text-primary",
  info: "text-muted-foreground",
  warn: "text-primary",
  bad: "text-red-400",
};

const TOAST_MS = 3600;

/** Shows the newest engine notice briefly. Engine emits notices with ids. */
export function NoticeToast() {
  const game = useGameStore((state) => state.game);
  const latest = game?.notices.at(-1) ?? null;
  const latestId = latest?.id ?? null;

  // Company fields reset with a new game, so the key changes with the run.
  const toastKey =
    game && latestId !== null
      ? `${game.company.name}\u0000${game.company.cityId}\u0000${latestId}`
      : null;

  // The key hides itself after a moment; a newer notice gets a fresh key.
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);

  useEffect(() => {
    if (!toastKey) return;
    const timer = window.setTimeout(() => setHiddenKey(toastKey), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toastKey]);

  if (!latest || !toastKey || hiddenKey === toastKey) return null;

  const Icon = TONE_ICON[latest.tone] ?? Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[76px] z-[80] flex justify-center px-3 md:bottom-5"
    >
      <div className="flex max-w-[460px] items-start gap-2.5 rounded-md border border-border bg-[#111114] px-3.5 py-2.5 text-xs leading-snug text-foreground">
        <Icon
          size={16}
          weight={latest.tone === "bad" ? "fill" : "regular"}
          className={cn("mt-px shrink-0", TONE_CLASS[latest.tone])}
        />
        <span>{noticeText(latest)}</span>
      </div>
    </div>
  );
}
