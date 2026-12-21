import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { PPA } from "../../data/m4";
import { getGpuTier } from "../../data/gpus";
import {
  acquireDataset,
  buyGpu,
  deprecateModel,
  dismissEnding,
  dismissGoalSummary,
  getBlockingModal,
  getIpoReadiness,
  getMetrics,
  getUnrevealedModel,
  goPublic,
  hireCandidate,
  installGpu,
  isDatasetOwned,
  isModelUnlocked,
  isPpaAvailable,
  markModelRevealed,
  redTeamEval,
  releaseModel,
  resolveCoup,
  resolveDecision,
  respondIncident,
  runTeaser,
  setApiPrice,
  setBreaker,
  setBusinessPrice,
  setFreeServingModel,
  setProFlagship,
  setTrainingShare,
  shipOpenWeights,
  uninstallGpu,
  startPpa,
  startTraining,
  tick,
  upgradeCooling,
  upgradePower,
  type GameState,
  type GpuTierId,
  type ModelId,
} from "../index";
import { makeGame, pumpInbox } from "./testUtils";

/**
 * A scripted "reasonable player" bot for the M4 Garage → IPO playtest.
 * It builds a rack, ships each model tier, hires a sales team, signs
 * Enterprise contracts, ships open weights, and goes public once ready.
 */
interface RunLog {
  state: GameState;
  milestones: { label: string; day: number }[];
  days: number;
}

const BASE_SALARY: Record<string, number> = {
  researcher: 120,
  mlEngineer: 110,
  dataEngineer: 100,
  infra: 110,
  sales: 150,
  marketing: 130,
  safety: 120,
};

function handleModals(state: GameState, milestones: RunLog["milestones"]): GameState {
  let s = state;
  for (let guard = 0; guard < 120; guard += 1) {
    // M5: actionable items live in the inbox and never pause the game. The
    // bot answers them like a player would.
    const fundingBefore = s.stats.fundingRaised;
    const signedBefore = s.stats.enterpriseSigned;
    s = pumpInbox(s, {
      funding: "accept",
      prospect: "accept",
      poach: (game, pending) => {
        const member = game.staff.find((m) => m.id === pending.staffId);
        const base = member ? BASE_SALARY[member.role] ?? 150 : 150;
        const worthKeeping = member
          ? ["sales", "safety", "dataEngineer", "researcher"].includes(member.role)
          : false;
        return worthKeeping && pending.offeredSalary <= base * 1.35 && game.cash >= 30_000;
      },
      worldEvent: (game, event) => {
        if (event.type === "dataLawsuit") {
          return game.cash >= (event.fine ?? 0) * 2 ? "fight" : "settle";
        }
        if (event.type === "gridOutage") return "sacrificeFree";
        return "rideOut";
      },
      acquisition: "decline",
      opportunity: "auto",
      research: "all",
      skipNewTips: true,
    });
    if (s.stats.fundingRaised > fundingBefore && fundingBefore === 0) {
      milestones.push({ label: "Preseed accepted", day: s.day });
    }
    if (s.stats.enterpriseSigned > signedBefore) {
      milestones.push({
        label: `Enterprise contract #${s.stats.enterpriseSigned}`,
        day: s.day,
      });
    }
    const modal = getBlockingModal(s);
    if (!modal) return s;
    if (modal === "decision") {
      const kind = s.activeRun!.pendingDecision!.kind;
      s = resolveDecision(s, kind === "lossSpike" ? "rollback" : "clean");
    } else if (modal === "reveal") {
      const model = getUnrevealedModel(s)!;
      s = markModelRevealed(s, model.id);
    } else if (modal === "goal") {
      s = dismissGoalSummary(s);
    } else if (modal === "incident") {
      s = respondIncident(s, s.cash >= 2_000 ? "postmortem" : "deny");
    } else if (modal === "coup") {
      s = resolveCoup(s, "stepAside");
      milestones.push({ label: "Board coup (stepped aside)", day: s.day });
    } else if (modal === "ending") {
      s = dismissEnding(s);
    } else {
      return s; // game over: let the loop stop
    }
  }
  return s;
}

const TIER_ORDER: ModelId[] = ["nano", "small", "medium", "large"];

