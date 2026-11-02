/** Pure helpers for the range calendar. All dates are YYYYMMDD strings (lexicographically sortable). */
export type TripType = '1' | '2';

export function isDateDisabled(day: string, opts: { today: string; tripType: TripType; fromDate: string; retDate: string; picking: 'from' | 'ret' }): boolean {
  if (day < opts.today) return true;
  if (opts.tripType === '2' && opts.picking === 'ret' && opts.fromDate && day < opts.fromDate) return true;
  return false;
}

/** Result of clicking a day. */
export function pickDate(day: string, o: { tripType: TripType; fromDate: string; retDate: string; picking: 'from' | 'ret' }): { fromDate: string; retDate: string; next: 'from' | 'ret'; done: boolean } {
  if (o.tripType === '1') return { fromDate: day, retDate: '', next: 'from', done: true };
  if (o.picking === 'from') {
    const retDate = o.retDate && o.retDate < day ? '' : o.retDate;
    return { fromDate: day, retDate, next: 'ret', done: false };
  }
  return { fromDate: o.fromDate, retDate: day, next: 'from', done: true };
}

export const inRange = (day: string, from: string, ret: string) => !!from && !!ret && day > from && day < ret;
