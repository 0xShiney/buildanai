"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import * as engine from "@/game";
import type {
  DatasetId,
  DecisionChoice,
  GameState,
  GpuTierId,
  ModelId,
  NewGameInput,
  PanelId,
  Speed,
} from "@/game";

export const SAVE_KEY = "build-an-ai-save";
export const SAVE_VERSION = 2;

interface PersistedGameState {
  game: GameState | null;
  speed: Speed;
}

interface GameStore extends PersistedGameState {
  paused: boolean;
  activePanel: PanelId | null;
  fundingOfferId: string | null;
  resetDialogOpen: boolean;
  newGame: (input: NewGameInput) => void;
  resetGame: () => void;
  doTick: () => void;
  buyGpu: (tierId: GpuTierId) => void;
  installGpu: (inventoryIndex?: number) => void;
  uninstallGpu: (instanceId: string) => void;
  toggleGpu: (instanceId: string) => void;
  upgradePower: () => void;
  upgradeCooling: () => void;
  setBreaker: (on: boolean) => void;
  acquireDataset: (datasetId: DatasetId) => void;
  startTraining: (modelId: ModelId, datasetId: DatasetId) => void;
  resolveDecision: (choice: DecisionChoice) => void;
  markModelRevealed: (modelId: string) => void;
  releaseModel: (modelId: string) => void;
  acceptOffer: (offerId: string) => void;
  declineOffer: (offerId: string) => void;
  dismissGoalSummary: () => void;
  skipTutorialStep: () => void;
  disableTutorial: () => void;
  setSpeed: (speed: Speed) => void;
  togglePause: () => void;
  togglePanel: (panel: PanelId) => void;
  closePanel: () => void;
  openFundingOffer: (offerId: string) => void;
  closeFundingOffer: () => void;
  setResetDialogOpen: (open: boolean) => void;
  setTrainingShare: (share: number) => void;
  setPlanPrice: (plan: "plus" | "pro", price: number) => void;
  setPlanLimit: (plan: "free" | "plus" | "pro", limit: number) => void;
  setProFlagship: (on: boolean) => void;
  setApiPrice: (kind: "input" | "output", price: number) => void;
  runTeaser: () => void;
  runDemoDay: () => void;
  announceModel: (
    modelId: ModelId,
    datasetId: DatasetId,
    days: number,
  ) => void;
  cancelAnnouncement: () => void;
  distillModel: (sourceId: string) => void;
  setFreeServingModel: (modelId: string | null) => void;
  deprecateModel: (modelId: string) => void;
}

function migratePersisted(
  persistedState: unknown,
  version: number,
): PersistedGameState {
  const state = (persistedState ?? {}) as Partial<PersistedGameState>;
  const game =
    version < SAVE_VERSION ? engine.migrateGameState(state.game) : state.game ?? null;
  return {
    game: game ?? null,
    speed: state.speed === 2 || state.speed === 4 ? state.speed : 1,
  };
}

