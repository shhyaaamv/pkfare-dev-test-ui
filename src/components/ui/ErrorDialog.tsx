import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { WarningIcon } from '../../assets/icons';
import type { HttpExchange } from '../../api/httpClient';
import s from './ui.module.css';

interface ErrorInfo { title: string; message: string; request?: HttpExchange['request'] }
type Show = (title: string, message: string, request?: HttpExchange['request']) => void;
const Ctx = createContext<Show>(() => {});

/** App-wide error popup for failed requests (server unreachable, network error), shown over the current page. */
export function ErrorDialogProvider({ children }: { children: ReactNode }) {
  const [err, setErr] = useState<ErrorInfo | null>(null);
  const show = useCallback<Show>((title, message, request) => setErr({ title, message, request }), []);
  const close = useCallback(() => setErr(null), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <Modal open={!!err} onClose={close} className={s.errDialog} title={<span className={s.errDialogTitle}><WarningIcon size={18} />{err?.title}</span>}>
        {err && <div className={s.errDialogBody} role="alert">
          <p className={s.errDialogMsg}>{err.message}</p>
          {err.request && <code className={s.errDialogReq}>{err.request.method} {err.request.url}</code>}
          <div className={s.errDialogActions}><Button size="sm" onClick={close} autoFocus>OK</Button></div>
        </div>}
      </Modal>
    </Ctx.Provider>
  );
}
/** const showError = useErrorDialog(); showError('Search failed', ex.error, ex.request) */
export const useErrorDialog = () => useContext(Ctx);
