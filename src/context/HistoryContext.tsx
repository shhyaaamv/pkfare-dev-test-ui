import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { HttpExchange } from '../api/httpClient';

export interface HistoryEntry<Rq = unknown, Rs = unknown> {
  id: string;
  service: string; // registry id
  label: string; // e.g. "COK-DXB 20261120 RT"
  at: number;
  durationMs: number;
  request: Rq;
  response: Rs | null;
  exchange?: HttpExchange<Rs>; // full wire capture
}
const KEY = 'pkfare.history';
const MAX_PER_SERVICE = 20;

interface HistoryCtx {
  entries: HistoryEntry[];
  forService: (service: string) => HistoryEntry[]; // newest first
  add: <Rq, Rs>(e: Omit<HistoryEntry<Rq, Rs>, 'id' | 'at'> & Partial<Pick<HistoryEntry, 'id' | 'at'>>) => HistoryEntry<Rq, Rs>;
  get: (id: string) => HistoryEntry | undefined;
  remove: (id: string) => void;
  clear: (service?: string) => void;
  /** entry currently shown in results page (shared between breadcrumbs and pages) */
  activeId: string | null;
  setActiveId: (id: string | null) => void;
}
const Ctx = createContext<HistoryCtx | null>(null);

const load = (): HistoryEntry[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<HistoryEntry[]>(load);
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    // large responses can exceed the quota: fall back to dropping the oldest entries
    let list = entries;
    for (;;) {
      try { localStorage.setItem(KEY, JSON.stringify(list)); return; } catch { if (list.length <= 1) return; list = list.slice(0, Math.floor(list.length / 2)); }
    }
  }, [entries]);

  const add: HistoryCtx['add'] = useCallback((e) => {
    const entry = { ...e, id: e.id ?? crypto.randomUUID(), at: e.at ?? Date.now() } as HistoryEntry<any, any>;
    setEntries((prev) => {
      const same = prev.filter((x) => x.service === entry.service);
      const dropped = new Set(same.slice(MAX_PER_SERVICE - 1).map((x) => x.id));
      return [entry, ...prev.filter((x) => !dropped.has(x.id))];
    });
    return entry;
  }, []);

  const value = useMemo<HistoryCtx>(() => ({
    entries,
    forService: (s) => entries.filter((e) => e.service === s),
    add,
    get: (id) => entries.find((e) => e.id === id),
    remove: (id) => setEntries((p) => p.filter((e) => e.id !== id)),
    clear: (s) => setEntries((p) => (s ? p.filter((e) => e.service !== s) : [])),
    activeId, setActiveId,
  }), [entries, add, activeId]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useHistory = (): HistoryCtx => { const c = useContext(Ctx); if (!c) throw new Error('useHistory outside HistoryProvider'); return c; };
