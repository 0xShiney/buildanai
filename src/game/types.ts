import type { ContinentId } from "../data/continents";
import type { ResearchNodeId } from "../data/research";
import type { OpportunityKind } from "../data/m5";

export type ShapeId = "square" | "circle" | "hexagon";

export type CoolingId = "fan" | "crac";

export type GpuTierId = "t1" | "t2" | "t3" | "t4" | "t5";

export type DatasetId = "web" | "curated" | "licensed" | "synthetic";

export type ModelId = "nano" | "small" | "medium" | "large" | "frontier";

/** Per data center compute mode. Auto follows the global allocation slider. */
export type DcMode = "auto" | "training" | "inference";

export type FundingRoundId = "preseed" | "seed" | "a" | "b";

export type KpiKind = "users" | "revenue" | "score";

export type StageId = "garage" | "startup" | "scaleUp" | "frontier" | "ipo";

export type EndingId = "smartest" | "profitable" | "trusted" | "safe";

export type PpaStatus = "none" | "building" | "active";

export type PanelId =
  | "hq"
  | "data"
  | "training"
  | "models"
  | "pricing"
  | "leaderboard"
  | "staff"
  | "funding"
  | "inbox"
  | "research";

export type PlanId = "free" | "plus" | "pro" | "api" | "business";

export type PaidPlanId = "plus" | "pro" | "api";

export type MapLayer = "hq" | "dc" | "users";

export type Speed = 1 | 2 | 4;

export type TutorialStepId =
  | "install"
  | "data"
  | "train"
  | "release"
  | "overload"
  | "overheat"
  | "breaker"
  | "runway"
  | "plus"
  | "pro"
  | "api"
  | "contention"
  | "momentum"
  | "distill"
  | "hire"
  | "incident"
  | "flywheel"
  | "cloud"
  | "region"
  | "rival"
  | "poach"
  | "business"
  | "enterprise"
  | "funding"
  | "kpiMiss"
  | "inboxMail"
  | "worldInbox"
  | "research"
  | "firstRp"
  | "dcMode";

export type CategoryId = "chat" | "code" | "reasoning";

export type TrainingDecisionKind = "lossSpike" | "dirtyData";

export type DecisionChoice = "rollback" | "continue" | "clean" | "ignore";

export type FundingOfferStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "expired";

/** "mini" is a distilled variant that can serve Free. */
export type ModelStatus = "trained" | "live" | "retired" | "mini";

export type NoticeTone = "info" | "good" | "warn" | "bad";

export type NoticeKey =
  | "loan.bridge"
  | "loan.gameOver"
  | "release.first"
  | "release.migrate"
  | "funding.accepted"
  | "funding.declined"
  | "funding.expired"
  | "training.completed"
  | "decision.rollback"
  | "decision.continueSafe"
  | "decision.continueHit"
  | "decision.clean"
  | "decision.ignore"
  | "power.breakerTripped"
  | "power.breakerReset"
  | "power.switchedOff"
  | "power.upgraded"
  | "cooling.cracInstalled"
  | "heat.shutdown"
  | "heat.recovered"
  | "goal.reached"
  | "hype.teaser"
  | "hype.demoDay"
  | "hype.announced"
  | "hype.onTime"
  | "hype.disappointment"
  | "hype.priceDrop"
  | "hype.topThree"
  | "distill.started"
  | "distill.completed"
  | "models.deprecated"
  | "models.deprecateChurn"
  | "models.servingChanged"
  | "leaderboard.unlocked"
  | "staff.hired"
  | "staff.fired"
  | "staff.poachMatched"
  | "staff.poached"
  | "incident.triggered"
  | "incident.postmortem"
  | "incident.denied"
  | "incident.leak"
  | "cloud.rented"
  | "cloud.canceled"
  | "regions.dcBuilt"
  | "rivals.release"
  | "rivals.passedYou"
  | "rivals.priceCut"
  | "rivals.priceMatched"
  | "rivals.priceHeld"
  | "rivals.poach"
  | "rivals.openDc"
  | "rivals.openWeights"
  | "rivals.weightsShipped"
  | "redteam.done"
  | "funding.pitched"
  | "funding.kpiHit"
  | "funding.kpiMiss"
  | "funding.ipo"
  | "enterprise.signed"
  | "enterprise.walked"
  | "enterprise.declined"
  | "enterprise.renewed"
  | "enterprise.ended"
  | "enterprise.voided"
  | "enterprise.churned"
  | "business.unlocked"
  | "world.chipShortage"
  | "world.exportControls"
  | "world.heatWave"
  | "world.dataLawsuit"
  | "world.gridOutage"
  | "world.chipOver"
  | "world.exportOver"
  | "world.heatWaveOver"
  | "world.lawsuitWon"
  | "world.lawsuitLost"
  | "world.lawsuitSettled"
  | "world.stockUp"
  | "world.throttled"
  | "board.coup"
  | "board.stepAside"
  | "board.stepAsideDone"
  | "board.promise"
  | "board.promiseHit"
  | "board.promiseMiss"
  | "board.fightWon"
  | "board.fightLost"
  | "board.disappointment"
  | "acquisition.offer"
  | "acquisition.accepted"
  | "acquisition.refused"
  | "ppa.started"
  | "ppa.complete"
  | "stage.up"
  | "funding.negotiated"
  | "funding.walkedAway"
  | "opportunity.accepted"
  | "opportunity.declined"
  | "opportunity.expired"
  | "research.unlocked";

