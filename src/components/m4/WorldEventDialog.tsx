"use client";

import {
  ActionDialogContent,
  DialogEyebrow,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCity } from "@/data/cities";
import { WORLD } from "@/data/m4";
import { getStockUpPrice, type WorldEventChoice } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

function regionList(regions: string[] | undefined): string {
  return (regions ?? [])
    .map((id) => t(`continent.${id}` as MessageKey))
    .join(", ");
}

const COPY_PREFIX = {
  chipShortage: "world.chip",
  exportControls: "world.export",
  heatWave: "world.heat",
  dataLawsuit: "world.lawsuit",
  gridOutage: "world.outage",
} as const;

const BUTTONS: Record<
  string,
  { choice: WorldEventChoice; label: string }[]
> = {
  chipShortage: [
    { choice: "stockUp", label: "stockUp" },
    { choice: "rideOut", label: "rideOut" },
  ],
  exportControls: [{ choice: "rideOut", label: "ack" }],
  heatWave: [
    { choice: "throttle", label: "throttle" },
    { choice: "rideOut", label: "rideOut" },
  ],
  dataLawsuit: [
    { choice: "settle", label: "settle" },
    { choice: "fight", label: "fight" },
  ],
  gridOutage: [
    { choice: "sacrificeFree", label: "free" },
    { choice: "sacrificeApi", label: "api" },
  ],
};

/** Response dialog for each world event. No event fires without a choice. */
export function WorldEventDialog({ onClose }: { onClose: () => void }) {
  const game = useGameStore((state) => state.game);
  const respond = useGameStore((state) => state.respondWorldEvent);

  const event = game?.world.pendingEvent;
  if (!game || !event) return null;

  const prefix = COPY_PREFIX[event.type];
  const params = {
    price: formatMoney(getStockUpPrice(game)),
    pct: Math.round(((event.priceMult ?? WORLD.chipShortage.priceMult) - 1) * 100),
    days: event.days ?? 0,
    bonus: event.bonusC ?? WORLD.heatWave.bonusC,
    region: regionList(event.regions),
    regions: regionList(event.regions),
    fine: formatMoney(event.fine ?? 0),
    trust: WORLD.dataLawsuit.trustLoss,
  };

  let desc: string = t(`${prefix}.desc` as MessageKey, params);
  if (event.type === "gridOutage") {
    const dcId = event.dcId ?? "hq";
    const regionId =
      dcId === "hq" ? getCity(game.company.cityId).continent : dcId;
    desc = t("world.outage.desc", {
      region: t(`continent.${regionId}` as MessageKey),
      days: event.days ?? 1,
    });
  }

  const buttons = BUTTONS[event.type] ?? [
    { choice: "rideOut" as WorldEventChoice, label: "rideOut" },
  ];

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("world.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-lg font-semibold leading-tight tracking-tight">
            {t(`${prefix}.title` as MessageKey)}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {desc}
          </DialogDescription>

          {event.type === "exportControls" && (
            <p className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              {t("world.export.note")}
            </p>
          )}
          {event.type === "dataLawsuit" && (
            <p className="mt-4 text-[11px] leading-snug text-muted-foreground">
              {t("world.lawsuit.risk", { fine: formatMoney(event.fine ?? 0) })}
            </p>
          )}
          {event.type === "gridOutage" && (
            <ul className="mt-4 space-y-1 text-[11px] leading-snug text-muted-foreground">
              <li>{t("world.outage.freeNote")}</li>
              <li>{t("world.outage.apiNote")}</li>
            </ul>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            {buttons.map(({ choice, label }, index) => (
              <Button
                key={choice}
                type="button"
                variant={index === 0 ? "default" : "outline"}
                onClick={() => respond(choice)}
                className={
                  index === 0
                    ? "h-auto whitespace-normal px-3 py-2 text-center leading-snug"
                    : "h-auto whitespace-normal bg-background px-3 py-2 text-center leading-snug"
                }
              >
                {t(`${prefix}.${label}` as MessageKey, params)}
              </Button>
            ))}
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
