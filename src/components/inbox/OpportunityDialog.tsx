"use client";

import {
  ActionDialogContent,
  DialogEyebrow,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { getOpportunityDef, INBOX } from "@/data/m5";
import { t } from "@/i18n";
import { formatMoney } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

/** Accept or decline an opportunity email (university, interview, conference). */
export function OpportunityDialog({ onClose }: { onClose: () => void }) {
  const game = useGameStore((state) => state.game);
  const respondOpportunity = useGameStore((state) => state.respondOpportunity);
  const kind = game?.opportunity.active;
  if (!game || !kind) return null;
  const def = getOpportunityDef(kind);

  const cost = def.cost ?? 0;
  const affordable = game.cash + EPS >= cost;

  let desc = "";
  if (kind === "university") {
    desc = t("opportunity.desc.university", {
      cost: formatMoney(cost),
      rp: def.rpPerDay ?? 0,
      days: def.rpDays ?? 0,
    });
  } else if (kind === "interview") {
    desc = t("opportunity.desc.interview", {
      hype: def.hype ?? 0,
      chance: Math.round((def.mangledChance ?? 0) * 100),
      trust: def.mangledTrust ?? 0,
    });
  } else {
    desc = t("opportunity.desc.conference", {
      cost: formatMoney(cost),
      hype: def.hype ?? 0,
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("opportunity.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 pr-6 text-lg font-semibold leading-tight tracking-tight">
            {t(`opportunity.title.${kind}` as Parameters<typeof t>[0])}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {desc}
          </DialogDescription>

          <p className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>{t("inbox.daysLeft", { days: INBOX.actionableDeadlineDays })}</span>
            {cost > 0 && <Mono className="text-foreground">{formatMoney(cost)}</Mono>}
          </p>
          {!affordable && (
            <p className="mt-2 text-[11px] leading-snug text-red-300">
              {t("opportunity.needCash", { cost: formatMoney(cost) })}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => respondOpportunity(false)}
              className="bg-background"
            >
              {t("opportunity.decline")}
            </Button>
            <Button
              type="button"
              disabled={!affordable}
              onClick={() => respondOpportunity(true)}
            >
              {t("opportunity.accept")}
            </Button>
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
