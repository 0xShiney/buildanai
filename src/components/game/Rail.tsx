"use client";

import {
  ArrowCounterClockwise,
  Buildings,
  ChartLineUp,
  Cube,
  Database,
  Tag,
  Trophy,
  type Icon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getUnlockedPanels, type PanelId } from "@/game";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const PANEL_ICONS: Record<PanelId, Icon> = {
  hq: Buildings,
  data: Database,
  training: ChartLineUp,
  models: Cube,
  pricing: Tag,
  leaderboard: Trophy,
};

export function Rail() {
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const setResetDialogOpen = useGameStore((state) => state.setResetDialogOpen);

  if (!game) return null;
  const panels = getUnlockedPanels(game);

  return (
    <nav
      aria-label={t("nav.primaryAria")}
      className="hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-border bg-card py-3 md:flex"
    >
      {panels.map((panel) => {
        const active = activePanel === panel;
        const Icon = PANEL_ICONS[panel];
        return (
          <button
            key={panel}
            type="button"
            onClick={() => togglePanel(panel)}
            aria-pressed={active}
            data-tutorial={`nav-${panel}`}
            className={cn(
              "relative flex w-14 flex-col items-center gap-1 rounded-md border border-transparent px-1 py-2 text-[10px] font-medium leading-none text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              active && "border-border bg-muted text-foreground",
            )}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-primary"
              />
            )}
            <Icon
              size={20}
              weight={active ? "fill" : "regular"}
              className={active ? "text-primary" : undefined}
            />
            {t(`nav.${panel}`)}
          </button>
        );
      })}

      <div className="mt-auto">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("nav.reset")}
              onClick={() => setResetDialogOpen(true)}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowCounterClockwise size={18} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">{t("nav.reset")}</TooltipContent>
        </Tooltip>
      </div>
    </nav>
  );
}

export function MobileNav() {
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const togglePanel = useGameStore((state) => state.togglePanel);

  if (!game) return null;
  const panels = getUnlockedPanels(game);

  return (
    <nav
      aria-label={t("nav.primaryAria")}
      className="flex h-16 shrink-0 items-stretch border-t border-border bg-card md:hidden"
    >
      {panels.map((panel) => {
        const active = activePanel === panel;
        const Icon = PANEL_ICONS[panel];
        return (
          <button
            key={panel}
            type="button"
            onClick={() => togglePanel(panel)}
            aria-pressed={active}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-1.5 text-[11px] font-medium leading-none text-muted-foreground outline-none transition-colors focus-visible:bg-muted",
              active && "text-foreground",
            )}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-4 top-0 h-[2px] rounded-full bg-primary"
              />
            )}
            <Icon
              size={22}
              weight={active ? "fill" : "regular"}
              className={active ? "text-primary" : undefined}
            />
            {t(`nav.${panel}`)}
          </button>
        );
      })}
    </nav>
  );
}
