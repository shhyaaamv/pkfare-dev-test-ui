import type { ComponentType } from 'react';

export type ServiceStatus = 'live' | 'planned';
export interface ServiceDef {
  id: 'search' | 'pricing' | 'booking' | (string & {});
  label: string;
  description: string;
  path: string; // base route
  status: ServiceStatus;
  icon: string; // icon name; designer's src/assets/icons maps names to components
}

/** Single source of truth for the landing cards, nav and breadcrumbs. Add a service = add an entry + route. */
export const services: ServiceDef[] = [
  { id: 'search', label: 'Search', description: 'Shopping: flights and fares via Entry-Gate AirShopping', path: '/search', status: 'live', icon: 'search' },
  { id: 'pricing', label: 'Pricing (QTE)', description: 'Re-price a selected offer', path: '/pricing', status: 'planned', icon: 'pricing' },
  { id: 'booking', label: 'Booking (Order)', description: 'Create orders and receive status pushes', path: '/booking', status: 'planned', icon: 'booking' },
];

export const getService = (id: string): ServiceDef | undefined => services.find((s) => s.id === id);
export const serviceForPath = (pathname: string): ServiceDef | undefined => services.find((s) => pathname === s.path || pathname.startsWith(s.path + '/'));

/** Optional per-service page components, kept here so routes are generated from the registry. */
export type ServicePages = Record<string, { landing: ComponentType; results?: ComponentType }>;