function manage(
  state: GameState,
  milestones: RunLog["milestones"],
  bot: { lastTeaserDay: number },
): GameState {
  let s = state;

  // --- Release a finished model as soon as it is revealed (before training). ---
  if (s.activeRun === null) {
    const trained = s.models.find((m) => m.status === "trained" && m.revealed);
    if (trained) {
      const firstOfTier = !s.models.some(
        (m) =>
          m.id !== trained.id &&
          m.tierId === trained.tierId &&
          (m.status === "live" || m.status === "retired"),
      );
      s = setFreeServingModel(s, s.freeServingModelId ?? trained.id);
      const next = releaseModel(s, trained.id);
      if (next !== s) {
        s = next;
        if (firstOfTier) milestones.push({ label: `Released ${trained.tierId}`, day: s.day });
      }
    }
  }

  // M5: a growing pile of retired models adds inference drain. Deprecate them.
  for (const model of s.models) {
    if (model.status === "retired" && !model.deprecated) {
      const next = deprecateModel(s, model.id);
      if (next !== s) s = next;
    }
  }

  // --- Datasets: licensed data removes the safety gap and lifts scores. ---
  if (!isDatasetOwned(s, "licensed") && s.cash > 8_000 + 12_000) {
    s = acquireDataset(s, "licensed");
  } else if (!isDatasetOwned(s, "curated") && s.cash > 2_000 + 12_000) {
    s = acquireDataset(s, "curated");
  }

  // --- Breaker, cooling, power. ---
  const metrics = getMetrics(s);
  if (s.rack.breakerTripped && metrics.canResetBreaker) s = setBreaker(s, true);
  if (
    s.rack.cooling === "fan" &&
    s.rack.gpus.length >= 1 &&
    s.cash > BALANCE.cooling.cracCost + 3_000
  ) {
    s = upgradeCooling(s);
  }
  if (
    s.rack.powerCapacityKW < BALANCE.power.upgradedCapacityKW &&
    s.rack.gpus.length >= 2 &&
    s.cash > BALANCE.power.upgradeCost + 8_000
  ) {
    s = upgradePower(s);
  }

  // --- Research points: red-team each fresh model once for +10 RP. ---
  for (const model of s.models) {
    if (model.status === "trained" && !model.redTeamDone && s.cash > 3_000) {
      const next = redTeamEval(s, model.id);
      if (next !== s) s = next;
    }
  }

  // --- GPUs: rebuild the rack to the best config under the heat and power caps. ---
  {
    const cap = s.rack.powerCapacityKW;
    const maxKw = Math.min(cap, (79.5 - metrics.city.ambientC) / metrics.coolingK);
    const tiers: GpuTierId[] = ["t5", "t4", "t3", "t2", "t1"];
    // M5: T5 now needs an active PPA AND Custom Silicon research.
    const t5Ok =
      s.ppaStatus === "active" && s.research.unlocked.includes("customSilicon");
    const allowed = (id: GpuTierId) =>
      (id !== "t5" || t5Ok) &&
      (s.rack.powerCapacityKW >= BALANCE.power.upgradedCapacityKW - 1e-9 || id !== "t4") &&
      (s.rack.powerCapacityKW >= BALANCE.power.upgradedCapacityKW - 1e-9 || id !== "t5");
    const currentCompute = s.rack.gpus.reduce(
      (sum, gpu) => sum + getGpuTier(gpu.tier).compute,
      0,
    );
    // Cards already owned (rack or inventory) are reused for free.
    const ownedCounts: Record<string, number> = {};
    for (const gpu of s.rack.gpus) ownedCounts[gpu.tier] = (ownedCounts[gpu.tier] ?? 0) + 1;
    for (const tierId of s.rack.inventory) ownedCounts[tierId] = (ownedCounts[tierId] ?? 0) + 1;
    type Config = { counts: Partial<Record<GpuTierId, number>>; compute: number; cost: number; kw: number };
    let best: Config | null = null;
    for (let c1 = 0; c1 <= 4; c1 += 1) {
      for (let c2 = 0; c2 <= 4 - c1; c2 += 1) {
        for (let c3 = 0; c3 <= 4 - c1 - c2; c3 += 1) {
          for (let c4 = 0; c4 <= 4 - c1 - c2 - c3; c4 += 1) {
            for (let c5 = 0; c5 <= 4 - c1 - c2 - c3 - c4; c5 += 1) {
              const counts: Partial<Record<GpuTierId, number>> = {
                t1: c1,
                t2: c2,
                t3: c3,
                t4: c4,
                t5: c5,
              };
              let kw = 0;
              let compute = 0;
              let cost = 0;
              let ok = true;
              for (const id of tiers) {
                const n = counts[id] ?? 0;
                if (n > 0 && !allowed(id)) {
                  ok = false;
                  break;
                }
                const tier = getGpuTier(id);
                kw += tier.kw * n;
                compute += tier.compute * n;
                cost += Math.max(0, n - (ownedCounts[id] ?? 0)) * tier.price;
              }
              if (!ok || kw > maxKw + 1e-9) continue;
              // Only pay for what the bank can cover while keeping a reserve.
              if (cost > s.cash - 8_000 && compute > currentCompute) continue;
              if (!best || compute > best.compute + 1e-9 || (Math.abs(compute - best.compute) < 1e-9 && kw < best.kw)) {
                best = { counts, compute, cost, kw };
              }
            }
          }
        }
      }
    }
    if (best && best.compute > currentCompute + 1e-9) {
      // Pull the current cards, then buy and install the new set.
      for (const gpu of [...s.rack.gpus]) {
        const next = uninstallGpu(s, gpu.id);
        if (next !== s) s = next;
      }
      for (const id of tiers) {
        const n = best.counts[id] ?? 0;
        for (let i = 0; i < n; i += 1) {
          if (s.rack.inventory.includes(id)) {
            const installed = installGpu(s, s.rack.inventory.lastIndexOf(id));
            if (installed !== s) {
              s = installed;
              continue;
            }
          }
          const bought = buyGpu(s, id);
          if (bought === s) break;
          const index = bought.rack.inventory.lastIndexOf(id);
          if (index < 0) {
            s = bought;
            continue;
          }
          const installed = installGpu(bought, index);
          s = installed === bought ? bought : installed;
        }
      }
    }
  }

  // --- Staff: sales team, safety, and researchers once the bank allows it. ---
  const countRole = (role: string) => s.staff.filter((m) => m.role === role).length;
  const wanted: {
    role: "sales" | "safety" | "researcher" | "mlEngineer" | "dataEngineer";
    max: number;
    reserve: number;
  }[] = [
    { role: "sales", max: 3, reserve: 8_000 },
    { role: "safety", max: 2, reserve: 15_000 },
    { role: "dataEngineer", max: 2, reserve: 40_000 },
    { role: "researcher", max: 3, reserve: 50_000 },
    { role: "mlEngineer", max: 1, reserve: 50_000 },
  ];
  for (const { role, max, reserve } of wanted) {
    if (countRole(role) >= max) continue;
    if (s.cash < reserve) continue;
    const candidate = s.candidates.find(
      (c) => c.role === role && !c.traits.includes("benchmarkHacker"),
    );
    if (candidate) s = hireCandidate(s, candidate.id);
  }

  // --- Pricing, plans, hype. ---
  const flagship = getMetrics(s).liveModel;
  if (s.plansUnlocked && s.plans.proFlagship !== true && (flagship?.score ?? 0) >= 40) {
    s = setProFlagship(s, true);
  }
  if (flagship && flagship.score >= 40 && s.hype >= 30) {
    s = setApiPrice(s, "input", 10);
    s = setApiPrice(s, "output", 30);
  }
  if (countRole("sales") >= 1) s = setBusinessPrice(s, 200);
  if (s.hype < 65 && s.cash > 1_200 && s.day >= bot.lastTeaserDay + 3) {
    const next = runTeaser(s);
    if (next !== s) {
      s = next;
      bot.lastTeaserDay = s.day;
    }
  }

  // Keep inference headroom: training share = 50% (or less if live demand is high).
  if (s.activeRun && s.autopilotDays === 0) {
    const m = getMetrics(s);
    const safe =
      m.effectiveCompute > 0
        ? Math.floor((1 - (m.demand * 1.4) / m.effectiveCompute) * 100)
        : 50;
    // Let inference take up to 90% when Free demand is near capacity.
    const share = Math.max(10, Math.min(50, safe));
    if (s.trainingShare !== share) s = setTrainingShare(s, share);
  }

  // --- Open weights waves: ship for +10 trust and +10 hype. ---
  for (const wave of [...s.openWeightsWaves]) {
    if (wave.daysLeft > 0) s = shipOpenWeights(s, wave.id);
  }

  // --- Nuclear PPA once affordable at Frontier. ---
  if (isPpaAvailable(s) && s.cash > PPA.cost + 400_000) s = startPpa(s);

  // --- Training pipeline: nano → small → medium, then medium upgrades. ---
  if (!s.activeRun) {
    if (s.autopilotDays === 0) {
      const releasedTiers = new Set(
        s.models
          .filter((m) => m.status === "live" || m.status === "retired")
          .map((m) => m.tierId),
      );
      let tier: ModelId | null = null;
      for (const candidate of TIER_ORDER) {
        if (!isModelUnlocked(s, candidate)) continue;
        if (!releasedTiers.has(candidate)) {
          tier = candidate;
          break;
        }
      }
      if (!tier) {
        // No new tier yet: keep training the best unlocked tier for RP.
        const unlocked = [...TIER_ORDER].reverse().filter((id) => isModelUnlocked(s, id));
        tier = unlocked[0] ?? "nano";
      }
      const dataset = isDatasetOwned(s, "licensed")
        ? "licensed"
        : isDatasetOwned(s, "curated")
          ? "curated"
          : isDatasetOwned(s, "web")
            ? "web"
            : null;
      if (dataset) {
        const next = startTraining(s, tier, dataset);
        if (next !== s) {
          s = next;
          const share = 50;
          s = setTrainingShare(s, share);
        }
      }
    }
  }

  return s;
}

