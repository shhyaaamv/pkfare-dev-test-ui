import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout';
import { SearchPage } from './features/search/SearchPage';
import { SearchResultsPage } from './features/search/SearchResultsPage';
import { PricingPage } from './features/pricing/PricingPage';
import { PricingResultsPage } from './features/pricing/PricingResultsPage';
import { BookingPage } from './features/booking/BookingPage';
import { BookingResultsPage } from './features/booking/BookingResultsPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<SearchPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="search/results" element={<SearchResultsPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="pricing/results" element={<PricingResultsPage />} />
        <Route path="booking" element={<BookingPage />} />
        <Route path="booking/results" element={<BookingResultsPage />} />
        <Route path="*" element={<SearchPage />} />
      </Route>
    </Routes>
  );
}
