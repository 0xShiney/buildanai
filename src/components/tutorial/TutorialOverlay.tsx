"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getTutorialStep } from "@/data/tutorial";
import { getBlockingModal } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { useGameStore } from "@/store/useGameStore";

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Viewport {
  w: number;
  h: number;
}

const PAD = 6;
const TOOLTIP_MAX_W = 320;

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.right - b.right) < 0.5 &&
    Math.abs(a.bottom - b.bottom) < 0.5
  );
}

/**
 * Contextual single-spotlight coach mark. It follows the step from the engine,
 * opens the panel that holds the target, and can always be skipped or disabled.
 */
export function TutorialOverlay() {
  const game = useGameStore((state) => state.game);
  const activePanel = useGameStore((state) => state.activePanel);
  const skipTutorialStep = useGameStore((state) => state.skipTutorialStep);
  const disableTutorial = useGameStore((state) => state.disableTutorial);

  const step = game?.tutorial.active ?? null;
  const disabled = Boolean(game?.tutorial.disabled);
  const blocking = game ? getBlockingModal(game) : null;
  const show = Boolean(step && !disabled && !blocking);

  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ w: 1280, h: 720 });

  // Close the panel for tips that point at the HUD. Runs when the step changes.
  useEffect(() => {
    if (!step) return;
    const def = getTutorialStep(step);
    if (def.panel !== null) return;
    const store = useGameStore.getState();
    if (store.game && store.activePanel !== null) store.closePanel();
  }, [step]);

  // Keep the target's panel open while the tip is active. Modals can dismiss
  // the non-modal sheet when the player clicks them, so this reopens it after.
  useEffect(() => {
    if (!step || blocking) return;
    const def = getTutorialStep(step);
    if (def.panel === null) return;
    const store = useGameStore.getState();
    if (!store.game) return;
    if (store.activePanel !== def.panel) store.togglePanel(def.panel);
  }, [step, blocking, activePanel]);

  // Track the target's box every frame while the tip is visible.
  useEffect(() => {
    if (!show || !step) {
      // Nothing to measure while hidden; the first frame clears any stale box.
      return;
    }

    const def = getTutorialStep(step);
    const selector = `[data-tutorial="${def.target}"]`;
    let raf = 0;
    let scrolled = false;

    const measure = () => {
      // The same target can exist on desktop and mobile; use the visible one.
      const candidates = document.querySelectorAll<HTMLElement>(selector);
      let el: HTMLElement | null = null;
      let box: DOMRect | null = null;
      for (const candidate of candidates) {
        const candidateRect = candidate.getBoundingClientRect();
        if (candidateRect.width > 0 && candidateRect.height > 0) {
          el = candidate;
          box = candidateRect;
          break;
        }
      }
      if (el && box) {
        if (!scrolled) {
          scrolled = true;
          el.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        const next: Rect = {
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
        };
        setRect((prev) => (sameRect(prev, next) ? prev : next));
      } else {
        setRect((prev) => (prev === null ? prev : null));
      }

      setViewport((prev) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        return prev.w === w && prev.h === h ? prev : { w, h };
      });

      raf = requestAnimationFrame(measure);
    };

    raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [show, step, activePanel]);

  if (!game || !step || !show) return null;

  const copy = t(`tutorial.${step}` as MessageKey);
  const vw = viewport.w;
  const vh = viewport.h;
  const tooltipWidth = Math.min(TOOLTIP_MAX_W, vw - 24);

  const tip = (
    <div
      className="pointer-events-auto rounded-lg border border-primary/60 bg-[#0c0c0f] p-3.5"
      style={{ width: tooltipWidth }}
    >
      <p className="text-sm leading-snug text-foreground">{copy}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={disableTutorial}
          className="rounded-sm text-[11px] text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("tutorial.disable")}
        </button>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={skipTutorialStep}
          className="h-7 border-border bg-background px-2.5 text-[11px]"
        >
          {t("tutorial.skip")}
        </Button>
      </div>
    </div>
  );

  if (!rect) {
    // No target yet: keep the page usable and show the tip at the bottom.
    return (
      <aside
        aria-label={t("tutorial.aria")}
        className="pointer-events-none fixed inset-0 z-[60]"
      >
        <div className="absolute inset-x-0 bottom-5 flex justify-center px-3">
          {tip}
        </div>
      </aside>
    );
  }

  const holeLeft = Math.max(0, rect.left - PAD);
  const holeTop = Math.max(0, rect.top - PAD);
  const holeRight = Math.min(vw, rect.right + PAD);
  const holeBottom = Math.min(vh, rect.bottom + PAD);
  const holeW = Math.max(0, holeRight - holeLeft);
  const holeH = Math.max(0, holeBottom - holeTop);

  // Place the tooltip below the hole if it fits, otherwise above it.
  const spaceBelow = vh - holeBottom;
  const spaceAbove = holeTop;
  const center = (holeLeft + holeRight) / 2;
  const left = Math.min(
    Math.max(12, center - tooltipWidth / 2),
    Math.max(12, vw - tooltipWidth - 12),
  );
  let top: number;
  let transform: string | undefined;
  if (spaceBelow >= 140) {
    top = holeBottom + 12;
  } else if (spaceAbove >= 150) {
    top = holeTop - 12;
    transform = "translateY(-100%)";
  } else {
    top = Math.min(Math.max(12, holeBottom + 12), Math.max(12, vh - 150));
  }

  return (
    <aside aria-label={t("tutorial.aria")} className="pointer-events-none fixed inset-0 z-[60]">
      {/* Four panels around the hole keep the target clickable. */}
      <div
        className="pointer-events-auto fixed bg-black/70"
        style={{ left: 0, top: 0, width: vw, height: holeTop }}
      />
      <div
        className="pointer-events-auto fixed bg-black/70"
        style={{ left: 0, top: holeBottom, width: vw, height: Math.max(0, vh - holeBottom) }}
      />
      <div
        className="pointer-events-auto fixed bg-black/70"
        style={{ left: 0, top: holeTop, width: holeLeft, height: holeH }}
      />
      <div
        className="pointer-events-auto fixed bg-black/70"
        style={{
          left: holeRight,
          top: holeTop,
          width: Math.max(0, vw - holeRight),
          height: holeH,
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed rounded-lg border-2 border-primary"
        style={{ left: holeLeft, top: holeTop, width: holeW, height: holeH }}
      />

      <div
        className="pointer-events-none fixed"
        style={{ left, top, width: tooltipWidth, transform }}
      >
        {tip}
      </div>
    </aside>
  );
}
