"use client";

import { HourglassMedium } from "@phosphor-icons/react";
import { DecisionDialog } from "@/components/training/DecisionDialog";
import { RevealDialog } from "@/components/training/RevealDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  BlockingDialogContent,
  DialogEyebrow,
  StatCell,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { BALANCE } from "@/data/balance";
import {
  getBlockingModal,
  getLeaderboard,
  getOfferDaysLeft,
  getPendingFundingOffer,
  getUnrevealedModel,
  type FundingOffer,
  type GameState,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/* -------------------------------------------------------------------------- */
/* Funding offer                                                              */
/* -------------------------------------------------------------------------- */

function FundingDialog({
  offer,
  daysLeft,
}: {
  offer: FundingOffer;
  daysLeft: number;
}) {
  const acceptOffer = useGameStore((state) => state.acceptOffer);
  const declineOffer = useGameStore((state) => state.declineOffer);
  const closeFundingOffer = useGameStore((state) => state.closeFundingOffer);
  const pending = offer.status === "pending";
  const amount = formatMoney(offer.amount);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !pending) closeFundingOffer();
      }}
    >
      <BlockingDialogContent>
        <div className="p-5">
          <DialogEyebrow>{t("funding.eyebrow")}</DialogEyebrow>

          <div className="mt-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight tracking-tight">
                {t(`funding.investor.${offer.tierId}` as MessageKey)}
              </DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`funding.pitch.${offer.tierId}` as MessageKey)}
              </DialogDescription>
            </div>
            <Mono className="shrink-0 text-2xl font-semibold leading-none text-primary">
              +{amount}
            </Mono>
          </div>

          <div className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
            {t("funding.terms")}
          </div>

          {!pending && (
            <p className="mt-3 text-xs leading-relaxed text-red-300">
              {daysLeft > 0
                ? t("funding.parked", { days: daysLeft })
                : t("funding.expiresToday")}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (pending) declineOffer(offer.id);
                else closeFundingOffer();
              }}
              className="bg-background"
            >
              {pending ? t("funding.decline") : t("funding.leave")}
            </Button>
            <Button
              type="button"
              onClick={() => acceptOffer(offer.id)}
              disabled={!pending && daysLeft <= 0}
            >
              {t("funding.accept", { amount })}
            </Button>
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Milestone 1 summary                                                        */
/* -------------------------------------------------------------------------- */

function GoalDialog({
  game,
  onKeepPlaying,
  onStartNew,
}: {
  game: GameState;
  onKeepPlaying: () => void;
  onStartNew: () => void;
}) {
  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent width="md">
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("goal.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
            {t("goal.title")}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("goal.desc")}
          </DialogDescription>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <StatCell
              label={t("goal.days")}
              value={formatNumber(game.goal.reachedDay ?? game.day, 0)}
            />
            <StatCell
              label={t("goal.best")}
              value={
                game.stats.bestScore > 0
                  ? formatNumber(game.stats.bestScore, 1)
                  : t("goal.noScore")
              }
            />
            <StatCell
              label={t("goal.models")}
              value={formatNumber(game.stats.totalTrained, 0)}
            />
            <StatCell
              label={t("goal.funding")}
              value={formatMoney(game.stats.fundingRaised)}
            />
            <StatCell
              label={t("goal.cash")}
              value={formatMoney(game.cash)}
            />
            <StatCell
              label={t("hud.users")}
              value={formatNumber(Math.floor(game.users), 0)}
            />
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onStartNew}
              className="bg-background"
            >
              {t("goal.startNew")}
            </Button>
            <Button type="button" onClick={onKeepPlaying}>
              {t("goal.keepPlaying")}
            </Button>
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Game over                                                                  */
/* -------------------------------------------------------------------------- */

