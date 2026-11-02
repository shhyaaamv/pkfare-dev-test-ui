import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface ResponseModifiedCtx {
  /** True while the user-edited raw response differs from the one returned by the server. */
  modified: boolean;
  setModified: (m: boolean) => void;
}
const Ctx = createContext<ResponseModifiedCtx | null>(null);

export function ResponseModifiedProvider({ children }: { children: ReactNode }) {
  const [modified, setModified] = useState(false);
  const value = useMemo(() => ({ modified, setModified }), [modified]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useResponseModified = (): ResponseModifiedCtx => { const c = useContext(Ctx); if (!c) throw new Error('useResponseModified outside ResponseModifiedProvider'); return c; };
