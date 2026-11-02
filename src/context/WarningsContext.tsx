import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { SchemaWarning } from '../utils/validateAgainstSchema';

export interface WarningsCtx {
  warnings: SchemaWarning[];
  validated: boolean;
  setWarnings: (w: SchemaWarning[]) => void;
  clearWarnings: () => void;
  open: boolean;
  setOpen: (o: boolean) => void;
}
const Ctx = createContext<WarningsCtx | null>(null);

export function WarningsProvider({ children }: { children: ReactNode }) {
  const [warnings, setW] = useState<SchemaWarning[]>([]);
  const [open, setOpen] = useState(false);
  const [validated, setValidated] = useState(false);
  const setWarnings = useCallback((w: SchemaWarning[]) => { setW(w); setValidated(true); }, []);
  const clearWarnings = useCallback(() => { setW([]); setValidated(false); }, []);
  const value = useMemo(() => ({ warnings, validated, setWarnings, clearWarnings, open, setOpen }), [warnings, validated, setWarnings, clearWarnings, open]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useWarnings = (): WarningsCtx => { const c = useContext(Ctx); if (!c) throw new Error('useWarnings outside WarningsProvider'); return c; };