function playGarageToIpo(seed: number): RunLog {
  let s = makeGame(seed);
  const milestones: RunLog["milestones"] = [];
  s = installGpu(s);
  s = acquireDataset(s, "web");
  s = setTrainingShare(s, 50);
  const bot = { lastTeaserDay: -10 };
  let day = 0;
  for (; day < 4000; day += 1) {
    s = handleModals(s, milestones);
    if (s.gameOver) break;
    if (s.stage === "ipo") break;
    const ready = getIpoReadiness(s);
    if (ready.ready) {
      s = goPublic(s);
      if (s.stage === "ipo") {
        milestones.push({ label: "IPO", day: s.day });
        break;
      }
    }
    s = manage(s, milestones, bot);
    const before = s.day;
    s = tick(s);
    if (s.day === before && getBlockingModal(s) === null) {
      // Frozen by an internal modal; loop again to handle it.
    }
  }
  return { state: s, milestones, days: s.day };
}

describe("M4 Garage → IPO playthrough", () => {
  it("reaches IPO with an ending from a fresh 2026 game and reports pacing", () => {
    const run = playGarageToIpo(2026);
    const s = run.state;
    const report = run.milestones.map((m) => `${m.label}: day ${m.day}`).join(" | ");
    const secondsAt1x = run.days * BALANCE.daySecondsAt1x;
    console.log(
      `[M4 playthrough] days=${run.days} (~${(secondsAt1x / 60).toFixed(1)} min at 1×, ` +
        `~${(secondsAt1x / 60 / 2.5).toFixed(1)} min at an average 2.5× mixed speed) ` +
        `stage=${s.stage} ending=${s.ending} trust=${Math.round(s.trust)} ` +
        `users=${Math.round(s.users)} revenue=${Math.round(getMetrics(s).dailyRevenue)} ` +
        `valuation=${getIpoReadiness(s).valuation} gpus=${s.rack.gpus.length} ` +
        `cash=${Math.round(s.cash)} shipped=${s.stats.openWeightsShipped} incidents=${s.stats.incidents} ` +
        `worldEvents=${s.stats.worldEvents} contracts=${s.enterpriseContracts.length} staff=${s.staff.length} | ${report}`,
    );

    expect(s.gameOver).toBe(false);
    expect(s.stage).toBe("ipo");
    expect(s.ending).not.toBeNull();
    expect(s.endingSeen).toBe(false);
    expect(getBlockingModal(s)).toBe("ending");
    expect(s.ending).not.toBe("safe"); // acquisition soft-lose never applies at IPO
    expect(run.milestones.some((m) => m.label === "IPO")).toBe(true);
    expect(run.days).toBeGreaterThan(60);
    // A full run fits in a mixed-speed session.
    expect(secondsAt1x / 60).toBeLessThan(180);
  });
});

