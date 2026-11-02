import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useWarnings } from '../../context/WarningsContext';
import { validateAgainstSchema, validateSearchSemantics } from '../../utils/validateAgainstSchema';
import { useHistory, type HistoryEntry } from '../../context/HistoryContext';
import { STATUS_LABELS, type SearchRequest, type SearchResponse } from '../../types/search';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { FilterIcon, SortIcon, WarningIcon } from '../../assets/icons';
import { buildOffers, fmtDate } from './results/model';
import { OfferCard } from './results/OfferCard';
import { RawView } from './results/RawView';
import { usePendingSearch } from './pendingSearch';
import { fixtureRequest, fixtureResponse } from './results/__fixtures__/sample';
import s from './results/results.module.css';

type SortKey = 'default' | 'price' | 'duration' | 'departure';
const SORTS: { key: SortKey; label: string }[] = [{ key: 'default', label: 'Default' }, { key: 'price', label: 'Price' }, { key: 'duration', label: 'Duration' }, { key: 'departure', label: 'Departure' }];
const PAGE = 20;
const tone = (st: number) => (st === 0 ? 'success' : st === 4 ? 'warning' : 'error') as 'success' | 'warning' | 'error';

function SkeletonCard({ i }: { i: number }) {
  return (
    <Card className={s.skelCard} style={{ '--i': i + 1 } as React.CSSProperties} aria-hidden="true">
      <div className={s.skelRow}><Skeleton plain width={36} height={36} /><Skeleton plain width="22%" height={16} /><span className={s.skelGrow} /><Skeleton plain width={90} height={26} /></div>
      <div className={s.skelRow}>
        <div className={s.skelCol}><Skeleton plain width={64} height={22} /><Skeleton plain width={90} height={12} /></div>
        <div className={s.skelMid}><Skeleton plain width="100%" height={6} /><Skeleton plain width={70} height={12} /></div>
        <div className={s.skelCol}><Skeleton plain width={64} height={22} /><Skeleton plain width={90} height={12} /></div>
      </div>
      <div className={s.skelRow}><Skeleton plain width={80} height={14} /><Skeleton plain width={110} height={14} /><span className={s.skelGrow} /><Skeleton plain width={100} height={32} /></div>
    </Card>
  );
}
function Skeletons() {
  return <div className={s.list} role="status" aria-label="Loading offers">
    <Card className={s.skelBar}><Skeleton plain width={18} height={18} /><Skeleton plain width={260} height={30} /><Skeleton plain width={18} height={18} /><Skeleton plain width={50} height={28} /><Skeleton plain width={50} height={28} /><Skeleton plain width={50} height={28} /></Card>
    {[0, 1, 2, 3, 4].map((i) => <SkeletonCard key={i} i={i} />)}</div>;
}

const STOPS: { key: 'any' | '0' | '1' | '2'; label: string }[] = [
  { key: 'any', label: 'Any' }, { key: '0', label: 'Non-stop' }, { key: '1', label: '1 stop' }, { key: '2', label: '2+' },
];

