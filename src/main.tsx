import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';
import { App } from './App';
import { ThemeProvider, SettingsProvider, WarningsProvider, HistoryProvider, ResponseModifiedProvider } from './context';
import { ErrorDialogProvider, ToastProvider } from './components/ui';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider><SettingsProvider><WarningsProvider><ResponseModifiedProvider><HistoryProvider><ToastProvider><ErrorDialogProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /></BrowserRouter>
    </ErrorDialogProvider></ToastProvider></HistoryProvider></ResponseModifiedProvider></WarningsProvider></SettingsProvider></ThemeProvider>
  </React.StrictMode>,
);
