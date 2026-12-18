"use client";

import { Mono } from "@/components/ui/mono";
import { getLeaderboard } from "@/game";
import { t } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

export function LeaderboardPanel() {
  const game = useGameStore((state) => state.game);

  if (!game) return null;

  const leaderboard = getLeaderboard(game);

  return (
    <div className="flex flex-col gap-4">
      <section className="surface p-4">
        <h3 className="text-sm font-semibold">{t("leaderboard.title")}</h3>
        <div className="mt-3 flex flex-col gap-1">
          {leaderboard.rows.map((row) => (
            <div
              key={row.id}
              className={cn(
                "flex h-10 items-center gap-3 rounded-md border px-3",
                row.isPlayer
                  ? "border-primary/60 bg-primary/10"
                  : "border-border bg-background",
              )}
            >
              <Mono
                className={cn(
                  "w-5 shrink-0 text-xs font-semibold",
                  row.isPlayer ? "text-primary" : "text-muted-foreground",
                )}
              >
                {row.rank}
              </Mono>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-xs",
                  row.isPlayer ? "font-semibold" : "font-medium",
                )}
              >
                {row.isPlayer
                  ? t("leaderboard.playerRow", { name: row.name })
                  : row.name}
              </span>
              <Mono
                className={cn(
                  "shrink-0 text-sm font-semibold",
                  row.isPlayer ? "text-primary" : "text-foreground",
                )}
              >
                {formatNumber(row.score, 1)}
              </Mono>
            </div>
          ))}
        </div>
      </section>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("leaderboard.note")}
      </p>
    </div>
  );
}
