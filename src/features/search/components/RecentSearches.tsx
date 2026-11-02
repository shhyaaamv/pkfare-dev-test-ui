import { HistoryIcon } from '../../../assets/icons';
import { useHistory } from '../../../context';
import type { SearchRequest } from '../../../types/search';
import s from '../search.module.css';

export function RecentSearches({ onPick }: { onPick: (rq: Partial<SearchRequest>) => void }) {
  const { forService } = useHistory();
  const items = forService('search').slice(0, 6);
  if (!items.length) return null;
  return (
    <div className={s.recent}>
      <span className={s.label}><HistoryIcon size={14} /> Recent searches</span>
      <div className={s.chips}>
        {items.map((e) => (
          <button key={e.id} type="button" className={s.chip} onClick={() => onPick((typeof e.request === 'object' && e.request ? e.request : {}) as Partial<SearchRequest>)} title={new Date(e.at).toLocaleString()}>
            {e.label} <span className={s.hint}>{e.durationMs} ms</span>
          </button>
        ))}
      </div>
    </div>
  );
}
