import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SearchRequest } from '../../types/search';
import { useSettings } from '../../context';
import { isValidYYYYMMDD, offsetFromToday } from '../../utils/dates';
import { getSearchDraft, setSearchDraft } from './searchDraft';

export interface SearchFormState {
  depCity: string; arrCity: string; tripType: '1' | '2'; cabinClass: string;
  fromDate: string; retDate: string;
  adultNumber: number; childNumber: number; infantNumber: number;
  vendorCode: string; cutOffTime: number; returnTagPrice: 'Y' | 'N'; tag: string;
}
export type FormErrors = Partial<Record<keyof SearchFormState, string>>;

export const defaultForm = (vendorCode: string): SearchFormState => ({
  depCity: 'COK', arrCity: 'DXB', tripType: '2', cabinClass: 'Y',
  fromDate: offsetFromToday(30), retDate: offsetFromToday(37),
  adultNumber: 1, childNumber: 0, infantNumber: 0,
  vendorCode, cutOffTime: 28000, returnTagPrice: 'Y', tag: '',
});

const IATA = /^[A-Za-z]{3}$/;

/** Mirrors the adapter's validation (Postman "03 Search - Validation"). */
export function validateForm(f: SearchFormState): FormErrors {
  const e: FormErrors = {};
  if (!Number.isInteger(f.adultNumber) || f.adultNumber < 1 || f.adultNumber > 9) e.adultNumber = 'Adults must be 1-9';
  if (!Number.isInteger(f.childNumber) || f.childNumber < 0) e.childNumber = 'Children must be 0 or more';
  if (!Number.isInteger(f.infantNumber) || f.infantNumber < 0) e.infantNumber = 'Infants must be 0 or more';
  else if (f.infantNumber > f.adultNumber) e.infantNumber = 'Infants cannot exceed adults';
  if (!IATA.test(f.depCity)) e.depCity = 'Use a 3-letter IATA code';
  if (!IATA.test(f.arrCity)) e.arrCity = 'Use a 3-letter IATA code';
  if (f.tripType !== '1' && f.tripType !== '2') e.tripType = 'Trip type must be 1 or 2';
  if (!isValidYYYYMMDD(f.fromDate)) e.fromDate = 'Date must be YYYYMMDD';
  if (f.tripType === '2') {
    if (!isValidYYYYMMDD(f.retDate)) e.retDate = 'Return date must be YYYYMMDD';
    else if (isValidYYYYMMDD(f.fromDate) && f.retDate < f.fromDate) e.retDate = 'Return is before departure';
  }
  if (!f.vendorCode.trim()) e.vendorCode = 'vendorCode is required';
  return e;
}

export const buildRequest = (f: SearchFormState): SearchRequest => ({
  adultNumber: f.adultNumber,
  arrCity: f.arrCity.toUpperCase(),
  cabinClass: f.cabinClass,
  childNumber: f.childNumber,
  cutOffTime: f.cutOffTime,
  depCity: f.depCity.toUpperCase(),
  fromDate: f.fromDate,
  infantNumber: f.infantNumber,
  ...(f.tripType === '2' ? { retDate: f.retDate } : {}),
  returnTagPrice: f.returnTagPrice,
  tag: f.tag,
  tripType: f.tripType,
  vendorCode: f.vendorCode,
} as SearchRequest);

/** Reverse of buildRequest, used to refill from history. */
export const formFromRequest = (rq: Partial<SearchRequest>, base: SearchFormState): SearchFormState => ({
  ...base,
  depCity: rq.depCity ?? base.depCity, arrCity: rq.arrCity ?? base.arrCity,
  tripType: rq.tripType === '1' ? '1' : '2', cabinClass: rq.cabinClass ?? base.cabinClass,
  fromDate: rq.fromDate ?? base.fromDate, retDate: rq.retDate ?? base.retDate,
  adultNumber: rq.adultNumber ?? base.adultNumber, childNumber: rq.childNumber ?? base.childNumber,
  infantNumber: rq.infantNumber ?? base.infantNumber, vendorCode: rq.vendorCode ?? base.vendorCode,
  cutOffTime: rq.cutOffTime ?? base.cutOffTime, returnTagPrice: rq.returnTagPrice === 'N' ? 'N' : 'Y', tag: rq.tag ?? '',
});

export function useSearchForm() {
  const { settings } = useSettings();
  const [form, setForm] = useState<SearchFormState>(() => getSearchDraft()?.form ?? defaultForm(settings.vendorCode));
  const [rawMode, setRawMode] = useState(() => getSearchDraft()?.rawMode ?? false);
  const [rawText, setRawText] = useState(() => getSearchDraft()?.rawText ?? '');
  const [skipValidation, setSkipValidation] = useState(() => getSearchDraft()?.skipValidation ?? false);

  useEffect(() => { setSearchDraft({ form, rawMode, rawText, skipValidation }); }, [form, rawMode, rawText, skipValidation]);
  const [showErrors, setShowErrors] = useState(false);

  const errors = useMemo(() => validateForm(form), [form]);
  const request = useMemo(() => buildRequest(form), [form]);
  const patch = useCallback((p: Partial<SearchFormState>) => setForm((f) => ({ ...f, ...p })), []);

  const applyRaw = useCallback((text: string | null) => {
    setRawMode(text !== null);
    if (text !== null) setRawText(text);
  }, []);

  return { form, patch, setForm, errors, request, showErrors, setShowErrors, rawMode, rawText, setRawText, applyRaw, skipValidation, setSkipValidation };
}
