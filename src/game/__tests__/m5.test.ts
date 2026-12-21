import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { FUNDING } from "../../data/m4";
import { INBOX } from "../../data/m5";
import { getModelTier } from "../../data/models";
import { RESEARCH } from "../../data/research";
import {
  buyDataCenter,
  buyGpu,
  canBuyGpuTier,
  canUnlockResearch,
  createNewGameState,
  evaluateFunding,
  expireOfferDraft,
  findOpenInboxThread,
  getApiCustomerMult,
  getCoolingKFor,
  getDcCompute,
  getDistillWorkFraction,
  getEnterpriseValueMult,
  getInboxThreadDeadlineDays,
  getInboxThreads,
  getInferenceWeightFactor,
  getMetrics,
  getNetworkEfficiency,
  getParamsMultiplier,
  getPowerKwFactor,
  getPueFactor,
  getReasoningBonus,
  getResearchNodeState,
  getResearchRpPerDay,
  getSyntheticQualityBonus,
  getTechScoreBonus,
  getTrainingSpeedResearchMult,
  getUnreadActionableCount,
  getUnreadInboxCount,
  installGpu,
  isModelTierUnlocked,
  markThreadRead,
  migrateGameState,
  processInboxCheck,
  processMonthlyInbox,
  processOpportunityCheck,
  pushInboxThread,
  redTeamEval,
  resolveDecision,
  resolveInboxThread,
  respondOpportunity,
  setDcMode,
  startTraining,
  tick,
  unlockResearchNode,
  type GameState,
  type GpuTierId,
  type RackState,
} from "../index";
import { addModel, fork, makeModelRecord } from "./testUtils";

function fresh(): GameState {
  return createNewGameState({
    name: "Research Labs",
    logo: { shape: "square", icon: "cpu", color: "#FF6B35" },
    cityId: "jakarta",
    seed: 11,
  });
}

function liveModel(state: GameState): GameState {
  const s = addModel(state, makeModelRecord(state, "nano", "live", { score: 25 }));
  s.freeServingModelId = s.models[0].id;
  return s;
}

function withRack(state: GameState, gpus: number): GameState {
  const s = fork(state);
  s.rack.gpus = Array.from({ length: gpus }, (_, slot) => ({
    id: `gpu-rack-${slot}`,
    tier: "t1" as GpuTierId,
    enabled: true,
    slot,
  }));
  return s;
}