export const useGameStore = create<GameStore>()(
  persist(
    (set) => {
      /** Apply a pure engine action to the saved game. */
      const apply = (fn: (game: GameState) => GameState) =>
        set((state) => {
          if (!state.game) return state;
          const next = fn(state.game);
          return next === state.game ? state : { game: next };
        });

      return {
        game: null,
        speed: 1,
        paused: false,
        activePanel: null,
        fundingOfferId: null,
        resetDialogOpen: false,

        newGame: (input) =>
          set(() => ({
            game: engine.createNewGameState(input),
            speed: 1,
            paused: false,
            activePanel: "hq",
            fundingOfferId: null,
            resetDialogOpen: false,
          })),

        resetGame: () =>
          set(() => ({
            game: null,
            speed: 1,
            paused: false,
            activePanel: null,
            fundingOfferId: null,
            resetDialogOpen: false,
          })),

        doTick: () =>
          set((state) => {
            const game = state.game;
            if (!game) return state;
            if (engine.getBlockingModal(game) !== null) return state;
            const next = engine.tick(game);
            return next === game ? state : { game: next };
          }),

        buyGpu: (tierId) => apply((game) => engine.buyGpu(game, tierId)),
        installGpu: (inventoryIndex = 0) =>
          apply((game) => engine.installGpu(game, inventoryIndex)),
        uninstallGpu: (instanceId) =>
          apply((game) => engine.uninstallGpu(game, instanceId)),
        toggleGpu: (instanceId) =>
          apply((game) => engine.toggleGpu(game, instanceId)),
        upgradePower: () => apply((game) => engine.upgradePower(game)),
        upgradeCooling: () => apply((game) => engine.upgradeCooling(game)),
        setBreaker: (on) => apply((game) => engine.setBreaker(game, on)),
        acquireDataset: (datasetId) =>
          apply((game) => engine.acquireDataset(game, datasetId)),
        startTraining: (modelId, datasetId) =>
          apply((game) => engine.startTraining(game, modelId, datasetId)),
        resolveDecision: (choice) =>
          apply((game) => engine.resolveDecision(game, choice)),
        markModelRevealed: (modelId) =>
          apply((game) => engine.markModelRevealed(game, modelId)),
        releaseModel: (modelId) =>
          apply((game) => engine.releaseModel(game, modelId)),
        acceptOffer: (offerId) => {
          apply((game) => engine.acceptOffer(game, offerId));
          set((state) => {
            const offer = state.game?.fundingOffers.find(
              (item) => item.id === offerId,
            );
            if (!offer || offer.status !== "accepted") return state;
            return state.fundingOfferId === offerId
              ? { fundingOfferId: null }
              : state;
          });
        },
        declineOffer: (offerId) =>
          apply((game) => engine.declineOffer(game, offerId)),
        dismissGoalSummary: () =>
          apply((game) => engine.dismissGoalSummary(game)),
        skipTutorialStep: () =>
          apply((game) => engine.skipTutorialStep(game)),
        disableTutorial: () => apply((game) => engine.disableTutorial(game)),

        setSpeed: (speed) => set(() => ({ speed, paused: false })),
        togglePause: () =>
          set((state) => (state.game ? { paused: !state.paused } : state)),

        togglePanel: (panel) =>
          set((state) => {
            if (state.activePanel === panel) return { activePanel: null };
            if (state.game && !engine.isPanelUnlocked(state.game, panel)) {
              return state;
            }
            return { activePanel: panel };
          }),
        closePanel: () => set(() => ({ activePanel: null })),
        openFundingOffer: (offerId) => set(() => ({ fundingOfferId: offerId })),
        closeFundingOffer: () => set(() => ({ fundingOfferId: null })),
        setResetDialogOpen: (open) => set(() => ({ resetDialogOpen: open })),

        setTrainingShare: (share) =>
          apply((game) => engine.setTrainingShare(game, share)),
        setPlanPrice: (plan, price) =>
          apply((game) => engine.setPlanPrice(game, plan, price)),
        setPlanLimit: (plan, limit) =>
          apply((game) => engine.setPlanLimit(game, plan, limit)),
        setProFlagship: (on) =>
          apply((game) => engine.setProFlagship(game, on)),
        setApiPrice: (kind, price) =>
          apply((game) => engine.setApiPrice(game, kind, price)),
        runTeaser: () => apply((game) => engine.runTeaser(game)),
        runDemoDay: () => apply((game) => engine.runDemoDay(game)),
        announceModel: (modelId, datasetId, days) =>
          apply((game) => engine.announceModel(game, modelId, datasetId, days)),
        cancelAnnouncement: () =>
          apply((game) => engine.cancelAnnouncement(game)),
        distillModel: (sourceId) =>
          apply((game) => engine.distillModel(game, sourceId)),
        setFreeServingModel: (modelId) =>
          apply((game) => engine.setFreeServingModel(game, modelId)),
        deprecateModel: (modelId) =>
          apply((game) => engine.deprecateModel(game, modelId)),
      };
    },
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state): PersistedGameState => ({
        game: state.game,
        speed: state.speed,
      }),
      migrate: migratePersisted,
    },
  ),
);
