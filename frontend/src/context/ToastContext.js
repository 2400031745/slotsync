import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: CheckCircle2,
    classes: 'border-emerald-200 bg-white text-slate-800',
    iconColor: 'text-emerald-500',
  },
  error: {
    icon: AlertCircle,
    classes: 'border-red-200 bg-white text-slate-800',
    iconColor: 'text-red-500',
  },
  warning: {
    icon: AlertCircle,
    classes: 'border-amber-200 bg-white text-slate-800',
    iconColor: 'text-amber-500',
  },
  info: {
    icon: Info,
    classes: 'border-indigo-200 bg-white text-slate-800',
    iconColor: 'text-brand-primary',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 4200) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => remove(id), duration);
    }
  }, [remove]);

  const toast = {
    success: (m) => showToast(m, 'success'),
    error: (m) => showToast(m, 'error', 5500),
    warning: (m) => showToast(m, 'warning', 4800),
    info: (m) => showToast(m, 'info'),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((item) => {
            const cfg = STYLES[item.type] || STYLES.info;
            const Icon = cfg.icon;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-lg ${cfg.classes}`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cfg.iconColor}`} />
                <p className="flex-1 text-sm font-medium leading-snug">{item.message}</p>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  className="rounded-lg p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
