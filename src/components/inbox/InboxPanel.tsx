"use client";

import { CheckCircle, Circle, EnvelopeSimple } from "@phosphor-icons/react";
import { Mono } from "@/components/ui/mono";
import {
  getInboxThreads,
  getInboxThreadDeadlineDays,
  getUnreadInboxCount,
  isActionableKind,
} from "@/game";
import { inboxT, t, type MessageKey } from "@/i18n";
import { formatGameDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

/** Thread list. Clicking a thread opens its dialog and marks it read. */
export function InboxPanel() {
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const openThread = useGameStore((state) => state.openThread);

  if (!game) return null;
  const threads = getInboxThreads(game);
  const unread = getUnreadInboxCount(game);
  const queued = game.inbox.filter(
    (item) => item.status === "open" && item.queued,
  ).length;

  if (threads.length === 0) {
    return (
      <div
        className="surface flex flex-col items-center gap-2 px-4 py-8 text-center"
        data-tutorial="inbox-list"
      >
        <EnvelopeSimple size={22} className="text-muted-foreground" />
        <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
          {t("inbox.empty")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2" data-tutorial="inbox-list">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("inbox.title")} · {threads.length}
        </span>
        {unread > 0 && (
          <span
            className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary"
            aria-label={t("inbox.unreadAria", { count: unread })}
          >
            {t("inbox.new")} · {unread}
          </span>
        )}
      </div>

      {threads.map((thread) => {
        const subject = inboxT(thread.subjectKey as MessageKey, thread.params);
        const sender = inboxT(thread.fromKey as MessageKey, thread.params);
        const open = thread.status === "open";
        const deadlineDays = getInboxThreadDeadlineDays(game, thread);
        const unreadRow = open && !thread.read;
        return (
          <button
            key={thread.id}
            type="button"
            onClick={() => openThread(thread.id)}
            aria-label={t("inbox.openAria", { subject })}
            className={cn(
              "flex w-full min-w-0 items-start gap-2.5 rounded-md border bg-background px-3 py-2.5 text-left outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring",
              unreadRow ? "border-primary/40" : "border-border",
              !open && "opacity-70",
            )}
          >
            <span className="mt-0.5 shrink-0">
              {open ? (
                <Circle
                  size={10}
                  weight={unreadRow ? "fill" : "regular"}
                  className={unreadRow ? "text-primary" : "text-muted-foreground"}
                />
              ) : (
                <CheckCircle size={12} className="text-primary" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[11px] font-medium text-muted-foreground">
                  {sender}
                </span>
                <Mono className="shrink-0 text-[10px] text-muted-foreground">
                  {formatGameDate(thread.day, locale)}
                </Mono>
              </span>
              <span
                className={cn(
                  "mt-0.5 block truncate text-xs",
                  unreadRow ? "font-semibold text-foreground" : "text-foreground/85",
                )}
              >
                {subject}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                {unreadRow && (
                  <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 font-semibold uppercase leading-none tracking-wider text-primary">
                    {t("inbox.new")}
                  </span>
                )}
                {open && isActionableKind(thread.kind) && deadlineDays !== null && (
                  <span
                    className={cn(
                      "font-medium",
                      deadlineDays <= 2 ? "text-red-300" : "text-amber-200",
                    )}
                  >
                    {deadlineDays <= 0
                      ? t("inbox.expiresToday")
                      : t("inbox.daysLeft", { days: deadlineDays })}
                  </span>
                )}
                {!open && (
                  <span className="text-primary">{t("inbox.resolved")}</span>
                )}
              </span>
            </span>
          </button>
        );
      })}

      {queued > 0 && (
        <p className="px-1 text-[11px] text-muted-foreground">
          {t("inbox.moreWaiting", { count: queued })}
        </p>
      )}
    </div>
  );
}