export interface LogoConfig {
  shape: ShapeId;
  icon: string;
  color: string;
}

export interface GpuInstance {
  id: string;
  tier: GpuTierId;
  enabled: boolean;
  slot: number;
}

export interface RackState {
  gpus: GpuInstance[];
  inventory: GpuTierId[];
  powerCapacityKW: number;
  cooling: CoolingId;
  breakerOn: boolean;
  breakerTripped: boolean;
  rackShutdown: boolean;
  /** Auto follows the global slider; training/inference pin this rack. */
  mode: DcMode;
}

export interface PendingDecision {
  index: number;
  kind: TrainingDecisionKind;
}

export type TrainingRunKind = "train" | "distill";

export interface TrainingRun {
  id: string;
  kind: TrainingRunKind;
  modelId: ModelId;
  datasetId: DatasetId;
  workTotal: number;
  workDone: number;
  scoreModifier: number;
  decisionKinds: TrainingDecisionKind[];
  decisionThresholds: number[];
  decisionsTriggered: number;
  pendingDecision: PendingDecision | null;
  startedDay: number;
  completedDay?: number;
  /** Source model id for a distillation run. */
  distillFrom?: string;
  /** Flat data-quality bonus locked in at run start (data engineers). */
  dataQualityBonus?: number;
  /** Flywheel quality bonus locked in at run start. */
  flywheelBonus?: number;
}

export interface ModelRecord {
  id: string;
  tierId: ModelId;
  datasetId: DatasetId;
  score: number;
  categoryScores: Record<CategoryId, number>;
  inferenceWeight: number;
  userCap: number;
  status: ModelStatus;
  revealed: boolean;
  createdDay: number;
  /** Set on a distilled mini variant. */
  distilledFrom?: string;
  deprecated?: boolean;
  deprecatedDay?: number;
  /** Hidden gap between marketed score and true capability. */
  gap?: number;
  trueCapability?: number;
  safetyShare?: number;
  redTeamDone?: boolean;
  trueCapabilityRevealed?: boolean;
  /** Pre-safety, pre-red-team gap debt: quality + hacker − safety staff. */
  gapBase?: number;
  /** Whether this model ever served Free (for retirement churn). */
  servedFree?: boolean;
}

export interface FundingKpi {
  kind: KpiKind;
  target: number;
  /** Days allowed after the player accepts the offer. */
  deadlineDays: number;
  /** Set when the offer is accepted. */
  deadlineDay?: number;
  /** Player value when the offer was created. */
  startValue: number;
}

export interface FundingOffer {
  id: string;
  roundId: FundingRoundId;
  amount: number;
  /** Fraction of the company sold, 0–1. */
  equity: number;
  kpi: FundingKpi;
  status: FundingOfferStatus;
  createdDay: number;
  expiresAt?: number;
  /** Day the offer expired or the investor walked; gates the next offer. */
  expiredDay?: number;
  /** True when the player pitched early at worse terms. */
  pitched?: boolean;
  /** True after the one negotiation round was used. */
  negotiated?: boolean;
  /** True once the KPI reminder email was sent for this offer. */
  kpiReminderSent?: boolean;
  kpiResult?: "hit" | "miss";
  resolvedDay?: number;
}