export function SearchResultsPage() {
  const history = useHistory();
  const [params] = useSearchParams();
  const useFixture = import.meta.env.DEV && params.get('fixture') === '1';
  const entry: HistoryEntry | undefined = useMemo(() => {
    if (useFixture) {
      return { id: 'fixture', service: 'search', label: 'COK-DXB fixture', at: Date.now(), durationMs: 321, request: fixtureRequest, response: fixtureResponse,
        exchange: { id: 'fx', startedAt: Date.now(), durationMs: 321, request: { method: 'POST', url: '/api/search', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fixtureRequest) },
          response: { status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, bodyText: JSON.stringify(fixtureResponse), body: fixtureResponse } } };
    }
    return history.activeId ? history.get(history.activeId) : undefined;
  }, [useFixture, history]);

  const pending = usePendingSearch();
  const loading = pending !== null;
  const [view, setView] = useState<'offers' | 'raw'>('offers');
  const [sort, setSort] = useState<SortKey>('default');
  const [airlines, setAirlines] = useState<Set<string>>(new Set());
  const [stops, setStops] = useState<'any' | '0' | '1' | '2'>('any');
  const [minP, setMinP] = useState(''); const [maxP, setMaxP] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const rq = (pending ? pending.request : entry?.request) as Partial<SearchRequest> | undefined;
  const { setWarnings } = useWarnings();
  const [override, setOverride] = useState<{ id: string; rs: SearchResponse } | null>(null);
  const origRs = (entry?.response ?? entry?.exchange?.response?.body ?? null) as SearchResponse | null;
  const rs = entry && override?.id === entry.id ? override.rs : origRs;
  const applyRaw = (parsed: unknown | null) => {
    if (!entry) return;
    setOverride(parsed === null ? null : { id: entry.id, rs: parsed as SearchResponse });
    const eff = parsed === null ? origRs : parsed;
    setWarnings([...validateAgainstSchema(eff), ...validateSearchSemantics(eff)]);
  };
  const offers = useMemo(() => { try { return buildOffers(rs, rq); } catch { return []; } }, [rs, rq]);
  const allCarriers = useMemo(() => [...new Set(offers.flatMap((o) => o.carriers))].sort(), [offers]);
  const visible = useMemo(() => {
    const lo = minP === '' ? -Infinity : +minP; const hi = maxP === '' ? Infinity : +maxP;
    const list = offers.filter((o) => (airlines.size === 0 || o.carriers.some((c) => airlines.has(c)))
      && (stops === 'any' || (stops === '2' ? o.stops >= 2 : o.stops === +stops)) && o.total >= lo && o.total <= hi);
    const key = { default: (o: typeof offers[0]) => o.key, price: (o: typeof offers[0]) => o.total, duration: (o: typeof offers[0]) => o.durationMin || Infinity, departure: (o: typeof offers[0]) => o.depTs }[sort];
    return [...list].sort((a, b) => key(a) - key(b) || a.key - b.key);
  }, [offers, airlines, stops, minP, maxP, sort]);
  const cheapestKey = useMemo(() => visible.reduce<typeof visible[0] | null>((m, o) => (!m || o.total < m.total ? o : m), null)?.key, [visible]);
  useEffect(() => setShown(PAGE), [airlines, stops, minP, maxP, sort]);

  if (!entry && !pending) return (
    <Card className={s.empty}><h2>No search to show</h2><p className="muted">Run a search first.</p><Link to="/search">Go to Search</Link></Card>
  );
  const status = pending ? undefined : rs?.status; const http = entry?.exchange?.response;
  const isErr = status !== undefined && status !== 0;
  const toggleAirline = (c: string) => setAirlines((p) => { const n = new Set(p); n.has(c) ? n.delete(c) : n.add(c); return n; });

  const onStopsKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = STOPS[(STOPS.findIndex((o) => o.key === stops) + d + STOPS.length) % STOPS.length].key;
    setStops(next);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-stops="${next}"]`)?.focus();
  };
  const onSortKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = SORTS[(SORTS.findIndex((o) => o.key === sort) + d + SORTS.length) % SORTS.length].key;
    setSort(next);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-sort="${next}"]`)?.focus();
  };

  return (
    <div className={s.page}>
      <Card className={s.head}>
        <div className={s.headRow}>
          <div className={s.metrics}>
            {loading ? <><Skeleton width={110} height={22} /><Skeleton width={260} height={14} /></> : <>
            {status !== undefined ? <Badge tone={tone(status)}>{status} · {STATUS_LABELS[status] ?? 'Unknown'}</Badge> : <Badge tone="error">No parsed response</Badge>}
            {(rs?.msg || entry?.exchange?.error) && <span className="muted">{rs?.msg ?? entry?.exchange?.error}</span>}
            <span className="muted">HTTP <b>{http ? http.status : '-'}</b> · <b>{entry?.exchange?.durationMs ?? entry?.durationMs}</b> ms · <b>{offers.length.toLocaleString()}</b> offers · <b>{(rs?.flightList?.length ?? 0).toLocaleString()}</b> flights</span></>}
          </div>
          <div className="row" role="tablist">
            <button className={`chip ${view === 'offers' ? 'chip--active' : ''}`} aria-pressed={view === 'offers'} onClick={() => setView('offers')}>Offers</button>
            <button className={`chip ${view === 'raw' ? 'chip--active' : ''}`} aria-pressed={view === 'raw'} onClick={() => setView('raw')}>Raw</button>
            <Link to="/search" className="btn btn-sm">New search</Link>
          </div>
        </div>
        <div className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
          <b style={{ color: 'var(--text)' }}>{rq?.depCity ?? '?'} → {rq?.arrCity ?? '?'}</b> · {rq?.tripType === '2' ? 'Round trip' : 'One way'} · {fmtDate(rq?.fromDate)}{rq?.retDate ? ` / ${fmtDate(rq.retDate)}` : ''} · {rq?.adultNumber ?? 0}A {rq?.childNumber ?? 0}C {rq?.infantNumber ?? 0}I · Cabin {rq?.cabinClass ?? '-'} · {rq?.vendorCode ?? '-'}{rq?.cutOffTime !== undefined ? ` · cutoff ${rq.cutOffTime}` : ''}
        </div>
      </Card>

      {loading ? <Skeletons /> : !entry ? null : view === 'raw' ? <Card><RawView entry={entry} onApply={applyRaw} /></Card> : isErr || !rs ? (
        <Card className={s.empty}>
          <WarningIcon size={32} />
          <h2>{status !== undefined ? STATUS_LABELS[status] ?? `Status ${status}` : 'Request failed'}</h2>
          <p>{rs?.msg ?? entry?.exchange?.error ?? 'The adapter returned no usable response.'}</p>
          <Button variant="secondary" onClick={() => setView('raw')}>Inspect raw response</Button>
        </Card>
      ) : offers.length === 0 ? (
        <Card className={s.empty}><h2>No results</h2><p className="muted">The search succeeded (status 0) but returned no offers. Try other dates, cabin or route.</p><Link to="/search">Modify search</Link></Card>
      ) : (
        <>
          <Card className={s.toolbar}>
            <div className={s.tbRibbon}>
              <SortIcon size={18} className={s.tbIco} />
              <div className={s.tbSeg} style={{ '--n': SORTS.length } as React.CSSProperties} role="radiogroup" aria-label="Sort by" onKeyDown={onSortKey}>
                <span className={s.tbThumb} style={{ transform: `translateX(${SORTS.findIndex((o) => o.key === sort) * 100}%)` }} aria-hidden="true" />
                {SORTS.map((o) => (
                  <button key={o.key} type="button" role="radio" aria-checked={sort === o.key} tabIndex={sort === o.key ? 0 : -1} data-sort={o.key}
                    className={`${s.tbSegBtn} ${sort === o.key ? s.tbSegOn : ''}`} onClick={() => setSort(o.key)}>{o.label}</button>))}
              </div>
              <FilterIcon size={18} className={s.tbIco} />
              <div className={s.carriers} role="group" aria-label="Airlines">{allCarriers.map((c) => (
                <button key={c} type="button" className={`chip ${airlines.has(c) ? 'chip--active' : ''}`} aria-pressed={airlines.has(c)} onClick={() => toggleAirline(c)}>{c}</button>))}</div>
              <span className={`muted ${s.tbCount}`}>{visible.length.toLocaleString()} of {offers.length.toLocaleString()}</span>
              <button type="button" className={`${s.tbBtn} ${filtersOpen ? s.tbBtnOn : ''}`} aria-expanded={filtersOpen} aria-controls="tb-filters" onClick={() => setFiltersOpen((v) => !v)}>
                <FilterIcon size={18} />
                <span>More filters</span>
              </button>
            </div>
            <div id="tb-filters" className={`${s.tbDrawer} ${filtersOpen ? s.tbDrawerOpen : ''}`} aria-hidden={!filtersOpen}>
              <div className={s.tbDrawerIn}>
                <div className={s.tbFilters}>
                  <div className={s.tbField}>
                    <span id="stops-lbl">Stops</span>
                    <div className={s.tbSeg} style={{ '--n': STOPS.length } as React.CSSProperties} role="radiogroup" aria-labelledby="stops-lbl" onKeyDown={onStopsKey}>
                      <span className={s.tbThumb} style={{ transform: `translateX(${STOPS.findIndex((o) => o.key === stops) * 100}%)` }} aria-hidden="true" />
                      {STOPS.map((o) => (
                        <button key={o.key} type="button" role="radio" aria-checked={stops === o.key} tabIndex={filtersOpen && stops === o.key ? 0 : -1} data-stops={o.key}
                          className={`${s.tbSegBtn} ${stops === o.key ? s.tbSegOn : ''}`} onClick={() => setStops(o.key)}>{o.label}</button>))}
                    </div>
                  </div>
                  <div className={s.tbPrices}>
                  <label>Min price<input type="number" tabIndex={filtersOpen ? 0 : -1} value={minP} onChange={(e) => setMinP(e.target.value)} /></label>
                  <label>Max price<input type="number" tabIndex={filtersOpen ? 0 : -1} value={maxP} onChange={(e) => setMaxP(e.target.value)} /></label>
                  </div>
                </div>
              </div>
            </div>
          </Card>
          <motion.div key={sort} className={s.list}>
            <AnimatePresence initial>
              {visible.slice(0, shown).map((o, i) => <OfferCard key={o.key} offer={o} request={rq} index={i} cheapest={o.key === cheapestKey} />)}
            </AnimatePresence>
          </motion.div>
          {visible.length === 0 && <Card className={s.empty}><p>No offers match the filters.</p></Card>}
          {shown < visible.length && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>Show more ({visible.length - shown} left)</Button>
              <Button variant="ghost" onClick={() => setShown(visible.length)}>Show all</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