describe("M5 research: RP and unlock rules", () => {
  it("starts with p0 owned and 0.8 parameter multiplier", () => {
    const s = fresh();
    expect(s.research.unlocked).toContain("p0");
    expect(getParamsMultiplier(s)).toBeCloseTo(0.8, 12);
    expect(isModelTierUnlocked(s, "nano")).toBe(true);
    expect(isModelTierUnlocked(s, "small")).toBe(false);
    expect(isModelTierUnlocked(s, "frontier")).toBe(false);
  });

  it("parameter multiplier climbs with each spine node and is capped", () => {
    const s = fresh();
    s.research.unlocked.push("p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8");
    // 1T params = 1e7 × base → 0.8 + 0.2 × log10(1e7) / 6
    expect(getParamsMultiplier(s)).toBeCloseTo(1.0333, 3);
    expect(getParamsMultiplier(s)).toBeGreaterThan(
      RESEARCH.paramsMultiplierMin,
    );
    expect(getParamsMultiplier(s)).toBeLessThanOrEqual(
      RESEARCH.paramsMultiplierMax,
    );
  });

  it("blocks nodes without prerequisites or RP, and spends RP once", () => {
    const s = fresh();
    s.research.rp = 9;
    expect(getResearchNodeState(s, "p1")).toBe("unaffordable");
    expect(canUnlockResearch(s, "p1")).toBe(false);
    s.research.rp = 10;
    expect(getResearchNodeState(s, "p1")).toBe("available");
    expect(getResearchNodeState(s, "p2")).toBe("locked");
    const out = unlockResearchNode(s, "p1");
    expect(out.research.rp).toBe(0);
    expect(out.research.unlocked).toContain("p1");
    expect(unlockResearchNode(out, "p1")).toBe(out);
  });

  it("unlocking p3 unlocks the Small tier", () => {
    let s = fresh();
    s.research.rp = 1_000;
    for (const id of ["p1", "p2", "p3"]) s = unlockResearchNode(s, id);
    expect(isModelTierUnlocked(s, "small")).toBe(true);
    expect(isModelTierUnlocked(s, "medium")).toBe(false);
  });

  it("Custom Silicon needs an active nuclear PPA, and T5 needs Custom Silicon", () => {
    let s = fresh();
    s.research.rp = 600;
    expect(getResearchNodeState(s, "customSilicon")).toBe("locked");
    expect(canBuyGpuTier(s, "t5")).toBe(false);
    s.ppaStatus = "active";
    expect(getResearchNodeState(s, "customSilicon")).toBe("available");
    expect(canBuyGpuTier(s, "t5")).toBe(false);
    s = unlockResearchNode(s, "customSilicon");
    expect(canBuyGpuTier(s, "t5")).toBe(true);
  });

  it("p8 needs both the long spine and Frontier Architecture", () => {
    const s = fresh();
    s.research.rp = 100_000;
    s.research.unlocked.push("p1", "p2", "p3", "p4", "p5", "p6", "p7");
    expect(getResearchNodeState(s, "p8")).toBe("locked");
    s.research.unlocked.push("frontierArchitecture");
    expect(getResearchNodeState(s, "p8")).toBe("available");
  });

  it("grants RP per training work, red-team eval, researchers, and university", () => {
    let s = fresh();
    s.cash = 1_000_000;
    s = addModel(s, makeModelRecord(s, "nano", "trained", { score: 20 }));
    const before = s.research.rp;
    const evalDone = redTeamEval(s, s.models[0].id);
    expect(evalDone.research.rp - before).toBe(RESEARCH.rpRedTeam);

    // University deal: 0.5 RP/day while days remain.
    expect(getResearchRpPerDay(s)).toBe(0);
    s.research.universityDays = 2;
    expect(getResearchRpPerDay(s)).toBe(RESEARCH.rpUniversityPerDay);
    const rpBefore = s.research.rp;
    s = tick(s);
    expect(s.research.rp - rpBefore).toBeCloseTo(RESEARCH.rpUniversityPerDay, 9);
    expect(s.research.universityDays).toBe(1);
  });

  it("training completion pays tier.work / 5 RP", () => {
    let s = withRack(liveModel(fresh()), 4);
    s.cash = 1_000_000;
    s.ownedDatasets.push("web");
    s = startTraining(s, "nano", "web");
    expect(s.activeRun).not.toBeNull();
    const before = s.research.rp;
    for (let i = 0; i < 2_000 && s.stats.totalTrained === 0; i += 1) {
      s = tick(s);
      const pending = s.activeRun?.pendingDecision;
      if (pending) {
        s = resolveDecision(s, pending.kind === "lossSpike" ? "rollback" : "clean");
      }
    }
    expect(s.stats.totalTrained).toBe(1);
    expect(s.research.rp - before).toBeCloseTo(
      getModelTier("nano").work / RESEARCH.rpPerWork,
      9,
    );
  });
});

