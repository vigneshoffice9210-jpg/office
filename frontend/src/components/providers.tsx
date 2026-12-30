"use client";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useState } from "react";
import { ApiFailure } from "./api";
import { Mark } from "./mark";

const ToastCtx = createContext<(text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 2 && !(e instanceof ApiFailure && e.status >= 400 && e.status < 500) } },
    queryCache: new QueryCache({ onError: (e) => {
      if (e instanceof ApiFailure && e.status === 401) {
        const admin = location.pathname.startsWith("/admin");
        if (admin ? location.pathname !== "/admin/login" : /^\/(app|onboarding)/.test(location.pathname)) location.assign(admin ? "/admin/login" : "/login");
      }
    } }),
  }));
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <QueryClientProvider client={client}><MotionConfig reducedMotion="user"><ToastCtx.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-[90] flex flex-col items-center gap-2 md:bottom-8">
        <AnimatePresence>{toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 24, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: .9 }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink py-3 pl-4 pr-6 text-paper"><Mark className="w-7 shrink-0" />{t.text}</motion.div>
        ))}</AnimatePresence>
      </div>
    </ToastCtx.Provider></MotionConfig></QueryClientProvider>
  );
}
