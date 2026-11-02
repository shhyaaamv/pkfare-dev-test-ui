import type { SearchFormState } from './useSearchForm';

/**
 * Last state of the search form, kept in memory so leaving /search (results, pricing,
 * an error redirect) and coming back restores the request as it was.
 */
export interface SearchDraft {
  form: SearchFormState;
  rawMode: boolean;
  rawText: string;
  skipValidation: boolean;
}

let draft: SearchDraft | null = null;
export const getSearchDraft = () => draft;
export const setSearchDraft = (d: SearchDraft) => { draft = d; };