describe("M5 research: tech effects", () => {
  it("model tech nodes change their formulas only when unlocked", () => {
    const s = fresh();
    expect(getTechScoreBonus(s)).toBe(0);
    expect(getTrainingSpeedResearchMult(s)).toBe(1);
    expect(getApiCustomerMult(s)).toBe(1);
    expect(getEnterpriseValueMult(s)).toBe(1);
    expect(getInferenceWeightFactor(s)).toBe(1);
    expect(getReasoningBonus(s)).toBe(0);
    expect(getSyntheticQualityBonus(s, "synthetic")).toBe(0);
    expect(getDistillWorkFraction(s)).toBe(BALANCE.distillation.workFraction);

    s.research.unlocked.push(
      "tokenization",
      "fastAttention",
      "context32k",
      "context128k",
      "fp8",
      "rlvr",
      "syntheticFilter",
      "distillationEfficiency",
    );
    expect(getTechScoreBonus(s)).toBe(RESEARCH.tokenizationScore);
    expect(getTrainingSpeedResearchMult(s)).toBeCloseTo(
      1 + RESEARCH.fastAttentionSpeed,
      12,
    );
    expect(getApiCustomerMult(s)).toBeCloseTo(1 + RESEARCH.context32kApiCustomers, 12);
    expect(getEnterpriseValueMult(s)).toBeCloseTo(
      1 + RESEARCH.context128kEnterpriseValue,
      12,
    );
    expect(getInferenceWeightFactor(s)).toBe(RESEARCH.fp8WeightFactor);
    expect(getReasoningBonus(s)).toBe(RESEARCH.rlvrReasoningBonus);
    expect(getSyntheticQualityBonus(s, "synthetic")).toBe(
      RESEARCH.syntheticQualityBonus,
    );
    expect(getSyntheticQualityBonus(s, "web")).toBe(0);
    expect(getDistillWorkFraction(s)).toBe(RESEARCH.distillWorkFraction);
  });

  it("infrastructure tech nodes change cooling, power, PUE, and network", () => {
    const base = fresh();
    const atThreshold: RackState = withRack(base, RESEARCH.interconnectGpuThreshold).rack;
    const aboveThreshold: RackState = withRack(base, RESEARCH.interconnectGpuThreshold + 1).rack;
    expect(getCoolingKFor(base, "crac")).toBe(BALANCE.cooling.cracK);
    expect(getPowerKwFactor(base)).toBe(1);
    expect(getPueFactor(base)).toBe(1);
    expect(getNetworkEfficiency(base, atThreshold)).toBe(1);
    expect(getNetworkEfficiency(base, aboveThreshold)).toBe(
      RESEARCH.interconnectPenalty,
    );

    const s = fork(base);
    s.research.unlocked.push(
      "liquidCooling",
      "immersion",
      "powerCapping",
      "interconnect",
    );
    expect(getCoolingKFor(s, "crac")).toBe(RESEARCH.immersionCoolingK);
    expect(getCoolingKFor(s, "fan")).toBe(BALANCE.cooling.fanK);
    expect(getPowerKwFactor(s)).toBe(RESEARCH.powerCappingFactor);
    expect(getPueFactor(s)).toBe(RESEARCH.immersionPue);
    expect(
      getNetworkEfficiency(s, withRack(s, RESEARCH.interconnectGpuThreshold + 1).rack),
    ).toBe(1);

    // Liquid cooling alone sets k = 12; Immersion overrides it to 8.
    const liquid = fork(base);
    liquid.research.unlocked.push("liquidCooling");
    expect(getCoolingKFor(liquid, "crac")).toBe(RESEARCH.liquidCoolingK);
  });
});

