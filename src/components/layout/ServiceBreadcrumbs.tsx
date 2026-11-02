import { useLocation } from 'react-router-dom';
import { getService, serviceForPath } from '../../services/registry';
import { useHistory } from '../../context/HistoryContext';
import { Breadcrumbs, type Crumb } from '../ui';

/** Home / <Service> / [Results (<history entry label>)]. Pricing continues the search trail: Home / Search / Results / Selected Offer [/ Pricing result]. */
export function ServiceBreadcrumbs() {
  const { pathname } = useLocation();
  const { get, activeId } = useHistory();
  const svc = serviceForPath(pathname);
  if (!svc) return null;
  const results = pathname.startsWith(`${svc.path}/results`);
  const e = activeId ? get(activeId) : undefined;
  if (svc.id === 'pricing') {
    const search = getService('search');
    const items: Crumb[] = [{ label: 'Home', to: '/' }, { label: search?.label ?? 'Search', to: search?.path ?? '/search' }, { label: 'Results', to: '/search/results' },
      results ? { label: 'Selected Offer', to: svc.path } : { label: 'Selected Offer' }];
    if (results) items.push({ label: e?.service === 'pricing' ? `Pricing result: ${e.label}` : 'Pricing result' });
    return <Breadcrumbs items={items} />;
  }
  if (svc.id === 'booking') {
    const search = getService('search');
    const items: Crumb[] = [{ label: 'Home', to: '/' }, { label: search?.label ?? 'Search', to: search?.path ?? '/search' }, { label: 'Results', to: '/search/results' },
      { label: 'Selected Offer', to: '/pricing' }, { label: 'Pricing result', to: '/pricing/results' },
      results ? { label: 'Order', to: svc.path } : { label: 'Order' }];
    if (results) items.push({ label: e?.service === 'booking' ? `Order result: ${e.label}` : 'Order result' });
    return <Breadcrumbs items={items} />;
  }
  const items: Crumb[] = [{ label: 'Home', to: '/' }, { label: svc.label, to: svc.path }];
  if (results) items.push({ label: e ? `Results: ${e.label}` : 'Results' });
  return <Breadcrumbs items={items} />;
}