export interface Announcement {
  modelId: ModelId;
  datasetId: DatasetId;
  promisedDay: number;
  startDay: number;
}

export interface DisappointmentState {
  daysLeft: number;
  churn: number;
}

export interface PlansState {
  freeLimit: number;
  plusPrice: number;
  plusLimit: number;
  proPrice: number;
  proLimit: number;
  proFlagship: boolean;
  apiInputPrice: number;
  apiOutputPrice: number;
  plusUsers: number;
  proUsers: number;
  apiCustomers: number;
  apiOverloadStreak: number;
  priceDropReadyDay: number;
  /** Business: price per seat per month, and current seats. */
  businessPrice: number;
  businessSeats: number;
}

export interface CompetitorScore {
  id: string;
  score: number;
}

/* -------------------------------------------------------------------------- */
/* Milestone 3                                                                */
/* -------------------------------------------------------------------------- */

export type StaffRoleId =
  | "researcher"
  | "mlEngineer"
  | "dataEngineer"
  | "infra"
  | "sales"
  | "marketing"
  | "safety";

export type StaffTraitId =
  | "poachable"
  | "benchmarkHacker"
  | "openSourceVeteran"
  | "coaster"
  | "nineNineSix";

export interface StaffCandidate {
  id: string;
  role: StaffRoleId;
  /** Quality multiplier around 0.7–1.35, scaled by city talent. */
  quality: number;
  traits: StaffTraitId[];
  /** Daily salary in USD. */
  salary: number;
}

export interface StaffMember extends StaffCandidate {
  hiredDay: number;
  /** 1.0 normally; 0.95 permanently after matching a poach offer. */
  effectMultiplier: number;
}

export type IncidentType =
  | "jailbreak"
  | "hallucination"
  | "lawsuit"
  | "outage";

export interface PendingIncident {
  id: string;
  type: IncidentType;
  modelId: string;
  trustLoss: number;
  userLossPct: number;
  fine: number;
  hours?: number;
}

export interface PendingPoach {
  id: string;
  labId: string;
  staffId: string;
  offeredSalary: number;
  expiresAt?: number;
}

export interface PriceWar {
  id: string;
  labId: string;
  segment: PaidPlanId;
  daysLeft: number;
  cutPct: number;
  matched: boolean;
}

export interface OpenWeightsWave {
  id: string;
  labId: string;
  daysLeft: number;
  growthPenalty: number;
}

export interface RivalDataCenter {
  labId: string;
  regionId: ContinentId;
  day: number;
}

export type RivalActionType =
  | "release"
  | "priceCut"
  | "openDc"
  | "poach"
  | "openWeights";

export type WorldEventTypeId =
  | "chipShortage"
  | "exportControls"
  | "heatWave"
  | "dataLawsuit"
  | "gridOutage";

export type NewsType =
  | RivalActionType
  | WorldEventTypeId
  | "stage"
  | "ipo"
  | "ppa"
  | "coup";

export interface NewsItem {
  id: string;
  day: number;
  /** Rival lab id. Absent on world, stage, IPO, PPA, and coup news. */
  labId?: string;
  type: NewsType;
  params?: Record<string, string | number>;
  refId?: string;
  regionId?: ContinentId;
}

/* -------------------------------------------------------------------------- */
/* Milestone 4                                                                */
/* -------------------------------------------------------------------------- */

export interface EnterpriseContract {
  id: string;
  client: string;
  /** Revenue per day. contract value / 90 at signing; reduced on renewal. */
  dailyRate: number;
  daysLeft: number;
  durationDays: number;
  renewed: boolean;
  /** Private deployment reserves dedicated compute. */
  privateDeploy: boolean;
}

export interface PendingProspect {
  id: string;
  client: string;
  value: number;
  privateValue: number;
  counterValue: number;
  privateCounterValue: number;
  day: number;
  expiresAt?: number;
}

export interface HeatWave {
  id: string;
  regions: ContinentId[];
  daysLeft: number;
  bonusC: number;
}

export interface Outage {
  id: string;
  /** "hq" or a region id. */
  dcId: string;
  daysLeft: number;
}

export interface PendingWorldEvent {
  id: string;
  type: WorldEventTypeId;
  days?: number;
  priceMult?: number;
  regions?: ContinentId[];
  bonusC?: number;
  fine?: number;
  modelId?: string;
  /** For a grid outage: "hq" or a region id. */
  dcId?: string;
  /** Inbox deadline. Ignored events clear on this day. */
  expiresAt?: number;
}