describe("M5 data center racks and modes", () => {
  it("buys a DC with its own rack inventory, slots, and power cap", () => {
    let s = fresh();
    s.cash = 100_000;
    const hqInventory = [...s.rack.inventory];
    const hqGpus = s.rack.gpus.length;
    s = buyDataCenter(s, "europe");
    const region = s.regions.find((item) => item.id === "europe")!;
    expect(region.dataCenter).toBeTruthy();
    expect(region.dataCenter!.rack.gpus.length).toBeGreaterThan(0);
    expect(region.dataCenter!.rack.mode).toBe("auto");
    expect(s.rack.inventory).toEqual(hqInventory);
    expect(s.rack.gpus.length).toBe(hqGpus);

    s = buyGpu(s, "t2", "europe");
    expect(region.dataCenter?.rack.inventory).toEqual([]);
    const bought = s.regions.find((item) => item.id === "europe")!.dataCenter!;
    expect(bought.rack.inventory).toEqual(["t2"]);
    expect(s.rack.inventory).toEqual(hqInventory);

    s = installGpu(s, 0, "europe");
    const after = s.regions.find((item) => item.id === "europe")!.dataCenter!;
    expect(after.rack.inventory).toEqual([]);
    expect(after.rack.gpus.length).toBeGreaterThan(bought.rack.gpus.length);
    expect(after.rack.gpus.length).toBeLessThanOrEqual(6);
  });

  it("Auto shares DC compute; Training and Inference move it to one pool", () => {
    let s = withRack(liveModel(fresh()), 4);
    s.cash = 100_000;
    s.ownedDatasets.push("web");
    s = buyDataCenter(s, "europe");
    s = startTraining(s, "nano", "web");
    expect(s.activeRun).not.toBeNull();
    const dc = getDcCompute(s, "europe");
    expect(dc).toBeGreaterThan(0);
    const share = s.trainingShare / 100;

    const auto = getMetrics(s);
    // Training mode gives the DC's full compute to training, taking its Auto
    // inference slice away; Inference mode does the opposite.
    const training = getMetrics(setDcMode(s, "europe", "training"));
    expect(training.trainingCompute - auto.trainingCompute).toBeCloseTo(
      dc * (1 - share),
      6,
    );
    expect(training.inferenceCompute - auto.inferenceCompute).toBeCloseTo(
      -dc * (1 - share),
      6,
    );

    const inference = getMetrics(setDcMode(s, "europe", "inference"));
    expect(inference.trainingCompute - auto.trainingCompute).toBeCloseTo(
      -dc * share,
      6,
    );
    expect(inference.inferenceCompute - auto.inferenceCompute).toBeCloseTo(
      dc * share,
      6,
    );
  });

  it("only accepts valid DC ids and modes", () => {
    const s = fresh();
    expect(setDcMode(s, "europe", "training")).toBe(s);
    expect(setDcMode(s, "hq", "auto")).toBe(s);
    const training = setDcMode(s, "hq", "training");
    expect(training.rack.mode).toBe("training");
    expect(setDcMode(training, "hq", "training")).toBe(training);
  });
});

