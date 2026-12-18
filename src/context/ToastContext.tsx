import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

import Toast, { ToastKind } from '@/components/Toast';

type ToastMessage = { id: number; text: string; kind: ToastKind };

type ToastContextValue = {
  showToast: (text: string, kind?: ToastKind) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

// Shows short messages such as "Post deleted" at the bottom of any screen.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, kind: ToastKind = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setMessage({ id: Date.now(), text, kind });
    timer.current = setTimeout(() => setMessage(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {message && <Toast key={message.id} text={message.text} kind={message.kind} />}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}
