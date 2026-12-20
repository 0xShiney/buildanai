"use client";

import { useEffect, useState } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { setLocale, t } from "@/i18n";
import { useGameStore } from "@/store/useGameStore";

export function AppRoot() {
  const [ready, setReady] = useState(false);
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const brand = game?.company.logo.color;
  setLocale(locale);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve(useGameStore.persist.rehydrate()).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (brand) {
      document.documentElement.style.setProperty("--brand", brand);
    }
  }, [brand]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <span aria-hidden="true" className="size-3 rounded-[3px] bg-primary" />
          {t("boot.loading")}
        </div>
      </div>
    );
  }

  if (!game) return <Onboarding key={locale} />;

  return <GameScreen key={locale} />;
}