describe("M5 inbox: queue, deadlines, digest, and opportunities", () => {
  function pushActionable(state: GameState, refId: string, deadlineDay?: number) {
    return pushInboxThread(state, {
      kind: "worldEvent",
      refId,
      address: "press@test.ai",
      fromKey: "inbox.sender.press",
      subjectKey: "inbox.subject",
      signatureKey: "inbox.signature",
      bodyKey: "inbox.body",
      deadlineDay,
    });
  }

  it("hides the 4th open actionable in a queue and promotes it later", () => {
    const s = fresh();
    pushActionable(s, "w1");
    pushActionable(s, "w2");
    pushActionable(s, "w3");
    const fourth = pushActionable(s, "w4");
    const visibleEvents = () =>
      getInboxThreads(s).filter(
        (thread) => thread.kind === "worldEvent" && thread.status === "open",
      );
    expect(fourth.queued).toBe(true);
    expect(visibleEvents()).toHaveLength(INBOX.maxUnreadActionable);
    expect(getUnreadActionableCount(s)).toBe(INBOX.maxUnreadActionable);

    resolveInboxThread(s, "worldEvent", "w1");
    expect(fourth.queued).toBe(false);
    expect(visibleEvents()).toHaveLength(INBOX.maxUnreadActionable);
    expect(findOpenInboxThread(s, "worldEvent", "w1")).toBeUndefined();
  });

  it("marks threads read and counts deadlines from today", () => {
    const s = fresh();
    s.day = 5;
    const thread = pushActionable(s, "w1", 15);
    expect(getUnreadInboxCount(s)).toBe(1);
    expect(getInboxThreadDeadlineDays(s, thread)).toBe(10);
    s.day = 8;
    expect(getInboxThreadDeadlineDays(s, thread)).toBe(7);

    const read = markThreadRead(s, thread.id);
    expect(read).not.toBe(s);
    expect(getUnreadInboxCount(read)).toBe(0);
    expect(markThreadRead(read, thread.id)).toBe(read);
  });

  it("expires overdue actionables on the daily inbox check", () => {
    const s = fresh();
    s.day = 3;
    pushActionable(s, "w1", 13);
    s.world.pendingEvent = {
      id: "w1",
      type: "heatWave",
      startedDay: 3,
      durationDays: 5,
      stage: "startup",
      expiresAt: 13,
    } as GameState["world"]["pendingEvent"];
    s.day = 13;
    processInboxCheck(s);
    expect(s.world.pendingEvent).toBeNull();
    expect(findOpenInboxThread(s, "worldEvent", "w1")).toBeUndefined();
  });

  it("sends a monthly digest, which the player can open and read", () => {
    const s = fresh();
    s.day = INBOX.digestEveryDays;
    processMonthlyInbox(s);
    const digest = s.inbox.find((thread) => thread.kind === "digest");
    expect(digest).toBeTruthy();
    expect(digest?.messages).toHaveLength(1);
    expect(digest?.address).toBe(`digest@${s.company.domain}`);
    expect(getUnreadInboxCount(s)).toBe(1);
    const read = markThreadRead(s, digest!.id);
    expect(getUnreadInboxCount(read)).toBe(0);

    // No digest on a non-monthly day.
    const other = fresh();
    other.day = INBOX.digestEveryDays + 1;
    processMonthlyInbox(other);
    expect(other.inbox).toHaveLength(0);
  });

  it("offers one opportunity at a time after 1,000 users and respects the gap", () => {
    const s = fresh();
    s.day = 40;
    s.users = INBOX.opportunityMinUsers;
    s.opportunity.lastDay = 40 - INBOX.opportunityGapDays;
    processOpportunityCheck(s);
    expect(s.opportunity.active).not.toBeNull();
    expect(s.opportunity.lastDay).toBe(40);
    const thread = findOpenInboxThread(s, "opportunity", s.opportunity.active!);
    expect(thread).toBeTruthy();
    expect(thread?.deadlineDay).toBe(40 + INBOX.actionableDeadlineDays);

    // Active offer blocks a second one.
    const again = fork(s);
    again.day = 100;
    again.opportunity.lastDay = 0;
    processOpportunityCheck(again);
    expect(again.opportunity.lastDay).toBe(0);
    expect(again.inbox.filter((item) => item.kind === "opportunity")).toHaveLength(1);

    // Too few users: nothing sent.
    const small = fresh();
    small.day = 40;
    small.users = INBOX.opportunityMinUsers - 1;
    small.opportunity.lastDay = 0;
    processOpportunityCheck(small);
    expect(small.opportunity.active).toBeNull();
  });

  it("accepting a university deal pays $5,000 and adds 60 days of +0.5 RP/day", () => {
    const s = fresh();
    s.cash = 20_000;
    s.opportunity.active = "university";
    pushInboxThread(s, {
      kind: "opportunity",
      refId: "university",
      address: "deals@test.ai",
      fromKey: "inbox.opportunity.university.from",
      subjectKey: "inbox.opportunity.university.subject",
      signatureKey: "inbox.signature.opportunity",
      bodyKey: "inbox.opportunity.university.body",
      deadlineDay: s.day + INBOX.actionableDeadlineDays,
    });
    const out = respondOpportunity(s, true);
    expect(out.cash).toBe(15_000);
    expect(out.research.universityDays).toBe(RESEARCH.rpUniversityDays);
    expect(out.opportunity.active).toBeNull();
    expect(findOpenInboxThread(out, "opportunity", "university")).toBeUndefined();
    expect(getResearchRpPerDay(out)).toBe(RESEARCH.rpUniversityPerDay);
    expect(out.notices.at(-1)?.key).toBe("opportunity.accepted");
  });

  it("declining resolves the thread, and an expired offer clears on time", () => {
    const s = fresh();
    s.opportunity.active = "interview";
    pushInboxThread(s, {
      kind: "opportunity",
      refId: "interview",
      address: "deals@test.ai",
      fromKey: "inbox.opportunity.interview.from",
      subjectKey: "inbox.opportunity.interview.subject",
      signatureKey: "inbox.signature.opportunity",
      bodyKey: "inbox.opportunity.interview.body",
      deadlineDay: s.day + INBOX.actionableDeadlineDays,
    });
    const declined = respondOpportunity(s, false);
    expect(declined.opportunity.active).toBeNull();
    expect(declined.notices.at(-1)?.key).toBe("opportunity.declined");
    expect(respondOpportunity(declined, true)).toBe(declined);

    const exp = fresh();
    exp.day = 20;
    exp.opportunity.active = "conference";
    pushInboxThread(exp, {
      kind: "opportunity",
      refId: "conference",
      address: "deals@test.ai",
      fromKey: "inbox.opportunity.conference.from",
      subjectKey: "inbox.opportunity.conference.subject",
      signatureKey: "inbox.signature.opportunity",
      bodyKey: "inbox.opportunity.conference.body",
      deadlineDay: 30,
    });
    exp.day = 30;
    processInboxCheck(exp);
    expect(exp.opportunity.active).toBeNull();
    expect(findOpenInboxThread(exp, "opportunity", "conference")).toBeUndefined();
    expect(exp.notices.at(-1)?.key).toBe("opportunity.expired");
  });
});

