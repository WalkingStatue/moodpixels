import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { ListRow } from '../../../components/ListRow';
import { SectionLabel } from '../../../components/SectionLabel';
import { IconSymbol } from '../../../components/IconSymbol';
import { useAppearance } from '../../../components/AppearanceProvider';
import { useThemeColors } from '../../../lib/theme';
import {
  THEME_PREFERENCES,
  themePreferenceDescription,
  themePreferenceLabel,
  type ThemePreference,
} from '../../../lib/appearance';
import {
  loadWeekStart,
  saveWeekStart,
  weekStartLabel,
  type WeekStart,
} from '../../../lib/weekStart';

const ICONS: Record<ThemePreference, 'smartphone' | 'sun' | 'moon'> = {
  system: 'smartphone',
  light: 'sun',
  dark: 'moon',
};

/** Sunday-first is the US convention; Monday-first is most of the world. */
const WEEK_STARTS: readonly WeekStart[] = [0, 1] as const;

export default function AppearanceScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { preference, scheme, setPreference } = useAppearance();
  const [weekStart, setWeekStart] = useState<WeekStart | null>(null);

  useEffect(() => {
    loadWeekStart().then(setWeekStart);
  }, []);

  const chooseWeekStart = (next: WeekStart) => {
    // Applied optimistically: the write is local and the grid re-reads the
    // preference when it regains focus, so waiting on storage would only make
    // the row feel unresponsive.
    setWeekStart(next);
    saveWeekStart(next).catch((e) => console.error('Could not save the week start', e));
  };

  return (
    <Screen scroll>
      <ScreenHeader title="Appearance" compact onBack={() => router.back()} />

      <View className="px-screen">
        <Card className="items-center px-5 py-6">
          <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-3">
            <IconSymbol name={scheme === 'dark' ? 'moon' : 'sun'} size={24} color={colors.accent} />
          </View>
          <AppText variant="title3">{themePreferenceLabel(preference)}</AppText>
          <AppText variant="footnote" color="text-textMuted" className="text-center mt-1.5">
            {themePreferenceDescription(preference)}
          </AppText>
        </Card>

        <SectionLabel className="mt-8">Theme</SectionLabel>
        <Card className="overflow-hidden">
          {THEME_PREFERENCES.map((option, index) => (
            <ListRow
              key={option}
              icon={ICONS[option]}
              label={themePreferenceLabel(option)}
              sublabel={themePreferenceDescription(option)}
              onPress={() => setPreference(option)}
              showChevron={false}
              trailing={
                preference === option ? (
                  <IconSymbol name="check" size={19} color={colors.accent} />
                ) : undefined
              }
              last={index === THEME_PREFERENCES.length - 1}
            />
          ))}
        </Card>

        <AppText variant="caption" color="text-textFaint" className="mt-4 px-1">
          Mood colors are your data, not part of the theme — they look the same either way, and text
          on top of them stays readable in both.
        </AppText>

        <SectionLabel className="mt-8">Calendar</SectionLabel>
        <Card className="overflow-hidden">
          {WEEK_STARTS.map((option, index) => (
            <ListRow
              key={option}
              icon="calendar"
              label={`Week starts ${weekStartLabel(option)}`}
              sublabel={
                option === 1 ? 'Monday to Sunday' : 'Sunday to Saturday'
              }
              onPress={() => chooseWeekStart(option)}
              showChevron={false}
              trailing={
                weekStart === option ? (
                  <IconSymbol name="check" size={19} color={colors.accent} />
                ) : undefined
              }
              last={index === WEEK_STARTS.length - 1}
            />
          ))}
        </Card>

        <AppText variant="caption" color="text-textFaint" className="mt-4 px-1">
          Affects the week strip and the month calendar. Your logged days do not move.
        </AppText>
      </View>
    </Screen>
  );
}
