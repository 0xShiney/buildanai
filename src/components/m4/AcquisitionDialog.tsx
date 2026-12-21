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
import { Mono } from "@/components/ui/mono";
import { t } from "@/i18n";
import { formatMoney } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/** Acquisition soft-lose: accept, cash out, and keep playing as a sandbox. */
export function AcquisitionDialog({ onClose }: { onClose: () => void }) {
  const game = useGameStore((state) => state.game);
  const accept = useGameStore((state) => state.acceptAcquisition);
  const decline = useGameStore((state) => state.declineAcquisition);
  const offer = game?.pendingAcquisition;
  if (!game || !offer) return null;

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("acquisition.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-lg font-semibold leading-tight tracking-tight">
            {t("acquisition.title", { buyer: t("acquisition.buyer") })}
          </DialogTitle>
          <Mono className="mt-3 block text-2xl font-semibold leading-none text-primary">
            {formatMoney(offer.amount)}
          </Mono>
          <DialogDescription className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {offer.forced
              ? t("acquisition.descForced", {
                  amount: formatMoney(offer.amount),
                })
              : t("acquisition.desc", { amount: formatMoney(offer.amount) })}
          </DialogDescription>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={decline}
              className="h-auto whitespace-normal bg-background px-3 py-2 text-center leading-snug"
            >
              {t("acquisition.refuse")}
            </Button>
            <Button
              type="button"
              onClick={accept}
              className="h-auto whitespace-normal px-3 py-2 text-center leading-snug"
            >
              {t("acquisition.accept", { amount: formatMoney(offer.amount) })}
            </Button>
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
