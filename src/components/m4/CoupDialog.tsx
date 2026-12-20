"use client";

import {
  BlockingDialogContent,
  DialogEyebrow,
} from "@/components/ui/blocking-dialog";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { BOARD } from "@/data/m4";
import {
  getCoupFightChance,
  getPromiseTarget,
  type CoupChoice,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

function kpiText(kind: "users" | "revenue" | "score", target: number): string {
  const value =
    kind === "revenue"
      ? formatMoney(target)
      : kind === "score"
        ? formatNumber(target, 0)
        : formatNumber(target, 0);
  return t(`coup.kpi.${kind}` as MessageKey, { target: value });
}

/** Board coup: step aside, promise a hard KPI, or fight. Fires once per save. */
export function CoupDialog() {
  const game = useGameStore((state) => state.game);
  const resolveCoup = useGameStore((state) => state.resolveCoup);
  if (!game || !game.pendingCoup) return null;

  const promise = getPromiseTarget(game);
  const fightChance = getCoupFightChance(game);

  const option = (choice: CoupChoice, title: string, note: string) => (
    <button
      type="button"
      key={choice}
      onClick={() => resolveCoup(choice)}
      className="flex w-full flex-col items-start gap-1 rounded-md border border-border bg-background px-3 py-2.5 text-left outline-none transition-colors hover:border-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="text-xs font-semibold">{title}</span>
      <span className="text-[11px] leading-snug text-muted-foreground">
        {note}
      </span>
    </button>
  );

  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow tone="danger">{t("coup.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-lg font-semibold leading-tight tracking-tight">
            {t("coup.title")}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("coup.desc", { trust: Math.round(game.boardTrust) })}
          </DialogDescription>

          <div className="mt-4 flex flex-col gap-2">
            {option(
              "stepAside",
              t("coup.stepAside"),
              t("coup.stepAsideNote", {
                days: BOARD.stepAsideDays,
                trust: BOARD.stepAsideTrust,
              }),
            )}
            {option(
              "promise",
              t("coup.promise"),
              t("coup.promiseNote", {
                kpi: kpiText(promise.kind, promise.target),
                days: BOARD.promiseDays,
                hit: BOARD.promiseTrust,
              }),
            )}
            {option(
              "fight",
              t("coup.fight"),
              t("coup.fightNote", {
                chance: Math.round(fightChance * 100),
                win: BOARD.fightTrust,
              }),
            )}
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}
