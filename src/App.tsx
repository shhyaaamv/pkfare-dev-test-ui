import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout';
import { SearchPage } from './features/search/SearchPage';
import { SearchResultsPage } from './features/search/SearchResultsPage';
import { PricingPage } from './features/pricing/PricingPage';
import { BookingPage } from './features/booking/BookingPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<SearchPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="search/results" element={<SearchResultsPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="booking" element={<BookingPage />} />
        <Route path="*" element={<SearchPage />} />
      </Route>
    </Routes>
  );
}
