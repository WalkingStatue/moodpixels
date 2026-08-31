import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type ToastType = 'success' | 'error' | 'info';
type ToastItem = { id: number; type: ToastType; message: string };

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}

const ICON: Record<ToastType, IconName> = {
  success: 'check-circle',
  error: 'alert-circle',
  info: 'info',
};

function ToastView({ toast }: { toast: ToastItem }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const tint =
    toast.type === 'success' ? colors.success : toast.type === 'error' ? colors.danger : colors.accent;

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(18)}
      exiting={FadeOutUp.duration(200)}
      pointerEvents="none"
      style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16 }}
    >
      <View className="flex-row items-center bg-surface border border-border rounded-lg px-4 py-3 shadow-lg shadow-black/20">
        <IconSymbol name={ICON[toast.type]} size={18} color={tint} />
        <Text className="ml-2.5 flex-1 text-footnote font-medium text-text">{toast.message}</Text>
      </View>
    </Animated.View>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((type: ToastType, message: string) => {
    setToast({ id: Date.now(), type, message });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2500);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => show('success', m),
      error: (m) => show('error', m),
      info: (m) => show('info', m),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} /> : null}
    </ToastContext.Provider>
  );
}
