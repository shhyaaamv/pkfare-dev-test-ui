/** Date helpers for PKFARE's YYYYMMDD format. */
const pad = (n: number) => String(n).padStart(2, '0');
export const toYYYYMMDD = (d: Date): string => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
export const fromYYYYMMDD = (s: string): Date => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
export const addDays = (d: Date, days: number): Date => { const r = new Date(d); r.setDate(r.getDate() + days); return r; };
export const offsetFromToday = (days: number): string => toYYYYMMDD(addDays(new Date(), days));
/** <input type="date"> value (YYYY-MM-DD) <-> YYYYMMDD */
export const isoToYYYYMMDD = (iso: string): string => iso.replace(/-/g, '');
export const yyyymmddToIso = (s: string): string => (s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '');
export const isValidYYYYMMDD = (s: string): boolean => /^\d{8}$/.test(s) && toYYYYMMDD(fromYYYYMMDD(s)) === s;
