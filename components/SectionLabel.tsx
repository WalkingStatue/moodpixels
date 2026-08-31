import { Text } from 'react-native';

/** Uppercase muted group label, iOS-settings style. */
export function SectionLabel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-caption font-semibold uppercase tracking-wide text-textMuted mb-2 mt-6 ${className}`}>
      {children}
    </Text>
  );
}
