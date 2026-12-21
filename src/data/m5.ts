import type { FundingRoundId } from "./m4";

/**
 * Milestone 5 balance: inbox limits, opportunities, digest, fan mail, and
 * event cooldowns. All numbers live here.
 */

export const INBOX = {
  /** At most this many unread actionable threads show at once. Extra ones queue. */
  maxUnreadActionable: 3,
  /** Days an actionable inbox item stays open before it expires. */
  actionableDeadlineDays: 10,
  /** Minimum days between two opportunity emails. */
  opportunityGapDays: 15,
  /** Users needed before opportunity emails start. */
  opportunityMinUsers: 1_000,
  /** A monthly digest every N game days. */
  digestEveryDays: 30,
  /** Fan mail starts once users pass this count. */
  fanMailMinUsers: 2_000,
  /** Demo day cooldown in days (shared with the conference opportunity). */
  demoDayCooldownDays: 14,
  /** Max messages kept per thread. */
  maxMessagesPerThread: 12,
  /** Max threads kept in the inbox. Resolved oldest threads drop first. */
  maxThreads: 80,
} as const;

export type OpportunityKind = "university" | "interview" | "conference";

export interface OpportunityDef {
  id: OpportunityKind;
  deadlineDays: number;
  cost?: number;
  hype?: number;
  /** University: RP per day for rpDays. */
  rpPerDay?: number;
  rpDays?: number;
  /** Journalist: chance of a mangled quote, and the trust hit. */
  mangledChance?: number;
  mangledTrust?: number;
}

export const OPPORTUNITIES: readonly OpportunityDef[] = [
  {
    id: "university",
    deadlineDays: INBOX.actionableDeadlineDays,
    cost: 5_000,
    rpPerDay: 0.5,
    rpDays: 60,
  },
  {
    id: "interview",
    deadlineDays: INBOX.actionableDeadlineDays,
    hype: 10,
    mangledChance: 0.15,
    mangledTrust: 5,
  },
  {
    id: "conference",
    deadlineDays: INBOX.actionableDeadlineDays,
    cost: 2_000,
    hype: 15,
  },
];

export function getOpportunityDef(id: OpportunityKind): OpportunityDef {
  return OPPORTUNITIES.find((item) => item.id === id) ?? OPPORTUNITIES[0];
}

export interface InvestorPersona {
  nameKey: string;
  firmKey: string;
}

/** Investor personas per funding round. Names and firms live in i18n. */
export const INVESTOR_PERSONAS: Record<FundingRoundId, InvestorPersona> = {
  preseed: {
    nameKey: "inbox.investor.preseed.name",
    firmKey: "inbox.investor.preseed.firm",
  },
  seed: {
    nameKey: "inbox.investor.seed.name",
    firmKey: "inbox.investor.seed.firm",
  },
  a: {
    nameKey: "inbox.investor.a.name",
    firmKey: "inbox.investor.a.firm",
  },
  b: {
    nameKey: "inbox.investor.b.name",
    firmKey: "inbox.investor.b.firm",
  },
};

export const INBOX_ADDRESS = {
  contact: "contact",
  press: "press",
  board: "board",
  digest: "digest",
  hello: "hello",
  talent: "talent",
  deals: "deals",
} as const;
