"use client";

import { UsersThree } from "@phosphor-icons/react";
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
import { getCompetitor } from "@/data/competitors";
import { t, type MessageKey } from "@/i18n";
import { formatMoney } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

export function PoachDialog({ onClose }: { onClose: () => void }) {
  const game = useGameStore((state) => state.game);
  const resolvePoach = useGameStore((state) => state.resolvePoach);

  const poach = game?.pendingPoach;
  if (!game || !poach) return null;

  const staff = game.staff.find((member) => member.id === poach.staffId);
  const lab = getCompetitor(poach.labId)?.name ?? poach.labId;
  const roleName = staff
    ? t(`staff.role.${staff.role}` as MessageKey)
    : t("staff.role.researcher");
  const offered = formatMoney(poach.offeredSalary);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("rival.dialog.eyebrow")}</DialogEyebrow>

          <div className="mt-3 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
              <UsersThree size={20} weight="fill" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight tracking-tight">
                {t("rival.poach.title", { lab, role: roleName })}
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t("rival.poach.desc", { salary: offered })}
              </DialogDescription>
            </div>
          </div>

          {staff ? (
            <div className="mt-4 rounded-md border border-border bg-background px-3 py-2.5">
              <p className="text-xs font-medium">
                {t("staff.roster.title")} · {roleName}
              </p>
              <Mono className="mt-1 block text-[11px] text-muted-foreground">
                {t("rival.poach.current", {
                  salary: formatMoney(staff.salary),
                })}
              </Mono>
            </div>
          ) : (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {t("rival.poach.gone")}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => resolvePoach(false)}
              className="bg-background"
            >
              {t("rival.poach.lose")}
            </Button>
            <Button
              type="button"
              onClick={() => resolvePoach(true)}
              disabled={!staff}
            >
              {t("rival.poach.match", { salary: offered })}
            </Button>
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
