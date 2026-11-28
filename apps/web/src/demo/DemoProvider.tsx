import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import { initialState } from './seed';
import {
  applyDemoAction,
  type DemoAction,
} from '../../../../packages/shared/src/saas/commands';
import {
  DEMO_NOW,
  type DemoState,
} from '../../../../packages/shared/src/saas/model';
const KEY = 'takaflow.saas-demo.v1';
const Context = createContext<{
  state: DemoState;
  act: (action: DemoAction) => string | null;
} | null>(null);
function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DemoState;
      if (s.version === 1 && Array.isArray(s.users) && Array.isArray(s.audits))
        return s;
    }
  } catch {
    /* A fresh fixture is safe when browser storage is unavailable. */
  }
  return initialState();
}
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(load);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === KEY) setState(load());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const act = (action: DemoAction): string | null => {
    try {
      const next = applyDemoAction(
        state,
        action,
        DEMO_NOW,
        crypto.randomUUID(),
      );
      localStorage.setItem(KEY, JSON.stringify(next));
      setState(next);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'UNKNOWN_ERROR';
    }
  };
  return <Context.Provider value={{ state, act }}>{children}</Context.Provider>;
}
export function useDemo() {
  const context = useContext(Context);
  if (!context) throw new Error('DemoProvider required');
  return context;
}