function GameOverDialog({
  game,
  onRestart,
}: {
  game: GameState;
  onRestart: () => void;
}) {
  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow tone="danger">{t("gameover.eyebrow")}</DialogEyebrow>

          <div className="mt-3 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-red-500/40 bg-red-500/10 text-red-400">
              <HourglassMedium size={20} weight="fill" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-xl font-semibold leading-tight tracking-tight">
                {t("gameover.title")}
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t("gameover.desc")}
              </DialogDescription>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2">
            <StatCell
              label={t("gameover.days")}
              value={formatNumber(game.day, 0)}
            />
            <StatCell
              label={t("gameover.best")}
              value={
                game.stats.bestScore > 0
                  ? formatNumber(game.stats.bestScore, 1)
                  : t("goal.noScore")
              }
            />
            <StatCell
              label={t("gameover.users")}
              value={formatNumber(Math.floor(game.users), 0)}
            />
          </div>

          <Button
            type="button"
            size="lg"
            className="mt-5 w-full"
            onClick={onRestart}
          >
            {t("gameover.restart")}
          </Button>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Reset confirmation                                                         */
/* -------------------------------------------------------------------------- */

export function ResetSaveDialog() {
  const open = useGameStore((state) => state.resetDialogOpen);
  const setOpen = useGameStore((state) => state.setResetDialogOpen);
  const resetGame = useGameStore((state) => state.resetGame);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="gap-4 rounded-lg border border-border bg-card p-5 ring-0 sm:max-w-md">
        <AlertDialogHeader className="gap-2 text-left sm:place-items-start sm:text-left">
          <DialogEyebrow tone="danger">{t("reset.eyebrow")}</DialogEyebrow>
          <AlertDialogTitle className="text-base font-semibold leading-tight tracking-tight sm:text-lg">
            {t("reset.title")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {t("reset.desc")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="-mx-5 -mb-5 mt-1 flex flex-col-reverse gap-2 rounded-b-lg border-t border-border bg-background px-5 py-3 sm:flex-row sm:justify-end">
          <AlertDialogCancel variant="outline" size="sm">
            {t("reset.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" size="sm" onClick={resetGame}>
            {t("reset.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal switch                                                               */
/* -------------------------------------------------------------------------- */

export function GameModals() {
  const game = useGameStore((state) => state.game);
  const fundingOfferId = useGameStore((state) => state.fundingOfferId);
  const resolveDecision = useGameStore((state) => state.resolveDecision);
  const markModelRevealed = useGameStore((state) => state.markModelRevealed);
  const dismissGoalSummary = useGameStore((state) => state.dismissGoalSummary);
  const resetGame = useGameStore((state) => state.resetGame);

  if (!game) return null;

  const blocking = getBlockingModal(game);

  if (blocking === "gameover") {
    return <GameOverDialog game={game} onRestart={resetGame} />;
  }

  if (blocking === "decision" && game.activeRun?.pendingDecision) {
    return (
      <DecisionDialog
        pending={game.activeRun.pendingDecision}
        total={BALANCE.training.decisionsPerRun}
        onChoose={resolveDecision}
      />
    );
  }

  if (blocking === "reveal") {
    const model = getUnrevealedModel(game);
    if (model) {
      const previousBest = game.models
        .filter((item) => item.id !== model.id && item.revealed)
        .reduce((best, item) => Math.max(best, item.score), 0);
      const nextBoard = getLeaderboard(game, model.score);
      const previousBoard = getLeaderboard(game, previousBest);
      const leaderboard = game.leaderboardUnlocked
        ? {
            rows: nextBoard.rows,
            playerRank: nextBoard.playerRank,
            previousRank: previousBoard.playerRank,
          }
        : null;
      return (
        <RevealDialog
          key={model.id}
          model={model}
          cityId={game.company.cityId}
          leaderboard={leaderboard}
          onContinue={() => markModelRevealed(model.id)}
        />
      );
    }
  }

  if (blocking === "goal") {
    return (
      <GoalDialog
        game={game}
        onKeepPlaying={dismissGoalSummary}
        onStartNew={resetGame}
      />
    );
  }

  if (blocking === "funding") {
    const offer = getPendingFundingOffer(game);
    if (offer) {
      return (
        <FundingDialog
          key={offer.id}
          offer={offer}
          daysLeft={getOfferDaysLeft(game, offer)}
        />
      );
    }
  }

  if (fundingOfferId) {
    const offer = game.fundingOffers.find(
      (item) => item.id === fundingOfferId && item.status === "declined",
    );
    if (offer) {
      return (
        <FundingDialog
          key={offer.id}
          offer={offer}
          daysLeft={getOfferDaysLeft(game, offer)}
        />
      );
    }
  }

  return null;
}
