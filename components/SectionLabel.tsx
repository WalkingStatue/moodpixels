import { AppText } from './AppText';

/**
 * Uppercase muted group label. Vertical rhythm is the caller's job — pass
 * `className="mt-8 mb-3"` (or whatever the layout needs) at the call site.
 */
export function SectionLabel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AppText variant="label" color="text-textMuted" className={`mb-3 ${className}`}>
      {children}
    </AppText>
  );
}
