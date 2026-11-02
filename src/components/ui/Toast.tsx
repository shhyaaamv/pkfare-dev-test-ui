import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import s from './ui.module.css';

interface ToastItem { id: number; text: string; tone: 'info' | 'success' | 'error' }
const Ctx = createContext<(text: string, tone?: ToastItem['tone']) => void>(() => {});
let n = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((text: string, tone: ToastItem['tone'] = 'info') => {
    const id = ++n;
    setItems((p) => [...p, { id, text, tone }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className={s.toasts} aria-live="polite">{items.map((t) => <div key={t.id} className={s.toast}>{t.text}</div>)}</div>
    </Ctx.Provider>
  );
}
/** const toast = useToast(); toast('Saved', 'success') */
export const useToast = () => useContext(Ctx);
