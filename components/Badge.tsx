import { View } from 'react-native';
import { AppText } from './AppText';

type Tone = 'accent' | 'neutral' | 'danger';

const CONTAINER: Record<Tone, string> = {
  accent: 'bg-badgeBg',
  neutral: 'bg-surfaceAlt',
  danger: 'bg-dangerSoft',
};

const LABEL: Record<Tone, string> = {
  accent: 'text-badgeText',
  neutral: 'text-textMuted',
  danger: 'text-danger',
};

type Props = {
  label: string;
  tone?: Tone;
  className?: string;
};

/** Small rounded count/status pill — "5 Total", "12 Days", "English". */
export function Badge({ label, tone = 'accent', className = '' }: Props) {
  return (
    <View className={`px-2.5 py-1 rounded-full ${CONTAINER[tone]} ${className}`}>
      <AppText variant="caption" color={LABEL[tone]}>
        {label}
      </AppText>
    </View>
  );
}
