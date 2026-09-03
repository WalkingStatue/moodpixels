import { Modal, Pressable, View } from 'react-native';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText';
import { Button } from './Button';
import { PeriodSelector } from './PeriodSelector';
import { PressableScale } from './PressableScale';
import { useThemeColors } from '../lib/theme';
import {
  MONTH_NAMES,
  weekdayInitials,
  DEFAULT_WEEK_START,
  type WeekStart,
  dateKey,
  daysInMonth,
  monthStartOffset,
  parseDate,
} from '../lib/grid';

function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const zero = year * 12 + (month - 1) + delta;
  return [Math.floor(zero / 12), (zero % 12) + 1];
}

function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end bg-shadow/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss" />
        <View
          className="bg-surface rounded-t-3xl px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 20) }}
        >
          <View className="w-10 h-1 rounded-full bg-border self-center mb-4" />
          {children}
        </View>
      </View>
    </Modal>
  );
}

type DayPickerProps = {
  visible: boolean;
  value: string;
  maxDate: string;
  onSelect: (date: string) => void;
  onClose: () => void;
  /** First day of the week; matches the grid so the two calendars agree. */
  weekStart?: WeekStart;
};

/** Calendar sheet for jumping to any past (or current) day. */
export function DayPickerSheet({
  visible,
  value,
  maxDate,
  onSelect,
  onClose,
  weekStart = DEFAULT_WEEK_START,
}: DayPickerProps) {
  const colors = useThemeColors();
  const parsed = parseDate(value);
  const [[year, month], setMonth] = useState<[number, number]>([parsed.getFullYear(), parsed.getMonth() + 1]);

  /*
   * Resets the sheet's internal navigation to the current value each time it
   * opens, so reopening the picker does not resume wherever you last browsed.
   *
   * react-hooks/set-state-in-effect is right in principle — the idiomatic fix
   * is to remount the sheet body with a `key` so its useState initialisers
   * (which already derive from these props) run again, making the effect
   * unnecessary. That is a structural change to a mounted-but-hidden sheet
   * whose open/close animation depends on staying mounted, so it needs device
   * verification. Tracked as TODO.md H6.
   */
  useEffect(() => {
    if (!visible) return;
    const d = parseDate(value);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMonth([d.getFullYear(), d.getMonth() + 1]);
  }, [visible, value]);

  const max = parseDate(maxDate);
  const maxYear = max.getFullYear();
  const maxMonth = max.getMonth() + 1;
  const isCurrentMonth = year === maxYear && month === maxMonth;
  const offset = monthStartOffset(year, month, weekStart);
  const total = daysInMonth(year, month);
  const colWidth = `${100 / 7}%` as const;

  return (
    <Sheet visible={visible} onClose={onClose}>
      <PeriodSelector
        title={MONTH_NAMES[month - 1]}
        badge={`${year}`}
        onPrev={() => setMonth((p) => shiftMonth(p[0], p[1], -1))}
        onNext={() => setMonth((p) => shiftMonth(p[0], p[1], 1))}
        nextDisabled={isCurrentMonth}
        className="mb-3"
      />

      <View className="flex-row mb-2">
        {weekdayInitials(weekStart).map((initial, i) => (
          <View key={`${initial}-${i}`} style={{ width: colWidth }} className="items-center">
            <AppText variant="caption" color="text-textFaint">
              {initial}
            </AppText>
          </View>
        ))}
      </View>

      <View className="flex-row flex-wrap mb-4">
        {Array.from({ length: offset }, (_, i) => (
          <View key={`pad-${i}`} style={{ width: colWidth, aspectRatio: 1 }} />
        ))}
        {Array.from({ length: total }, (_, i) => i + 1).map((day) => {
          const date = dateKey(year, month, day);
          const disabled = date > maxDate;
          const selected = date === value;
          const isToday = date === maxDate;
          return (
            <View key={date} style={{ width: colWidth, aspectRatio: 1 }} className="items-center justify-center">
              <PressableScale
                onPress={() => {
                  if (disabled) return;
                  onSelect(date);
                  onClose();
                }}
                disabled={disabled}
                haptic
                activeScale={0.92}
                containerClassName="w-full h-full"
                className="flex-1 items-center justify-center rounded-full"
                style={{
                  backgroundColor: selected ? colors.accent : 'transparent',
                  opacity: disabled ? 0.35 : 1,
                }}
              >
                <AppText
                  variant="footnote"
                  weight={selected || isToday ? 'semibold' : 'medium'}
                  color={selected ? 'text-accentContrast' : isToday ? 'text-accent' : 'text-text'}
                >
                  {day}
                </AppText>
              </PressableScale>
            </View>
          );
        })}
      </View>

      {value !== maxDate ? (
        <Button
          title="Jump to today"
          variant="secondary"
          fullWidth
          onPress={() => {
            onSelect(maxDate);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

type MonthPickerProps = {
  visible: boolean;
  year: number;
  month: number;
  maxDate: string;
  onSelect: (year: number, month: number) => void;
  onClose: () => void;
};

/** Year + 12-month grid for jumping to any past (or current) month. */
export function MonthPickerSheet({ visible, year, month, maxDate, onSelect, onClose }: MonthPickerProps) {
  const colors = useThemeColors();
  const max = parseDate(maxDate);
  const maxYear = max.getFullYear();
  const maxMonth = max.getMonth() + 1;
  const [shownYear, setShownYear] = useState(year);

  /*
   * Resets the sheet's internal navigation to the current value each time it
   * opens, so reopening the picker does not resume wherever you last browsed.
   *
   * react-hooks/set-state-in-effect is right in principle — the idiomatic fix
   * is to remount the sheet body with a `key` so its useState initialisers
   * (which already derive from these props) run again, making the effect
   * unnecessary. That is a structural change to a mounted-but-hidden sheet
   * whose open/close animation depends on staying mounted, so it needs device
   * verification. Tracked as TODO.md H6.
   */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setShownYear(year);
  }, [visible, year]);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <PeriodSelector
        title={`${shownYear}`}
        onPrev={() => setShownYear((y) => y - 1)}
        onNext={() => setShownYear((y) => y + 1)}
        nextDisabled={shownYear >= maxYear}
        className="mb-4"
      />

      <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
        {MONTH_NAMES.map((name, i) => {
          const m = i + 1;
          const disabled = shownYear > maxYear || (shownYear === maxYear && m > maxMonth);
          const selected = shownYear === year && m === month;
          return (
            <PressableScale
              key={name}
              onPress={() => {
                if (disabled) return;
                onSelect(shownYear, m);
                onClose();
              }}
              disabled={disabled}
              haptic
              activeScale={0.96}
              containerClassName="w-[31%]"
              className="items-center justify-center rounded-xl py-3.5"
              style={{
                backgroundColor: selected ? colors.accent : colors.surfaceAlt,
                opacity: disabled ? 0.4 : 1,
              }}
            >
              <AppText
                variant="footnote"
                weight={selected ? 'semibold' : 'medium'}
                color={selected ? 'text-accentContrast' : 'text-text'}
              >
                {name}
              </AppText>
            </PressableScale>
          );
        })}
      </View>

      {year !== maxYear || month !== maxMonth ? (
        <Button
          title="Jump to this month"
          variant="secondary"
          fullWidth
          onPress={() => {
            onSelect(maxYear, maxMonth);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

type YearPickerProps = {
  visible: boolean;
  year: number;
  maxYear: number;
  onSelect: (year: number) => void;
  onClose: () => void;
};

const YEAR_SPAN = 12;

/** 12-year grid for jumping to any past (or current) year. */
export function YearPickerSheet({ visible, year, maxYear, onSelect, onClose }: YearPickerProps) {
  const colors = useThemeColors();
  const [spanEnd, setSpanEnd] = useState(maxYear);

  /*
   * Resets the sheet's internal navigation to the current value each time it
   * opens, so reopening the picker does not resume wherever you last browsed.
   *
   * react-hooks/set-state-in-effect is right in principle — the idiomatic fix
   * is to remount the sheet body with a `key` so its useState initialisers
   * (which already derive from these props) run again, making the effect
   * unnecessary. That is a structural change to a mounted-but-hidden sheet
   * whose open/close animation depends on staying mounted, so it needs device
   * verification. Tracked as TODO.md H6.
   */
  useEffect(() => {
    if (!visible) return;
    const aligned = Math.min(maxYear, Math.ceil(year / YEAR_SPAN) * YEAR_SPAN);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSpanEnd(Math.max(year, aligned > maxYear ? maxYear : aligned));
  }, [visible, year, maxYear]);

  const spanStart = spanEnd - (YEAR_SPAN - 1);
  const years = Array.from({ length: YEAR_SPAN }, (_, i) => spanStart + i);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <PeriodSelector
        title={`${spanStart}–${spanEnd}`}
        onPrev={() => setSpanEnd((end) => end - YEAR_SPAN)}
        onNext={() => setSpanEnd((end) => Math.min(maxYear, end + YEAR_SPAN))}
        nextDisabled={spanEnd >= maxYear}
        className="mb-4"
      />

      <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
        {years.map((y) => {
          const disabled = y > maxYear;
          const selected = y === year;
          return (
            <PressableScale
              key={y}
              onPress={() => {
                if (disabled) return;
                onSelect(y);
                onClose();
              }}
              disabled={disabled}
              haptic
              activeScale={0.96}
              containerClassName="w-[31%]"
              className="items-center justify-center rounded-xl py-3.5"
              style={{
                backgroundColor: selected ? colors.accent : colors.surfaceAlt,
                opacity: disabled ? 0.4 : 1,
              }}
            >
              <AppText
                variant="footnote"
                weight={selected ? 'semibold' : 'medium'}
                color={selected ? 'text-accentContrast' : 'text-text'}
              >
                {y}
              </AppText>
            </PressableScale>
          );
        })}
      </View>

      {year !== maxYear ? (
        <Button
          title="Jump to this year"
          variant="secondary"
          fullWidth
          onPress={() => {
            onSelect(maxYear);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}
