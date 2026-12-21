"use client";

import {
  ArrowCounterClockwise,
  Buildings,
  ChartLineUp,
  Cube,
  Database,
  EnvelopeSimple,
  Flask,
  HandCoins,
  Tag,
  Trophy,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";
import { NewsFeed } from "@/components/rivals/NewsFeed";
import { Button } from "@/components/ui/button";
import { getUnlockedPanels, getUnreadInboxCount, type PanelId } from "@/game";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const PANEL_ICONS: Record<PanelId, Icon> = {
  hq: Buildings,
  inbox: EnvelopeSimple,
  data: Database,
  training: ChartLineUp,
  staff: UsersThree,
  models: Cube,
  pricing: Tag,
  leaderboard: Trophy,
  research: Flask,
  funding: HandCoins,
};

export function Rail() {
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const setResetDialogOpen = useGameStore((state) => state.setResetDialogOpen);
  const locale = useGameStore((state) => state.locale);
  const setLocale = useGameStore((state) => state.setLocale);

  if (!game) return null;
  const panels = getUnlockedPanels(game);
  const unread = getUnreadInboxCount(game);

  return (
    <nav
      aria-label={t("nav.primaryAria")}
      className="hidden w-56 shrink-0 flex-col gap-2 border-r border-border bg-card pb-2 md:flex"
    >
      <div className="flex shrink-0 flex-col gap-1 p-2">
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
                "relative flex w-full items-center gap-2.5 rounded-md border border-transparent px-2.5 py-2 text-left text-xs font-medium leading-none text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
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
                size={18}
                weight={active ? "fill" : "regular"}
                className={active ? "shrink-0 text-primary" : "shrink-0"}
              />
              <span className="min-w-0 flex-1 truncate">{t(`nav.${panel}`)}</span>
              {panel === "inbox" && unread > 0 && (
                <span
                  aria-label={t("inbox.unreadAria", { count: unread })}
                  className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground"
                >
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-2">
        <NewsFeed />
      </div>

      <div className="flex shrink-0 flex-col gap-1 border-t border-border px-2 pt-2">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label={t("lang.aria")}
          onClick={() => setLocale(locale === "en" ? "id" : "en")}
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
        >
          <span className="font-mono text-[10px] font-semibold uppercase">
            {locale === "en" ? "ID" : "EN"}
          </span>
          {locale === "en" ? t("lang.id") : t("lang.en")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label={t("nav.reset")}
          onClick={() => setResetDialogOpen(true)}
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowCounterClockwise size={15} />
          {t("nav.reset")}
        </Button>
      </div>
    </nav>
  );
}

export function MobileNav() {
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const locale = useGameStore((state) => state.locale);
  const setLocale = useGameStore((state) => state.setLocale);

  if (!game) return null;
  const panels = getUnlockedPanels(game);
  const unread = getUnreadInboxCount(game);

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
            data-tutorial={`nav-${panel}`}
            className={cn(
              "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[9px] font-medium leading-none text-muted-foreground outline-none transition-colors focus-visible:bg-muted",
              active && "text-foreground",
            )}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-primary"
              />
            )}
            <span className="relative">
              <Icon
                size={19}
                weight={active ? "fill" : "regular"}
                className={active ? "shrink-0 text-primary" : "shrink-0"}
              />
              {panel === "inbox" && unread > 0 && (
                <span
                  aria-label={t("inbox.unreadAria", { count: unread })}
                  className="absolute -right-2 -top-1.5 min-w-[14px] rounded-full bg-primary px-1 text-center text-[9px] font-semibold leading-[14px] text-primary-foreground"
                >
                  {unread}
                </span>
              )}
            </span>
            <span className="w-full truncate text-center">{t(`nav.${panel}`)}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => setLocale(locale === "en" ? "id" : "en")}
        aria-label={t("lang.aria")}
        className="relative flex w-11 shrink-0 items-center justify-center text-[10px] font-semibold uppercase text-muted-foreground outline-none transition-colors focus-visible:bg-muted"
      >
        {locale === "en" ? "ID" : "EN"}
      </button>
    </nav>
  );
}
