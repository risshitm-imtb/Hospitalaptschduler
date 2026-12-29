import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

type Toast = { id: number; text: string; kind: 'success' | 'error' };
const Ctx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(Ctx);
let next = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, set] = useState<Toast[]>([]);
  const close = (id: number) => set(l => l.filter(t => t.id !== id));
  const show = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = next++;
    set(l => [...l.slice(-2), { id, text, kind }]);
    setTimeout(() => close(id), 6000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 lg:bottom-8">
        <AnimatePresence>
          {list.map(t => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg bg-primary-deep py-2 pr-2 pl-4 text-sm text-white shadow-float">
              {t.kind === 'success' ? <CircleCheck className="size-5 shrink-0 text-accent" aria-hidden /> : <CircleAlert className="size-5 shrink-0 text-warning-soft" aria-hidden />}
              <span>{t.text}</span>
              <button onClick={() => close(t.id)} aria-label="Dismiss" className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-primary"><X className="size-4" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