export interface WorldState {
  chipShortageDays: number;
  exportControlsDays: number;
  exportRegions: ContinentId[];
  heatWaves: HeatWave[];
  outages: Outage[];
  /** Free growth stops while this is above zero (grid outage sacrifice). */
  freeGrowthHaltDays: number;
  pendingEvent: PendingWorldEvent | null;
}

export interface PendingCoup {
  id: string;
}

export interface CoupPromise {
  kind: KpiKind;
  target: number;
  deadlineDay: number;
}

export interface PendingAcquisition {
  id: string;
  amount: number;
  forced: boolean;
  expiresAt?: number;
}
export interface FundingTerms {
  cashMult: number;
  equityMult: number;
}

export interface DataCenterState {
  id: string;
  regionId: ContinentId;
  cityId: string;
  rack: RackState;
  purchasedDay: number;
}

export interface RegionState {
  id: ContinentId;
  /** Hub city for this region. The home region uses the HQ city. */
  cityId: string;
  /** Purchased DC. Null on the home region (the HQ rack serves it). */
  dataCenter: DataCenterState | null;
}

/* -------------------------------------------------------------------------- */
/* Milestone 5                                                                */
/* -------------------------------------------------------------------------- */

export type InboxThreadKind =
  | "funding"
  | "prospect"
  | "poach"
  | "worldEvent"
  | "acquisition"
  | "opportunity"
  | "digest"
  | "fan"
  | "notice"
  | "board";

export interface InboxMessage {
  day: number;
  fromKey: string;
  bodyKey: string;
  params?: Record<string, string | number>;
}

export interface InboxThread {
  id: string;
  kind: InboxThreadKind;
  /** Id of the pending funding offer, prospect, poach, event, or acquisition. */
  refId?: string;
  /** Email address shown on the thread. */
  address: string;
  fromKey: string;
  subjectKey: string;
  signatureKey: string;
  params: Record<string, string | number>;
  messages: InboxMessage[];
  day: number;
  deadlineDay?: number;
  read: boolean;
  status: "open" | "resolved";
  /** Extra actionable items wait behind the badge until a slot frees up. */
  queued: boolean;
}

export interface ResearchState {
  rp: number;
  unlocked: ResearchNodeId[];
  /** Days of university RP income left. */
  universityDays: number;
  totalRpEarned: number;
}

export interface OpportunityState {
  active: OpportunityKind | null;
  lastDay: number;
}

interface GameEventBase {
  id: number;
  day: number;
}

export type GameEvent =
  | (GameEventBase & { type: "funding_check" })
  | (GameEventBase & { type: "goal_check" })
  | (GameEventBase & { type: "funding_expire"; offerId: string })
  | (GameEventBase & { type: "announcement_deadline" })
  | (GameEventBase & { type: "competitor_release" })
  | (GameEventBase & { type: "competitor_drift" })
  | (GameEventBase & {
      type: "training_decision";
      runId: string;
      index: number;
    })
  | (GameEventBase & { type: "staff_refresh" })
  | (GameEventBase & { type: "incident_check" })
  | (GameEventBase & { type: "rival_action"; labId: string })
  | (GameEventBase & { type: "world_event" })
  | (GameEventBase & { type: "enterprise_check" })
  | (GameEventBase & { type: "board_check" })
  | (GameEventBase & { type: "kpi_check" })
  | (GameEventBase & { type: "coup_promise_check" })
  | (GameEventBase & { type: "ppa_complete" })
  | (GameEventBase & { type: "inbox_check" })
  | (GameEventBase & { type: "opportunity_check" });

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type GameEventInput = DistributiveOmit<GameEvent, "id">;

export interface TutorialState {
  active: TutorialStepId | null;
  completed: TutorialStepId[];
  disabled: boolean;
}

export interface GoalState {
  reached: boolean;
  summarySeen: boolean;
  reachedDay?: number;
}

export interface Notice {
  id: number;
  day: number;
  tone: NoticeTone;
  key: NoticeKey;
  params?: Record<string, string | number>;
}

