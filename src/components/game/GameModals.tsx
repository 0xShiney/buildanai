"use client";

import { HourglassMedium } from "@phosphor-icons/react";
import { InboxThreadDialog } from "@/components/inbox/InboxThreadDialog";
import { OpportunityDialog } from "@/components/inbox/OpportunityDialog";
import { AcquisitionDialog } from "@/components/m4/AcquisitionDialog";
import { CoupDialog } from "@/components/m4/CoupDialog";
import { EndingDialog } from "@/components/m4/EndingDialog";
import { EnterpriseDialog } from "@/components/m4/EnterpriseDialog";
import { WorldEventDialog } from "@/components/m4/WorldEventDialog";
import { NewsDialog } from "@/components/rivals/NewsDialog";
import { PoachDialog } from "@/components/staff/PoachDialog";
import { DecisionDialog } from "@/components/training/DecisionDialog";
import { RevealDialog } from "@/components/training/RevealDialog";
import { IncidentDialog } from "@/components/trust/IncidentDialog";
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
  ActionDialogContent,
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
import { FUNDING, FUNDING_ROUNDS } from "@/data/m4";
import {
  getBlockingModal,
  getKpiValue,
  getLeaderboard,
  getOfferDaysLeft,
  getUnrevealedModel,
  isActionableKind,
  type FundingOffer,
  type GameState,
  type KpiKind,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/* -------------------------------------------------------------------------- */
/* Funding offer                                                              */
/* -------------------------------------------------------------------------- */

function kpiLabel(kind: KpiKind, target: number): string {
  const value = kind === "revenue" ? formatMoney(target) : formatNumber(target, 0);
  return t(`funding.kpi.${kind}` as MessageKey, { target: value });
}

function FundingDialog({
  game,
  offer,
  daysLeft,
  onClose,
}: {
  game: GameState;
  offer: FundingOffer;
  daysLeft: number;
  onClose: () => void;
}) {
  const acceptOffer = useGameStore((state) => state.acceptOffer);
  const declineOffer = useGameStore((state) => state.declineOffer);
  const negotiateOffer = useGameStore((state) => state.negotiateOffer);
  const pending = offer.status === "pending";
  const canNegotiate = pending && !offer.negotiated;
  const amount = formatMoney(offer.amount);
  const def = FUNDING_ROUNDS.find((round) => round.id === offer.roundId);
  const youAfter = Math.max(0, game.equity * (1 - offer.equity) * 100);
  const current = getKpiValue(game, offer.kpi.kind);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5">
          <DialogEyebrow>
            {t("funding.eyebrow")}
            {def ? ` · ${t(`funding.round.${def.id}` as MessageKey)}` : ""}
          </DialogEyebrow>

          <div className="mt-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight tracking-tight">
                {t(`funding.investor.${offer.roundId}` as MessageKey)}
              </DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`funding.pitch.${offer.roundId}` as MessageKey)}
              </DialogDescription>
            </div>
            <Mono className="shrink-0 text-2xl font-semibold leading-none text-primary">
              +{amount}
            </Mono>
          </div>

          <div className="mt-4 rounded-md border border-border bg-background px-3 py-2.5">
            <Mono className="block text-xs font-medium">
              {t("funding.equityLine", {
                pct: Math.round(offer.equity * 100),
              })}
            </Mono>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              {t("funding.termsNote", {
                pct: Math.round(offer.equity * 100),
                you: formatNumber(youAfter, 1),
              })}
            </p>
          </div>

          <div className="mt-3 rounded-md border border-border bg-background px-3 py-2.5">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("funding.kpi.title")}
            </p>
            <p className="mt-1 text-xs font-medium">
              {kpiLabel(offer.kpi.kind, offer.kpi.target)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {t("funding.kpi.deadline", { days: offer.kpi.deadlineDays })}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {t("funding.kpi.hit")} {t("funding.kpi.miss")}
            </p>
            <Mono className="mt-1 block text-[11px] text-muted-foreground">
              {t("funding.kpi.current", {
                current:
                  offer.kpi.kind === "revenue"
                    ? formatMoney(current, { decimals: 0 })
                    : formatNumber(current, 1),
              })}
            </Mono>
          </div>

          {!pending && (
            <p className="mt-3 text-xs leading-relaxed text-red-300">
              {daysLeft > 0
                ? t("funding.parked", { days: daysLeft })
                : t("funding.expiresToday")}
            </p>
          )}

          {pending && (
            <div className="mt-3 rounded-md border border-border bg-background px-3 py-2.5">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {offer.negotiated
                  ? t("funding.negotiateDone")
                  : t("funding.negotiateNote", {
                      chance: Math.round(FUNDING.negotiateWalkAwayChance * 100),
                    })}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canNegotiate}
                onClick={() => negotiateOffer(offer.id)}
                className="mt-2 w-full bg-background"
              >
                {t("funding.negotiate")}
              </Button>
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (pending) declineOffer(offer.id);
                else onClose();
              }}
              className="bg-background"
            >
              {pending ? t("funding.decline") : t("funding.leave")}
            </Button>
            <Button
              type="button"
              onClick={() => acceptOffer(offer.id)}
              disabled={!pending && daysLeft <= 0}
              className="h-auto whitespace-normal px-3 py-2 text-center leading-snug"
            >
              {t("funding.accept", { amount })}
            </Button>
          </div>
        </div>
      </ActionDialogContent>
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
  const locale = useGameStore((state) => state.locale);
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
              value={formatGameDate(game.goal.reachedDay ?? game.day, locale)}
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
  const locale = useGameStore((state) => state.locale);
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
              value={formatGameDate(game.day, locale)}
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
  const inboxThreadId = useGameStore((state) => state.inboxThreadId);
  const closeThread = useGameStore((state) => state.closeThread);
  const resolveDecision = useGameStore((state) => state.resolveDecision);
  const markModelRevealed = useGameStore((state) => state.markModelRevealed);
  const dismissGoalSummary = useGameStore((state) => state.dismissGoalSummary);
  const resetGame = useGameStore((state) => state.resetGame);
  const newsDialogId = useGameStore((state) => state.newsDialogId);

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

  if (blocking === "incident" && game.pendingIncident) {
    return <IncidentDialog key={game.pendingIncident.id} />;
  }

  if (blocking === "coup" && game.pendingCoup) {
    return <CoupDialog key={game.pendingCoup.id} />;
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

  if (blocking === "ending") {
    return <EndingDialog key={`${game.ending}-${game.day}`} />;
  }

  // Actionable inbox dialogs never pause the game. They open from the thread
  // the player selected, and fall back to the read-only thread view once the
  // underlying pending item is resolved or expired.
  if (inboxThreadId) {
    const thread = game.inbox.find((item) => item.id === inboxThreadId);
    if (thread && thread.status === "open" && isActionableKind(thread.kind)) {
      if (thread.kind === "funding") {
        const offer = game.fundingOffers.find(
          (item) => item.id === thread.refId && item.status !== "expired" && item.status !== "accepted",
        );
        if (offer) {
          return (
            <FundingDialog
              key={offer.id}
              game={game}
              offer={offer}
              daysLeft={getOfferDaysLeft(game, offer)}
              onClose={closeThread}
            />
          );
        }
      }
      if (thread.kind === "prospect" && game.pendingProspect?.id === thread.refId) {
        return (
          <EnterpriseDialog key={thread.refId} onClose={closeThread} />
        );
      }
      if (thread.kind === "poach" && game.pendingPoach?.id === thread.refId) {
        return <PoachDialog key={thread.refId} onClose={closeThread} />;
      }
      if (
        thread.kind === "worldEvent" &&
        game.world.pendingEvent?.id === thread.refId
      ) {
        return <WorldEventDialog key={thread.refId} onClose={closeThread} />;
      }
      if (
        thread.kind === "acquisition" &&
        game.pendingAcquisition?.id === thread.refId
      ) {
        return <AcquisitionDialog key={thread.refId} onClose={closeThread} />;
      }
      if (
        thread.kind === "opportunity" &&
        game.opportunity.active !== null &&
        thread.refId === game.opportunity.active
      ) {
        return <OpportunityDialog key={thread.refId} onClose={closeThread} />;
      }
    }
    if (thread) {
      return (
        <InboxThreadDialog
          key={thread.id}
          threadId={thread.id}
          onClose={closeThread}
        />
      );
    }
  }

  if (newsDialogId) return <NewsDialog />;

  return null;
}
