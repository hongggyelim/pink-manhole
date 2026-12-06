"use client";

import { useSyncExternalStore } from "react";
import { MAX_DOWNLOAD_REPORTS } from "@/shared/download";

/**
 * Home list selection mode. Module state (plus sessionStorage, for reloads) so the selection
 * survives switching region chips and opening a report and coming back.
 */
type State = { selecting: boolean; nos: readonly string[] };

const KEY = "pm:report-selection";
const EMPTY: State = { selecting: false, nos: [] };
const listeners = new Set<() => void>();
let state: State | null = null;

function current(): State {
  if (state) return state;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    state = saved && Array.isArray(saved.nos) ? { selecting: !!saved.selecting, nos: saved.nos.slice(0, MAX_DOWNLOAD_REPORTS) } : EMPTY;
  } catch {
    state = EMPTY;
  }
  return state;
}

function set(next: State) {
  state = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode etc.: selection just won't survive a reload
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const selection = {
  start: () => set({ ...current(), selecting: true }),
  /** Leaves selection mode and clears the selection. */
  end: () => set(EMPTY),
  clear: () => set({ ...current(), nos: [] }),
  /** Adds every given report (up to the cap). Returns false when some didn't fit. */
  addAll(list: string[]) {
    const nos = [...current().nos];
    for (const no of list) {
      if (nos.includes(no)) continue;
      if (nos.length >= MAX_DOWNLOAD_REPORTS) return set({ ...current(), nos }), false;
      nos.push(no);
    }
    set({ ...current(), nos });
    return true;
  },
  removeAll(list: string[]) {
    set({ ...current(), nos: current().nos.filter((n) => !list.includes(n)) });
  },
  /** Returns false when the cap is reached. */
  toggle(no: string) {
    const { nos } = current();
    if (nos.includes(no)) return set({ ...current(), nos: nos.filter((n) => n !== no) }), true;
    if (nos.length >= MAX_DOWNLOAD_REPORTS) return false;
    set({ ...current(), nos: [...nos, no] });
    return true;
  },
};

export function useSelection() {
  return useSyncExternalStore(subscribe, current, () => EMPTY);
}
