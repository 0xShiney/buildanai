export type ShapeId = "square" | "circle" | "hexagon";

export type CoolingId = "fan" | "crac";

export type GpuTierId = "t1" | "t2";

export type DatasetId = "web" | "curated" | "licensed";

export type ModelId = "nano" | "small" | "medium";

export type FundingTierId = "seed" | "growth" | "scale";

export type PanelId =
  | "hq"
  | "data"
  | "training"
  | "models"
  | "pricing"
  | "leaderboard";

export type PlanId = "free" | "plus" | "pro" | "api";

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
  | "distill";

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
  | "leaderboard.unlocked";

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
}

export interface FundingOffer {
  id: string;
  tierId: FundingTierId;
  threshold: number;
  amount: number;
  status: FundingOfferStatus;
  createdDay: number;
  expiresAt?: number;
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
}

export interface CompetitorScore {
  id: string;
  score: number;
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
    });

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
}

export interface NewGameInput {
  name: string;
  logo: LogoConfig;
  cityId: string;
  seed: number;
}