describe("M5 funding offer cooldown", () => {
  it("waits 10 days after an offer expires before emailing the same round again", () => {
    const s = fresh();
    s.day = 20;
    evaluateFunding(s);
    const first = s.fundingOffers[0];
    expect(first?.roundId).toBe("preseed");
    expect(first?.status).toBe("pending");
    // A pending offer blocks a second one.
    evaluateFunding(s);
    expect(s.fundingOffers).toHaveLength(1);

    s.day = first.expiresAt!;
    expect(expireOfferDraft(s, first.id)).toBe(true);
    expect(first.expiredDay).toBe(s.day);

    // Next day: cool-down blocks a new email.
    s.day += 1;
    evaluateFunding(s);
    expect(s.fundingOffers).toHaveLength(1);

    // Day 10 after expiry: the round is offered again.
    s.day = first.expiredDay! + FUNDING.offerCooldownDays;
    evaluateFunding(s);
    expect(s.fundingOffers).toHaveLength(2);
    expect(s.fundingOffers[1].status).toBe("pending");
    expect(s.fundingOffers[1].id).not.toBe(first.id);
  });
});

describe("M5 migration: v4 saves to v5", () => {
  it("adds domain, research with retro RP and unlock chain, inbox, modes, events", () => {
    const current = fresh();
    current.day = 50;
    current.models = [
      makeModelRecord(current, "small", "live", { score: 42 }),
      makeModelRecord(current, "nano", "retired", { score: 24 }),
    ];
    current.stats.totalTrained = 2;

    const raw = fork(current) as unknown as Record<string, unknown>;
    raw.version = 4;
    delete raw.research;
    delete raw.inbox;
    delete raw.nextInboxId;
    delete raw.opportunity;
    delete (raw.company as Record<string, unknown>).domain;
    delete (raw.rack as Record<string, unknown>).mode;
    for (const region of raw.regions as Record<string, unknown>[]) {
      const dc = region.dataCenter as Record<string, unknown> | undefined;
      if (dc && dc.rack) delete (dc.rack as Record<string, unknown>).mode;
    }
    raw.events = (raw.events as Record<string, unknown>[]).filter(
      (event) => event.type !== "inbox_check" && event.type !== "opportunity_check",
    );

    const migrated = migrateGameState(raw);
    expect(migrated).not.toBeNull();
    const s = migrated!;
    expect(s.version).toBe(5);
    expect(s.company.domain).toBeTruthy();
    expect(s.rack.mode).toBe("auto");
    expect(s.inbox).toEqual([]);
    expect(s.opportunity).toEqual({
      active: null,
      lastDay: s.day - INBOX.opportunityGapDays,
    });

    // Small is released, so p0–p3 are unlocked; p4 is not.
    expect(s.research.unlocked).toEqual(["p0", "p1", "p2", "p3"]);
    const expectedRp = Math.floor(
      (getModelTier("small").work + getModelTier("nano").work) /
        RESEARCH.rpPerWork,
    );
    expect(s.research.rp).toBe(expectedRp);
    expect(s.research.totalRpEarned).toBe(expectedRp);
    expect(s.research.universityDays).toBe(0);

    expect(s.events.some((event) => event.type === "inbox_check")).toBe(true);
    expect(s.events.some((event) => event.type === "opportunity_check")).toBe(
      true,
    );
    // Migrated save ticks cleanly.
    expect(() => tick(s)).not.toThrow();
  });
});
