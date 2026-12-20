"use client";

import { useEffect, useState } from "react";
import { PreReleasePanel } from "@/components/models/PreReleasePanel";
import { Button } from "@/components/ui/button";
import { BlockingDialogContent } from "@/components/ui/blocking-dialog";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { getCity } from "@/data/cities";
import type { CategoryId, LeaderboardRow, ModelRecord } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface RevealLeaderboard {
  rows: LeaderboardRow[];
  playerRank: number;
  previousRank: number;
}

interface RevealDialogProps {
  model: ModelRecord;
  cityId: string;
  leaderboard: RevealLeaderboard | null;
  onContinue: () => void;
}

const CATEGORY_ORDER: readonly CategoryId[] = ["chat", "code", "reasoning"];
const ROW_STEP = 46;
const ROW_ANIM_MS = 1400;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function RevealDialog({
  model,
  cityId,
  leaderboard,
  onContinue,
}: RevealDialogProps) {
  const [reveal, setReveal] = useState(0);
  const [countDone, setCountDone] = useState(false);
  const [stage, setStage] = useState<"scores" | "leaderboard">("scores");
  const [entered, setEntered] = useState(false);
  const [rowAnimDone, setRowAnimDone] = useState(false);

  // Count up the three category scores.
  useEffect(() => {
    const reduceMotion = prefersReducedMotion();
    if (reduceMotion) {
      const raf = requestAnimationFrame(() => {
        setReveal(1);
        setCountDone(true);
      });
      return () => cancelAnimationFrame(raf);
    }

    let raf = 0;
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setReveal(1 - Math.pow(1 - progress, 3));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setCountDone(true);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [model.id]);

  const city = getCity(cityId);
  const modelLabel = t(`training.model.${model.tierId}.name` as MessageKey);
  const shown = (value: number) => value * reveal;

  const openLeaderboard = () => {
    if (!prefersReducedMotion()) {
      setStage("leaderboard");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      window.setTimeout(() => setRowAnimDone(true), ROW_ANIM_MS);
    } else {
      setEntered(true);
      setRowAnimDone(true);
      setStage("leaderboard");
    }
  };

  const showLeaderboard = stage === "leaderboard" && leaderboard !== null;

  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent aria-label={t("reveal.aria")}>
        <div className="p-5">
          {showLeaderboard ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                {t("leaderboard.reveal.eyebrow")}
              </p>
              <DialogTitle className="mt-2 text-xl font-semibold leading-tight tracking-tight">
                {t("leaderboard.reveal.title", {
                  model: modelLabel,
                  rank: leaderboard.playerRank,
                })}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                {t("leaderboard.reveal.desc")}
              </DialogDescription>

              <div
                className={cn(
                  "relative mt-5 flex flex-col gap-1.5 transition-all duration-500 ease-out",
                  entered
                    ? "translate-x-0 opacity-100"
                    : "translate-x-6 opacity-0",
                )}
                aria-live="polite"
              >
                {leaderboard.rows.map((row, index) => {
                  const isPlayer = row.isPlayer;
                  const previousIndex = leaderboard.previousRank - 1;
                  const newIndex = leaderboard.playerRank - 1;
                  const playerShift = isPlayer
                    ? (previousIndex - newIndex) * ROW_STEP
                    : 0;
                  return (
                    <div
                      key={row.id}
                      style={
                        isPlayer
                          ? {
                              transform: entered
                                ? "translateY(0)"
                                : `translateY(${playerShift}px)`,
                              transition:
                                "transform 700ms cubic-bezier(0.22, 1, 0.36, 1)",
                              transitionDelay: "350ms",
                            }
                          : {
                              opacity: entered ? 1 : 0,
                              transition: "opacity 320ms ease-out",
                              transitionDelay: `${index * 55}ms`,
                            }
                      }
                      className={cn(
                        "relative flex h-10 shrink-0 items-center gap-3 rounded-md border px-3",
                        isPlayer
                          ? "z-10 border-primary bg-primary/15"
                          : "border-border bg-background",
                      )}
                    >
                      <Mono
                        className={cn(
                          "w-5 shrink-0 text-xs font-semibold",
                          isPlayer ? "text-primary" : "text-muted-foreground",
                        )}
                      >
                        {row.rank}
                      </Mono>
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-xs",
                          isPlayer ? "font-semibold" : "font-medium",
                        )}
                      >
                        {isPlayer
                          ? t("leaderboard.playerRow", { name: row.name })
                          : row.name}
                      </span>
                      <Mono
                        className={cn(
                          "shrink-0 text-sm font-semibold",
                          isPlayer ? "text-primary" : "text-foreground",
                        )}
                      >
                        {formatNumber(row.score, 1)}
                      </Mono>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <p
                  className={cn(
                    "text-xs leading-relaxed",
                    leaderboard.playerRank <= 3
                      ? "font-medium text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {leaderboard.playerRank <= 3
                    ? t("leaderboard.reveal.topThree")
                    : t("leaderboard.reveal.outside")}
                </p>
                {leaderboard.previousRank !== leaderboard.playerRank && (
                  <Mono className="shrink-0 text-[11px] text-muted-foreground">
                    {t("leaderboard.reveal.previous", {
                      rank: leaderboard.previousRank,
                    })}
                  </Mono>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                {t("reveal.eyebrow")}
              </p>
              <DialogTitle className="mt-2 text-xl font-semibold leading-tight tracking-tight">
                {t("reveal.title", { model: modelLabel })}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                {t("reveal.desc")}
              </DialogDescription>

              <div className="mt-5 flex flex-col gap-3.5">
                {CATEGORY_ORDER.map((category) => {
                  const value = model.categoryScores[category];
                  return (
                    <div key={category}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-xs font-medium">
                          {t(`reveal.${category}` as MessageKey)}
                        </span>
                        <Mono
                          className="text-xl font-semibold leading-none"
                          aria-hidden={reveal < 1}
                        >
                          {formatNumber(shown(value), 1)}
                        </Mono>
                      </div>
                      <Progress
                        value={shown(value)}
                        aria-label={t(`reveal.${category}` as MessageKey)}
                        className="mt-2 h-1.5 rounded-[3px] bg-background"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 rounded-md border border-border bg-background px-4 py-3">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t("reveal.overall")}
                </span>
                <Mono className="text-3xl font-semibold leading-none text-primary">
                  {formatNumber(shown(model.score), 1)}
                </Mono>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                {t("reveal.cap", {
                  city: city.name,
                  users: formatNumber(model.userCap, 0),
                })}
              </p>

              <PreReleasePanel model={model} />
            </>
          )}

          <Button
            type="button"
            size="lg"
            className="mt-5 w-full"
            disabled={
              stage === "scores"
                ? !countDone
                : showLeaderboard
                  ? !rowAnimDone
                  : false
            }
            onClick={() => {
              if (stage === "scores" && leaderboard) {
                openLeaderboard();
              } else {
                onContinue();
              }
            }}
          >
            {stage === "scores" && leaderboard
              ? t("reveal.seeLeaderboard")
              : t("reveal.continue")}
          </Button>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}
