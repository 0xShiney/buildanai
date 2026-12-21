"use client";

import {
  ActionDialogContent,
  DialogEyebrow,
} from "@/components/ui/blocking-dialog";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { getInboxThreadDeadlineDays } from "@/game";
import { inboxT, t, type MessageKey } from "@/i18n";
import { formatGameDate } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/** Read-only email thread view. Used for info mail and resolved actionables. */
export function InboxThreadDialog({
  threadId,
  onClose,
}: {
  threadId: string;
  onClose: () => void;
}) {
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const thread = game?.inbox.find((item) => item.id === threadId);
  if (!game || !thread) return null;

  const subjectParams = { ...thread.params };
  const subject = inboxT(thread.subjectKey as MessageKey, subjectParams);
  const deadlineDays = getInboxThreadDeadlineDays(game, thread);
  const open = thread.status === "open";

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent width="md">
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("inbox.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 pr-6 text-lg font-semibold leading-tight tracking-tight">
            {subject}
          </DialogTitle>
          <DialogDescription asChild>
            <div className="mt-2 flex flex-col gap-1 text-[11px] leading-relaxed text-muted-foreground">
              <span>
                {t("inbox.from")}:{" "}
                <span className="text-foreground">
                  {inboxT(thread.fromKey as MessageKey, thread.params)}
                </span>
              </span>
              <span>
                {t("inbox.to")}: <Mono className="text-foreground">{thread.address}</Mono>
              </span>
            </div>
          </DialogDescription>

          <div className="mt-4 flex flex-col gap-3">
            {thread.messages.map((message, index) => (
              <article
                key={`${thread.id}-${index}`}
                className="rounded-md border border-border bg-background px-3 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[11px] font-medium">
                    {inboxT(message.fromKey as MessageKey, message.params)}
                  </span>
                  <Mono className="shrink-0 text-[10px] text-muted-foreground">
                    {formatGameDate(message.day, locale)}
                  </Mono>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                  {inboxT(message.bodyKey as MessageKey, message.params)}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            {open && deadlineDays !== null ? (
              <span className="text-amber-200">
                {deadlineDays <= 0
                  ? t("inbox.expiresToday")
                  : t("inbox.daysLeft", { days: deadlineDays })}
              </span>
            ) : (
              <span className="text-primary">{t("inbox.resolved")}</span>
            )}
            <Mono className="text-muted-foreground">
              {formatGameDate(thread.day, locale)}
            </Mono>
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