export interface GameStats {
  installs: number;
  runsStarted: number;
  totalTrained: number;
  bestScore: number;
  fundingRaised: number;
  daysOverloaded: number;
  releases: number;
  distillations: number;
  peakUsers: number;
  apiUnlocked: boolean;
  disappointments: number;
  incidents: number;
  postmortems: number;
  deniedIncidents: number;
  incidentLeaks: number;
  staffHired: number;
  poachAttempts: number;
  poachesMatched: number;
  staffPoached: number;
  redTeamEvals: number;
  rivalActions: number;
  rivalPassedPlayer: boolean;
  priceWarsMatched: number;
  openWeightsShipped: number;
  cloudDays: number;
  dataCentersBuilt: number;
  kpisHit: number;
  kpisMissed: number;
  pitches: number;
  enterpriseSigned: number;
  enterpriseRenewed: number;
  enterpriseEnded: number;
  businessUnlockedDay?: number;
  worldEvents: number;
  ppaBuilt: number;
  ipoRaised: number;
  coups: number;
  acquisitionsOffered: number;
  /** Lifetime revenue, for the ending summary. */
  lifetimeRevenue: number;
}

export interface GameState {
  version: number;
  seed: number;
  rngCounter: number;
  day: number;
  cash: number;
  company: {
    name: string;
    logo: LogoConfig;
    cityId: string;
    /** Derived email domain, for example "saint.ai". */
    domain: string;
  };
  rack: RackState;
  ownedDatasets: DatasetId[];
  activeRun: TrainingRun | null;
  lastRun: TrainingRun | null;
  models: ModelRecord[];
  /** Free-plan users. */
  users: number;
  overloadStreak: number;
  migrationDipDays: number;
  fundingOffers: FundingOffer[];
  events: GameEvent[];
  nextEventId: number;
  nextId: number;
  tutorial: TutorialState;
  goal: GoalState;
  negativeDays: number;
  bridgeUsed: boolean;
  gameOver: boolean;
  notices: Notice[];
  nextNoticeId: number;
  stats: GameStats;
  hype: number;
  trust: number;
  /** Share of compute for training, 0–100, while a run and a live model coexist. */
  trainingShare: number;
  announcement: Announcement | null;
  disappointment: DisappointmentState;
  plans: PlansState;
  freeServingModelId: string | null;
  plansUnlocked: boolean;
  leaderboardUnlocked: boolean;
  competitors: CompetitorScore[];

  /* Milestone 3 */
  staff: StaffMember[];
  candidates: StaffCandidate[];
  cloudCompute: number;
  forcedCollection: boolean;
  pendingIncident: PendingIncident | null;
  pendingPoach: PendingPoach | null;
  priceWars: PriceWar[];
  openWeightsWaves: OpenWeightsWave[];
  rivalDcs: RivalDataCenter[];
  news: NewsItem[];
  nextNewsId: number;
  regions: RegionState[];
  /** Consecutive days with inference utilization above the cloud tutorial threshold. */
  rackUtilStreak: number;
  /** Consecutive days with at least one red region. */
  regionRedStreak: number;

  /* Milestone 4 */
  /** Player ownership of the company, 0–1. Starts at 1. */
  equity: number;
  boardTrust: number;
  /** Index of the next funding round in FUNDING_ROUNDS. */
  roundIndex: number;
  /** Terms applied to the next funding offer (KPI hit boost, down round). */
  pendingTerms: FundingTerms;
  enterpriseContracts: EnterpriseContract[];
  pendingProspect: PendingProspect | null;
  lastProspectDay: number;
  world: WorldState;
  ppaStatus: PpaStatus;
  ppaReadyDay: number | null;
  stage: StageId;
  pendingCoup: PendingCoup | null;
  coupUsed: boolean;
  autopilotDays: number;
  coupPromise: CoupPromise | null;
  pendingAcquisition: PendingAcquisition | null;
  lastAcquisitionDay: number;
  ending: EndingId | null;
  endingSeen: boolean;
  mode: "normal" | "sandbox";

  /* Milestone 5 */
  inbox: InboxThread[];
  nextInboxId: number;
  research: ResearchState;
  opportunity: OpportunityState;
  /** Day of the last demo day (runDemoDay or conference), for the cooldown. */
  lastDemoDay: number;
  /** Day of the last rival action, for the global cooldown. */
  lastRivalActionDay: number;
}

export interface NewGameInput {
  name: string;
  logo: LogoConfig;
  cityId: string;
  seed: number;
}
