import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  push: (message: string, variant?: ToastVariant, duration?: number) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

let nextToastId = 0;

/**
 * A tiny global toast queue. It is intentionally dependency-free: callers just
 * import `toast.success(...)`, and the single `<Toaster />` mounted in `App`
 * renders whatever is queued.
 */
export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (message, variant = 'success', duration = 3500) => {
    nextToastId += 1;
    const id = `toast-${nextToastId}`;
    set((state) => ({ toasts: [...state.toasts, { id, message, variant }] }));

    if (duration > 0) {
      window.setTimeout(() => get().dismiss(id), duration);
    }

    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

/** Convenience helpers so components do not import the store shape directly. */
export const toast = {
  success(message: string) {
    return useToastStore.getState().push(message, 'success');
  },
  error(message: string) {
    return useToastStore.getState().push(message, 'error');
  },
  info(message: string) {
    return useToastStore.getState().push(message, 'info');
  },
};
