"use client";

import { Buildings, MapPin, UsersThree } from "@phosphor-icons/react";
import { RegionPanel } from "@/components/map/RegionPanel";
import { WorldMap } from "@/components/map/WorldMap";
import { Hud } from "@/components/hud/Hud";
import { MobileNewsTicker } from "@/components/rivals/NewsFeed";
import { TutorialOverlay } from "@/components/tutorial/TutorialOverlay";
import { getCity } from "@/data/cities";
import { getRegionStatuses, type MapLayer } from "@/game";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";
import { DetailPanel } from "./DetailPanel";
import { GameLoop } from "./GameLoop";
import { GameModals, ResetSaveDialog } from "./GameModals";
import { NoticeToast } from "./NoticeToast";
import { MobileNav, Rail } from "./Rail";

const LAYERS: readonly {
  id: MapLayer;
  label: "map.layer.hq" | "map.layer.dc" | "map.layer.users";
  icon: typeof Buildings;
}[] = [
  { id: "hq", label: "map.layer.hq", icon: Buildings },
  { id: "dc", label: "map.layer.dc", icon: MapPin },
  { id: "users", label: "map.layer.users", icon: UsersThree },
];

function openHqPanel() {
  const store = useGameStore.getState();
  if (store.activePanel !== "hq") store.togglePanel("hq");
}

export function GameScreen() {
  const game = useGameStore((state) => state.game);
  const mapLayer = useGameStore((state) => state.mapLayer);
  const selectedRegionId = useGameStore((state) => state.selectedRegionId);
  const setMapLayer = useGameStore((state) => state.setMapLayer);
  const selectRegion = useGameStore((state) => state.selectRegion);

  if (!game) return null;

  const city = getCity(game.company.cityId);
  const regionPins = getRegionStatuses(game).map((status) => ({
    regionId: status.region.id,
    cityId: status.region.cityId,
    status: (
      status.isHome
        ? "home"
        : status.hasDataCenter
          ? "owned"
          : status.hasRivalDataCenter
            ? "rival"
            : "buy"
    ) as "home" | "owned" | "buy" | "rival",
    red: status.red,
    latencyMs: status.latencyMs,
  }));
  const showRegionPanel =
    selectedRegionId !== null &&
    game.regions.some((region) => region.id === selectedRegionId);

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
            showUsers={mapLayer === "users"}
            regionPins={mapLayer === "dc" ? regionPins : []}
            selectedRegionId={selectedRegionId}
            onSelectRegion={(regionId) =>
              selectRegion(selectedRegionId === regionId ? null : regionId)
            }
            onOpenHq={openHqPanel}
          />

          <div
            role="group"
            aria-label={t("map.layerAria")}
            data-tutorial="map-layers"
            className="absolute left-2 top-2 z-10 flex items-center gap-0.5 rounded-md border border-border bg-card/95 p-0.5 sm:left-3 sm:top-3"
          >
            {LAYERS.map((layer) => {
              const active = mapLayer === layer.id;
              const Icon = layer.icon;
              return (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMapLayer(layer.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-sm px-2 py-1 text-[10px] font-medium leading-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:text-[11px]",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon size={12} weight={active ? "fill" : "regular"} />
                  {t(layer.label)}
                </button>
              );
            })}
          </div>

          {mapLayer === "dc" && !showRegionPanel && (
            <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 rounded-md border border-border bg-card/90 px-3 py-1.5 text-[11px] text-muted-foreground md:block">
              {t("map.regionHint")}
            </p>
          )}

          {mapLayer === "dc" && <RegionPanel />}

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

      <MobileNewsTicker />
      <MobileNav />
      <DetailPanel />
      <TutorialOverlay />
      <GameModals />
      <ResetSaveDialog />
      <NoticeToast />
    </div>
  );
}
