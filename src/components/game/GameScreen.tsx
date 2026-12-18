"use client";

import { WorldMap } from "@/components/map/WorldMap";
import { Hud } from "@/components/hud/Hud";
import { TutorialOverlay } from "@/components/tutorial/TutorialOverlay";
import { getCity } from "@/data/cities";
import { t } from "@/i18n";
import { useGameStore } from "@/store/useGameStore";
import { DetailPanel } from "./DetailPanel";
import { GameLoop } from "./GameLoop";
import { GameModals, ResetSaveDialog } from "./GameModals";
import { NoticeToast } from "./NoticeToast";
import { MobileNav, Rail } from "./Rail";

function openHqPanel() {
  const store = useGameStore.getState();
  if (store.activePanel !== "hq") store.togglePanel("hq");
}

export function GameScreen() {
  const game = useGameStore((state) => state.game);

  if (!game) return null;

  const city = getCity(game.company.cityId);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      <GameLoop />
      <Hud />

      <div className="flex min-h-0 flex-1">
        <Rail />
        <main className="relative min-w-0 flex-1 overflow-hidden bg-[#0a0a0c]">
          <WorldMap
            mode="game"
            hqCityId={game.company.cityId}
            selectedContinent={city.continent}
            users={game.users}
            onOpenHq={openHqPanel}
          />
          <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-4 rounded-md border border-border bg-card/90 px-3 py-1.5 md:flex">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary"
              />
              {t("map.legendHq")}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span aria-hidden="true" className="flex items-center gap-[2px]">
                <span className="size-[3px] rounded-full bg-primary/80" />
                <span className="size-[3px] rounded-full bg-primary/80" />
                <span className="size-[3px] rounded-full bg-primary/80" />
              </span>
              {t("map.legendUsers")}
            </span>
          </div>
        </main>
      </div>

      <MobileNav />
      <DetailPanel />
      <TutorialOverlay />
      <GameModals />
      <ResetSaveDialog />
      <NoticeToast />
    </div>
  );
}
