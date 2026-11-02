import { useState } from 'react';
import { isFailedExchange } from '../../api/httpClient';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { search } from '../../api';
import { useHistory, useWarnings } from '../../context';
import { useErrorDialog, useToast } from '../../components/ui';
import { SearchIcon } from '../../assets/icons';
import { validateAgainstSchema, validateSearchSemantics } from '../../utils/validateAgainstSchema';
import type { SearchRequest } from '../../types/search';
import { RouteFields } from './components/RouteFields';
import { TripTypeToggle } from './components/TripTypeToggle';
import { CabinSelect } from './components/CabinSelect';
import { DatePicker } from './components/DatePicker';
import { PassengerCounter } from './components/PassengerCounter';
import { AdvancedOptions } from './components/AdvancedOptions';
import { RequestPreview } from './components/RequestPreview';
import { ScenarioPresets, type Scenario } from './components/ScenarioPresets';
import { RecentSearches } from './components/RecentSearches';
import { setPendingSearch } from './pendingSearch';
import { cacheAirlinesFor } from './airlinesCache';
import { formFromRequest, useSearchForm } from './useSearchForm';
import s from './search.module.css';

const rise = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.08, duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } });

export function SearchPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const showError = useErrorDialog();
  const { add, setActiveId } = useHistory();
  const { setWarnings } = useWarnings();
  const f = useSearchForm();
  const { form, errors } = f;
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const hasErrors = Object.keys(errors).length > 0;
  const shown = f.showErrors && !f.skipValidation ? errors : {};
  const json = JSON.stringify(f.request, null, 2);

  const pick = (sc: Scenario) => {
    setActiveScenario(sc.label);
    f.setSkipValidation(sc.kind === 'fail');
    if (sc.patch) f.setForm((cur) => ({ ...cur, ...sc.patch }));
    f.applyRaw(sc.raw ? sc.raw(form.vendorCode) : null);
  };

  const submit = async () => {
    f.setShowErrors(true);
    if (!f.rawMode && hasErrors && !f.skipValidation) { toast('Fix the highlighted fields first', 'error'); return; }
    const body: SearchRequest | string = f.rawMode ? f.rawText : f.request;
    let rq: unknown = body;
    if (typeof body === 'string') { try { rq = JSON.parse(body); } catch { rq = { raw: body }; } }
    setPendingSearch({ request: (rq && typeof rq === 'object' ? rq : {}) as Partial<SearchRequest> });
    navigate('/search/results');
    const ex = await search(body);
    if (isFailedExchange(ex)) { setPendingSearch(null); showError('Search request failed', ex.error ?? 'Request failed', ex.request); navigate('/search'); return; }
    const rs = ex.response?.body;
    setWarnings([...validateAgainstSchema(rs), ...validateSearchSemantics(rs)]);
    const label = f.rawMode ? 'Raw request' : `${f.request.depCity}-${f.request.arrCity} ${f.request.fromDate} ${f.request.tripType === '2' ? 'RT' : 'OW'}`;
    const e = add({ service: 'search', label, durationMs: ex.durationMs, request: rq, response: rs ?? null, exchange: ex });
    setActiveId(e.id);
    setPendingSearch(null);
    if (rs?.status === 0) void cacheAirlinesFor(rs);
  };

  return (
    <div className={s.page}>
      <h1 className={s.portalTitle}>PKFARE <span className={s.portalArrow}>↔</span> Verteil Developer Test Portal</h1>
      <motion.section className={s.glass} {...rise(1)}>
        <RequestPreview json={json} rawMode={f.rawMode} rawText={f.rawText} onRawText={f.setRawText} onToggleRaw={(on) => f.applyRaw(on ? json : null)} />
      </motion.section>
      <motion.section className={`${s.glass} ${s.formSection}`} {...rise(0)}>
        <div className={s.topRow}>
          <div><h2 className={s.heading}>Search flights</h2><p className={s.sub}>Build a PKFARE search request and send it to the adapter.</p></div>
          <TripTypeToggle value={form.tripType} onChange={(tripType) => f.patch({ tripType })} />
        </div>
        <RouteFields depCity={form.depCity} arrCity={form.arrCity} onChange={f.patch} errors={{ depCity: shown.depCity, arrCity: shown.arrCity }} />
        <div className={s.dateRow}>
          <DatePicker tripType={form.tripType} fromDate={form.fromDate} retDate={form.retDate} onChange={f.patch} errors={{ fromDate: shown.fromDate, retDate: shown.retDate }} />
          <PassengerCounter value={form} onChange={f.patch} error={shown.adultNumber ?? shown.childNumber ?? shown.infantNumber} />
        </div>
        <CabinSelect value={form.cabinClass} onChange={(cabinClass) => f.patch({ cabinClass })} />
        <div className={s.submitRow}>
          <div className={s.leftActions}>
            <AdvancedOptions form={form} onChange={f.patch} errors={shown} />
            </div>
          <label className={s.switch}><input type="checkbox" checked={f.skipValidation} onChange={(e) => f.setSkipValidation(e.target.checked)} /> Send even if invalid</label>
          <button type="button" data-glow className={s.submit} onClick={submit}>
            <SearchIcon size={20} />Search
          </button>
        </div>
      </motion.section>
      <motion.section className={`${s.glass} ${s.fullRow} ${s.presetsSection}`} {...rise(2)}>
        <div className={s.bottomGrid}>
        <ScenarioPresets onPick={pick} active={activeScenario} />
        <RecentSearches onPick={(rq) => { f.setForm((cur) => formFromRequest(rq, cur)); f.applyRaw(null); f.setSkipValidation(false); setActiveScenario(null); }} />
        </div>
      </motion.section>
    </div>
  );
}
