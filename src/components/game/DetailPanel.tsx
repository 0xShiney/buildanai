"use client";

import { X } from "@phosphor-icons/react";
import { DataPanel } from "@/components/data/DataPanel";
import { FundingPanel } from "@/components/funding/FundingPanel";
import { HqPanel } from "@/components/hq/HqPanel";
import { InboxPanel } from "@/components/inbox/InboxPanel";
import { LeaderboardPanel } from "@/components/leaderboard/LeaderboardPanel";
import { ResearchPanel } from "@/components/research/ResearchPanel";
import { ModelsPanel } from "@/components/models/ModelsPanel";
import { PricingPanel } from "@/components/pricing/PricingPanel";
import { StaffPanel } from "@/components/staff/StaffPanel";
import { TrainingPanel } from "@/components/training/TrainingPanel";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { isPanelUnlocked, type PanelId } from "@/game";
import { useIsMobile } from "@/hooks/useIsMobile";
import { t, type MessageKey } from "@/i18n";
import { useGameStore } from "@/store/useGameStore";

const PANEL_COPY: Record<PanelId, { title: MessageKey; desc: MessageKey }> = {
  hq: { title: "panel.hq.title", desc: "panel.hq.desc" },
  inbox: { title: "panel.inbox.title", desc: "panel.inbox.desc" },
  data: { title: "panel.data.title", desc: "panel.data.desc" },
  training: { title: "panel.training.title", desc: "panel.training.desc" },
  staff: { title: "panel.staff.title", desc: "panel.staff.desc" },
  models: { title: "panel.models.title", desc: "panel.models.desc" },
  pricing: { title: "panel.pricing.title", desc: "panel.pricing.desc" },
  leaderboard: {
    title: "panel.leaderboard.title",
    desc: "panel.leaderboard.desc",
  },
  research: { title: "panel.research.title", desc: "panel.research.desc" },
  funding: {
    title: "panel.funding.title",
    desc: "panel.funding.desc",
  },
};

function PanelContent({ panel }: { panel: PanelId }) {
  if (panel === "hq") return <HqPanel />;
  if (panel === "inbox") return <InboxPanel />;
  if (panel === "research") return <ResearchPanel />;
  if (panel === "data") return <DataPanel />;
  if (panel === "training") return <TrainingPanel />;
  if (panel === "models") return <ModelsPanel />;
  if (panel === "pricing") return <PricingPanel />;
  if (panel === "staff") return <StaffPanel />;
  if (panel === "funding") return <FundingPanel />;
  return <LeaderboardPanel />;
}

export function DetailPanel() {
  const isMobile = useIsMobile();
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const closePanel = useGameStore((state) => state.closePanel);

  if (!game) return null;

  const panel: PanelId | null =
    activePanel && isPanelUnlocked(game, activePanel) ? activePanel : null;
  const open = panel !== null;
  const copy = panel ? PANEL_COPY[panel] : null;

  const body = panel && copy ? (
    <>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-tight tracking-tight">
            {t(copy.title)}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t(copy.desc)}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={closePanel}
          aria-label={t("common.close")}
          className="-mr-1 -mt-1 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <X size={16} />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4 sm:px-5">
        <PanelContent panel={panel} />
      </div>
    </>
  ) : null;

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (!next) closePanel();
        }}
      >
        <DrawerContent
          className="rounded-t-lg border-t border-border bg-card p-0 outline-none"
          style={{ maxHeight: "88dvh" }}
        >
          <DrawerHeader className="sr-only">
            <DrawerTitle>{copy ? t(copy.title) : ""}</DrawerTitle>
            <DrawerDescription>{copy ? t(copy.desc) : ""}</DrawerDescription>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closePanel();
      }}
      modal={false}
    >
      <SheetContent
        side="right"
        showOverlay={false}
        showCloseButton={false}
        className="w-full gap-0 border-l border-border bg-card p-0 shadow-none sm:max-w-[448px]"
        style={{ top: 64, bottom: 0, height: "auto" }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{copy ? t(copy.title) : ""}</SheetTitle>
          <SheetDescription>{copy ? t(copy.desc) : ""}</SheetDescription>
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  );
}
