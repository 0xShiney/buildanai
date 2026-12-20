"use client";

import { useEffect } from "react";
import { TICK_INTERVAL_MS_AT_1X } from "@/data/balance";
import { getBlockingModal } from "@/game";
import { useGameStore } from "@/store/useGameStore";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Drives the day tick from requestAnimationFrame.
 * Stops for pause, hidden tabs, blocking modals, and an open offer dialog.
 */
export function GameLoop() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let accumulator = 0;

    const frame = (now: number) => {
      const dt = Math.min(250, Math.max(0, now - last));
      last = now;

      const store = useGameStore.getState();
      const game = store.game;
      const blocked =
        !game ||
        store.paused ||
        document.hidden ||
        store.fundingOfferId !== null ||
        store.newsDialogId !== null ||
        getBlockingModal(game) !== null;

      if (blocked) {
        accumulator = 0;
      } else {
        accumulator += dt;
        const interval = TICK_INTERVAL_MS_AT_1X / store.speed;
        let guard = 0;
        while (accumulator >= interval && guard < 8) {
          accumulator -= interval;
          guard += 1;
          useGameStore.getState().doTick();
          const after = useGameStore.getState();
          if (
            !after.game ||
            after.paused ||
            after.fundingOfferId !== null ||
            after.newsDialogId !== null ||
            getBlockingModal(after.game) !== null
          ) {
            accumulator = 0;
            break;
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    const onVisibility = () => {
      last = performance.now();
      accumulator = 0;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      const store = useGameStore.getState();
      if (!store.game) return;
      if (store.fundingOfferId !== null) return;
      if (getBlockingModal(store.game) !== null) return;
      event.preventDefault();
      store.togglePause();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return null;
}
