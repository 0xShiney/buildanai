import { BALANCE } from "../data/balance";
import type {
  GameEvent,
  GameEventInput,
  GameState,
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
