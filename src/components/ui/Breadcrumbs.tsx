import { Link } from 'react-router-dom';
import s from './ui.module.css';

export interface Crumb { label: string; to?: string }
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className={s.crumbs} aria-label="Breadcrumb">
      {items.map((c, i) => (
        <span key={i}>
          {i > 0 && <span> / </span>}
          {c.to && i < items.length - 1 ? <Link to={c.to}>{c.label}</Link> : <span className={s.crumbCur}>{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}
