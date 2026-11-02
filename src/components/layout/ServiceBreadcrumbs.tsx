import { useLocation } from 'react-router-dom';
import { serviceForPath } from '../../services/registry';
import { useHistory } from '../../context/HistoryContext';
import { Breadcrumbs, type Crumb } from '../ui';

/** Home / <Service> / [Results (<history entry label>)] driven by the route and the active history entry. */
export function ServiceBreadcrumbs() {
  const { pathname } = useLocation();
  const { get, activeId } = useHistory();
  const svc = serviceForPath(pathname);
  if (!svc) return null;
  const items: Crumb[] = [{ label: 'Home', to: '/' }, { label: svc.label, to: svc.path }];
  if (pathname.startsWith(`${svc.path}/results`)) {
    const e = activeId ? get(activeId) : undefined;
    items.push({ label: e ? `Results: ${e.label}` : 'Results' });
  }
  return <Breadcrumbs items={items} />;
}
