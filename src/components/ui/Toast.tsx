import { Check, CircleAlert, Info, type LucideIcon } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { View } from 'react-native';

import { Icon, type IconTone } from './Icon';
import { Text } from './Text';

export type ToastTone = 'default' | 'success' | 'error';

interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastApi {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => undefined });

const toneIcon: Record<ToastTone, { icon: LucideIcon; tone: IconTone }> = {
  default: { icon: Info, tone: 'muted' },
  success: { icon: Check, tone: 'success' },
  error: { icon: CircleAlert, tone: 'error' },
};

export const TOAST_DURATION_MS = 3000;

/** One toast at a time, floating near the bottom, hidden after 3 seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const nextId = useRef(1);

  const show = useCallback((message: string, tone: ToastTone = 'default') => {
    setToast({ id: nextId.current++, message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <View pointerEvents="box-none" className="absolute bottom-8 left-4 right-4 items-center">
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            className="max-w-full flex-row items-center gap-2 rounded-2xl border border-default bg-surface px-4 py-3 shadow-md"
          >
            <Icon icon={toneIcon[toast.tone].icon} size={20} tone={toneIcon[toast.tone].tone} />
            <Text variant="small">{toast.message}</Text>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
