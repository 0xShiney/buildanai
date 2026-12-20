import { BALANCE } from "../data/balance";
import { WORLD } from "../data/m4";
import { RIVALS } from "../data/m3";
import type {
  GameEvent,
  GameEventInput,
  GameState,
  NewsItem,
  NewsType,
  NoticeKey,
  NoticeTone,
} from "./types";

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function pushNotice(
  state: GameState,
  tone: NoticeTone,
  key: NoticeKey,
  params?: Record<string, string | number>,
): void {
  state.notices.push({
    id: state.nextNoticeId,
    day: state.day,
    tone,
    key,
    params,
  });
  state.nextNoticeId += 1;
  if (state.notices.length > BALANCE.maxNotices) {
    state.notices.splice(0, state.notices.length - BALANCE.maxNotices);
  }
}

export function enqueueEvent(state: GameState, event: GameEventInput): void {
  const full = { ...event, id: state.nextEventId } as GameEvent;
  state.nextEventId += 1;
  state.events.push(full);
  state.events.sort((a, b) => a.day - b.day || a.id - b.id);
}

/** Add a news-feed item. Rival, world, stage, IPO, PPA, and coup news share it. */
export function pushNewsItem(
  state: GameState,
  type: NewsType,
  params: Record<string, string | number> = {},
  options: { labId?: string; refId?: string; regionId?: NewsItem["regionId"] } = {},
): NewsItem {
  const item: NewsItem = {
    id: `news-${state.nextNewsId}`,
    day: state.day,
    type,
    params,
    ...options,
  };
  state.nextNewsId += 1;
  state.news.push(item);
  const max = Math.max(RIVALS.maxNews, WORLD.maxNews);
  if (state.news.length > max) {
    state.news.splice(0, state.news.length - max);
  }
  return item;
}
