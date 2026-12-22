import { useCallback, useEffect, useRef, useState } from 'react';

interface ToastOptions { body: string; uniqueID?: string; autoHideDuration?: number }
type Listener = (toast: { body: string; key: number; duration: number } | null) => void;
const listeners = new Set<Listener>();
let next = 0;

/**
 * A short confirmation above the dialog footer. Astryx Toast mounts permanent document-wide
 * live regions, which would add a second, empty alert next to SC's own error messages.
 */
export function useToast() {
  return useCallback(({ body, autoHideDuration = 3000 }: ToastOptions) => {
    const toast = { body, key: ++next, duration: autoHideDuration };
    listeners.forEach(listener => listener(toast));
  }, []);
}

export function ToastHost() {
  const [toast, setToast] = useState<{ body: string; key: number; duration: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const listener: Listener = value => { setToast(value); };
    listeners.add(listener);
    return () => { listeners.delete(listener); clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    clearTimeout(timer.current);
    if (toast) timer.current = setTimeout(() => setToast(null), toast.duration);
  }, [toast]);
  // Rendered inside the themed dialog so it uses the dialog's Astryx tokens.
  return <p className="sc-toast-region" role="status" aria-live="polite">
    {toast && <span key={toast.key} className="sc-toast">{toast.body}</span>}
  </p>;
}
