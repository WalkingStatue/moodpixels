import { View, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useRef, useMemo, useState, type ComponentRef } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql } from 'drizzle-orm';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SectionLabel } from '../../components/SectionLabel';
import { useAppearance } from '../../components/AppearanceProvider';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { IconSymbol } from '../../components/IconSymbol';
import { mixColors } from '../../lib/color';
import { Button } from '../../components/Button';
import { GridCell, DayMood } from '../../components/GridCell';
import { PeriodSelector } from '../../components/PeriodSelector';
import { DayPickerSheet, MonthPickerSheet, YearPickerSheet } from '../../components/PeriodPickers';
import { Segmented } from '../../components/Segmented';
import { PressableScale } from '../../components/PressableScale';
import { useToast } from '../../components/Toast';
import { useThemeColors } from '../../lib/theme';
import { todayStr } from '../../lib/streaks';
import { runExternalFlow } from '../../lib/appLock';
import { useWeekStart } from '../../components/useWeekStart';
import { shareCaption } from '../../lib/shareImage';
import { saveToGallery } from '../../lib/gallery';
import {
  MONTHS,
  MONTH_NAMES,
  DAYS_IN_LONGEST_MONTH,
  weekdayInitials,
  WEEKDAY_INITIALS,
  WEEKDAY_NAMES,
  describeDay,
  addDays,
  dateKey,
  daysInMonth,
  isRealDate,
  monthStartOffset,
  parseDate,
  shortDate,
  startOfWeek,
  weekDates,
  yearGridCellSize,
} from '../../lib/grid';
import { MoodFace, labelToEmotion } from '../../components/MoodFace';
import type { EmotionName } from '../../components/MoodFace';

type Scope = 'day' | 'week' | 'month' | 'year';

const SCOPES = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

/** A day's moods, in the order the user picked them. */
type DayDetail = DayMood & { label: string; emotion: string | null };

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { avatar } = useAppearance();
  const toast = useToast();
  const shareRef = useRef(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width: windowWidth } = useWindowDimensions();

  const today = todayStr();
  const now = parseDate(today);

  const [scope, setScope] = useState<Scope>('day');
  const [selectedDate, setSelectedDate] = useState(today);
  const weekStartsOn = useWeekStart();
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(today));
  const [[year, month], setMonthPeriod] = useState<[number, number]>([
    now.getFullYear(),
    now.getMonth() + 1,
  ]);
  const [yearShown, setYearShown] = useState(now.getFullYear());
  /**
   * True only while the image is being captured.
   *
   * The caption band is rendered for the capture and nothing else — the screen
   * already has its own header, and a second title on it permanently would be
   * clutter. Two frames are awaited before capturing so it has actually been
   * laid out.
   */
  const [capturing, setCapturing] = useState(false);
  const [dayPickerOpen, setDayPickerOpen] = useState(false);
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);

  const { data: entriesData } = useLiveQuery(
    db
      .select({
        date: dayEntries.date,
        loggedOrder: dayEntryMoods.loggedOrder,
        label: moodDefinitions.label,
        emotion: moodDefinitions.emotion,
        colorHex: moodDefinitions.colorHex,
      })
      .from(dayEntries)
      .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
      .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`),
  );

  const { data: notesData } = useLiveQuery(
    db
      .select({ date: dayEntries.date, note: dayEntries.note })
      .from(dayEntries)
      .orderBy(dayEntries.date),
  );

  const dayMoods = useMemo(() => {
    const map: Record<string, DayDetail[]> = {};
    for (const row of entriesData ?? []) {
      if (!row.date || !row.colorHex || !row.label) continue;
      if (!map[row.date]) map[row.date] = [];
      map[row.date].push({
        colorHex: row.colorHex,
        loggedOrder: row.loggedOrder ?? 0,
        label: row.label,
        emotion: row.emotion,
      });
    }
    for (const date in map) map[date].sort((a, b) => a.loggedOrder - b.loggedOrder);
    return map;
  }, [entriesData]);

  const noteByDate = useMemo(() => {
    const map: Record<string, string> = {};
    for (const row of notesData ?? []) {
      if (row.note && row.note.trim()) map[row.date] = row.note.trim();
    }
    return map;
  }, [notesData]);

  // The entry query is ordered by date, including days with just a note.
  const previousEntries = useMemo(
    () => notesData.filter(({ date }) => date < selectedDate && (dayMoods[date]?.length || noteByDate[date]))
      .slice(-3).reverse(),
    [notesData, selectedDate, dayMoods, noteByDate],
  );

  const hasNotes = Object.keys(noteByDate).length > 0;

  const emotionOf = (label: string, emotion: string | null): EmotionName =>
    (emotion as EmotionName | null) ?? labelToEmotion(label) ?? 'normal';

  const openDay = (date: string) => router.push(`/day/${date}`);

  /** Capture the visible period, with the caption band shown for the shot. */
  const capture = async (): Promise<string> => {
    setCapturing(true);
    try {
      // Two frames: one for React to commit the band, one for the native side
      // to lay it out. Capturing sooner catches the view without it.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      return await captureRef(shareRef, { format: 'png', quality: 1 });
    } finally {
      setCapturing(false);
    }
  };

  const share = async () => {
    try {
      const uri = await capture();
      // The share sheet backgrounds the app; runExternalFlow keeps the app lock
      // from treating the return trip as leaving.
      await runExternalFlow(() => Sharing.shareAsync(uri));
    } catch {
      toast.error('Could not share image');
    }
  };

  const saveImage = async () => {
    try {
      const result = await saveToGallery(await capture());
      if (result.status === 'saved') toast.success('Saved to your photos');
      else if (result.status === 'denied') toast.error('Photo access is off for MoodPixels');
      else {
        console.error('Could not save the image', result.error);
        toast.error('Could not save the image');
      }
    } catch {
      toast.error('Could not save the image');
    }
  };

  // ── Which dates the notes list and the header count cover ────────────────
  const scopeDates = useMemo(() => {
    if (scope === 'day') return [selectedDate];
    if (scope === 'week') return weekDates(weekAnchor, weekStartsOn);
    if (scope === 'month') {
      return Array.from({ length: daysInMonth(year, month) }, (_, i) => dateKey(year, month, i + 1));
    }
    return Object.keys(dayMoods).filter((d) => d.startsWith(`${yearShown}-`));
  }, [scope, selectedDate, weekAnchor, weekStartsOn, year, month, yearShown, dayMoods]);

  const loggedCount = scopeDates.filter((d) => dayMoods[d]?.length).length;

  /** The date the shared caption should name, for the active scope. */
  const captureReference =
    scope === 'day'
      ? selectedDate
      : scope === 'week'
        ? weekAnchor
        : scope === 'month'
          ? dateKey(year, month, 1)
          : dateKey(yearShown, 1, 1);

  const scopeNotes = useMemo(
    () =>
      scopeDates
        .filter((d) => noteByDate[d])
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 10),
    [scopeDates, noteByDate],
  );

  // ── Cell geometry per scope ──────────────────────────────────────────────
  const yearCell = yearGridCellSize(windowWidth);
  // 7 columns inside the screen padding, with a 4px gutter each side.
  const calendarCell = Math.floor((windowWidth - 40 - 24 - 7 * 8) / 7);

  const cellProps = {
    emptyColor: colors.gridEmpty,
    todayColor: colors.accent,
    borderColor: colors.border,
  };

  /** Props every GridCell needs for one date: state, styling, spoken label. */
  const cellFor = (date: string) => ({
    moods: dayMoods[date] ?? [],
    isFuture: date > today,
    isToday: date === today,
    accessibilityLabel: describeDay(
      date,
      (dayMoods[date] ?? []).map((m) => m.label),
      { isToday: date === today, isFuture: date > today, hasNote: !!noteByDate[date] },
    ),
    onPress: () => openDay(date),
    ...cellProps,
  });

  // ── Day ─────────────────────────────────────────────────────────────────
  const renderDay = () => {
    const isToday = selectedDate === today;
    const currentDate = parseDate(selectedDate);
    const moods = dayMoods[selectedDate] ?? [];
    const primary = moods[0];
    const note = noteByDate[selectedDate];

    return (
      <View className="px-screen">
        <PeriodSelector
          title={shortDate(selectedDate)}
          badge={`${isToday ? 'Today' : WEEKDAY_NAMES[currentDate.getDay()]} · ${currentDate.getFullYear()}`}
          onTitlePress={() => setDayPickerOpen(true)}
          onPrev={() => setSelectedDate((d) => addDays(d, -1))}
          onNext={() => setSelectedDate((d) => addDays(d, 1))}
          nextDisabled={selectedDate >= today}
          className="mb-4"
        />

        {!capturing && (
          <View className="flex-row mb-4 border-y border-border">
            {weekDates(selectedDate, weekStartsOn).map((date) => {
              const day = parseDate(date);
              const selected = date === selectedDate;
              const future = date > today;
              const dateMoods = dayMoods[date] ?? [];
              return (
                <PressableScale
                  key={date}
                  onPress={() => setSelectedDate(date)}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: future }}
                  accessibilityLabel={describeDay(date, dateMoods.map((m) => m.label), {
                    isToday: date === today, isFuture: future, hasNote: !!noteByDate[date],
                  })}
                  containerClassName="flex-1"
                  className={`items-center py-2 gap-1 ${future ? 'opacity-50' : ''} ${selected ? 'bg-accentSoft' : ''}`}
                >
                  <AppText variant="caption" color="text-textMuted">{WEEKDAY_INITIALS[day.getDay()]}</AppText>
                  <AppText variant="callout" color={selected ? 'text-accent' : 'text-text'}>{day.getDate()}</AppText>
                  <View className="flex-row overflow-hidden rounded-sm" style={{ width: 22, height: 5, backgroundColor: future ? 'transparent' : colors.gridEmpty }}>
                    {dateMoods.slice(0, 4).map((mood) => (
                      <View key={mood.loggedOrder} className="flex-1" style={{ backgroundColor: mood.colorHex }} />
                    ))}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}
        <Card className="overflow-hidden">
          {primary ? (
            <View className="p-5 gap-4" style={{ backgroundColor: mixColors(colors.surface, primary.colorHex, 0.14) }}>
              <View className="flex-row items-center gap-4">
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <MoodFace emotion={emotionOf(primary.label, primary.emotion)} color={primary.colorHex} size={72} />
                </View>
                <View className="flex-1">
                  <AppText variant="caption" color="text-textMuted">Main mood</AppText>
                  <AppText variant="title1">{primary.label}</AppText>
                </View>
              </View>
              {moods.length > 1 && (
                <View className="flex-row flex-wrap gap-2">
                  {moods.slice(1).map((mood) => (
                    <View key={mood.loggedOrder} className="max-w-full flex-row items-center gap-1.5 bg-surface rounded-lg px-2 py-1">
                      <MoodFace emotion={emotionOf(mood.label, mood.emotion)} color={mood.colorHex} size={24} />
                      <AppText variant="footnote" className="shrink">{mood.label}</AppText>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : !note || capturing ? (
            <View className="flex-row items-center gap-4 px-5 pt-5 pb-3">
              <AppText variant="title2" className="flex-1">{isToday ? 'How was your day?' : 'How did this day feel?'}</AppText>
              {!capturing && (
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <MoodFace emotion={avatar} size={64} />
                </View>
              )}
            </View>
          ) : null}
          {note && (!capturing || primary) ? (
            <View className="px-5 pt-4 pb-2">
              <AppText variant="caption" color="text-textMuted" className="mb-1">Journal note</AppText>
              <AppText variant="body">{note}</AppText>
            </View>
          ) : null}
          {!capturing && (
            <View className="px-5 pt-3 pb-5">
              <Button
                title={primary || note ? 'Edit entry' : isToday ? 'Log today' : 'Log this day'}
                leftIcon="edit-2"
                variant={primary || note ? 'secondary' : 'primary'}
                fullWidth
                adaptiveHeight
                onPress={() => openDay(selectedDate)}
              />
            </View>
          )}
        </Card>
      </View>
    );
  };

  // ── Week ────────────────────────────────────────────────────────────────
  const renderWeek = () => {
    const dates = weekDates(weekAnchor, weekStartsOn);
    const rangeLabel = `${shortDate(dates[0])} – ${shortDate(dates[6])}`;
    const atCurrentWeek = dates[0] >= startOfWeek(today, weekStartsOn);

    return (
      <View className="px-screen">
        <PeriodSelector
          title={atCurrentWeek ? 'This week' : 'Week of'}
          badge={rangeLabel}
          onTitlePress={() => setWeekPickerOpen(true)}
          onPrev={() => setWeekAnchor((w) => addDays(startOfWeek(w, weekStartsOn), -7))}
          onNext={() => setWeekAnchor((w) => addDays(startOfWeek(w, weekStartsOn), 7))}
          nextDisabled={atCurrentWeek}
          className="mb-4"
        />

        <Card className="px-3 py-4">
          <View className="flex-row justify-between">
            {dates.map((date) => (
              // A plain View, not a Pressable: GridCell is already touchable and
              // nesting two of them makes Android fire both.
              <View key={date} className="items-center">
                <AppText variant="caption" color="text-textFaint">
                  {/* This date's OWN initial — not a rotated header column. */}
                  {WEEKDAY_INITIALS[parseDate(date).getDay()]}
                </AppText>
                <AppText
                  variant="caption"
                  weight={date === today ? 'bold' : 'medium'}
                  color={date === today ? 'text-accent' : 'text-textMuted'}
                  className="mb-1.5"
                >
                  {parseDate(date).getDate()}
                </AppText>
                <GridCell size={calendarCell} radius={5} {...cellFor(date)} />
              </View>
            ))}
          </View>
        </Card>
      </View>
    );
  };

  // ── Month ───────────────────────────────────────────────────────────────
  const renderMonth = () => {
    const offset = monthStartOffset(year, month, weekStartsOn);
    const total = daysInMonth(year, month);
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

    return (
      <View className="px-screen">
        <PeriodSelector
          title={MONTH_NAMES[month - 1]}
          badge={`${year}`}
          onTitlePress={() => setMonthPickerOpen(true)}
          onPrev={() => setMonthPeriod(shiftMonth(year, month, -1))}
          onNext={() => setMonthPeriod(shiftMonth(year, month, 1))}
          nextDisabled={isCurrentMonth}
          className="mb-4"
        />

        <Card className="px-3 py-4">
          <View className="flex-row mb-2">
            {weekdayInitials(weekStartsOn).map((initial, i) => (
              <View key={i} className="flex-1 items-center">
                <AppText variant="caption" color="text-textFaint">
                  {initial}
                </AppText>
              </View>
            ))}
          </View>

          {Array.from({ length: Math.ceil((offset + total) / 7) }, (_, week) => (
            <View key={week} className="flex-row mb-1.5">
              {Array.from({ length: 7 }, (_, column) => {
                const day = week * 7 + column - offset + 1;
                return (
                  <View key={column} className="flex-1 items-center">
                    {day >= 1 && day <= total && (
                      <GridCell size={calendarCell} radius={10} {...cellFor(dateKey(year, month, day))} />
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </Card>
      </View>
    );
  };

  // ── Year ────────────────────────────────────────────────────────────────
  const renderYear = () => (
    <>
      <View className="px-screen">
        <PeriodSelector
          title={`${yearShown}`}
          badge={`${loggedCount} logged`}
          onTitlePress={() => setYearPickerOpen(true)}
          onPrev={() => setYearShown((y) => y - 1)}
          onNext={() => setYearShown((y) => y + 1)}
          nextDisabled={yearShown >= now.getFullYear()}
          className="mb-4"
        />
      </View>

      <View className="bg-background px-screen pb-2">
        {/* Month header row — the leading spacer matches the day-number gutter. */}
        <View className="flex-row mb-1.5">
          <View style={{ width: yearCell * 1.6 }} />
          {MONTHS.map((m) => (
            <AppText
              key={`h-${m}`}
              variant="caption"
              color="text-textFaint"
              className="text-center"
              style={{ width: yearCell + 2 }}
            >
              {m}
            </AppText>
          ))}
        </View>

        {Array.from({ length: DAYS_IN_LONGEST_MONTH }, (_, i) => i + 1).map((day) => (
          <View key={`r-${day}`} className="flex-row mb-1 items-center">
            <AppText
              variant="caption"
              color="text-textFaint"
              className="text-right pr-2"
              style={{ width: yearCell * 1.6 }}
            >
              {day}
            </AppText>

            {MONTHS.map((m) => {
              if (!isRealDate(yearShown, m, day)) {
                return <View key={`${m}-${day}`} style={{ width: yearCell, height: yearCell, marginHorizontal: 1 }} />;
              }
              const date = dateKey(yearShown, m, day);
              return <GridCell key={date} size={yearCell} animatePress={false} {...cellFor(date)} />;
            })}
          </View>
        ))}
      </View>
    </>
  );

  return (
    <Screen>
      <ScreenHeader
        title="Journal"
        action={{ icon: 'share', onPress: share, a11yLabel: 'Share this view as an image' }}
        secondaryAction={{ icon: 'download', onPress: saveImage, a11yLabel: 'Save image to photos' }}
      />

      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View className="px-screen mt-1 mb-6">
          <Segmented options={SCOPES} value={scope} onChange={setScope} />
        </View>

        {/* Only the period view is captured when sharing. */}
        <View ref={shareRef} collapsable={false} className="bg-background">
          {capturing ? <ShareCaption scope={scope} reference={captureReference} count={loggedCount} /> : null}
          {scope === 'day'
            ? renderDay()
            : scope === 'week'
              ? renderWeek()
              : scope === 'month'
                ? renderMonth()
                : renderYear()}
        </View>

        {scope === 'day' ? (
          <View className="px-screen">
            {previousEntries.length > 0 && (
              <View className="mt-6">
                <SectionLabel>Earlier entries</SectionLabel>
                {previousEntries.map(({ date }) => {
                  const day = parseDate(date);
                  const labels = dayMoods[date]?.map((mood) => mood.label).join(', ');
                  return (
                    <PressableScale
                      key={date}
                      accessibilityRole="button"
                      accessibilityLabel={`Read entry for ${day.toLocaleDateString(undefined, { dateStyle: 'full' })}`}
                      onPress={() => {
                        setSelectedDate(date);
                        scrollRef.current?.scrollTo({ y: 0, animated: false });
                      }}
                      className="flex-row items-center gap-3 py-3 border-t border-border"
                    >
                      <View className="items-center min-w-12">
                        <AppText variant="title2">{day.getDate()}</AppText>
                        <AppText variant="caption" color="text-textMuted">
                          {MONTH_NAMES[day.getMonth()]}{day.getFullYear() !== now.getFullYear() ? ` ’${date.slice(2, 4)}` : ''}
                        </AppText>
                      </View>
                      <View className="flex-1 gap-1">
                        {labels ? <AppText variant="callout" numberOfLines={2}>{labels}</AppText> : null}
                        {noteByDate[date] ? <AppText variant="body" color="text-textMuted" numberOfLines={2}>{noteByDate[date]}</AppText> : null}
                      </View>
                      <IconSymbol name="chevron-right" size={18} color={colors.textMuted} />
                    </PressableScale>
                  );
                })}
              </View>
            )}
            {hasNotes && (
              <View className="mt-3">
                <Button title="Search all notes" leftIcon="search" variant="ghost" adaptiveHeight onPress={() => router.push('/notes')} />
              </View>
            )}
          </View>
        ) : <View className="px-screen">
          <View className="flex-row items-end justify-between">
            <SectionLabel className="mt-8">Notes</SectionLabel>
            {hasNotes ? (
              <PressableScale
                onPress={() => router.push('/notes')}
                haptic
                activeScale={0.96}
                accessibilityRole="button"
                accessibilityLabel="Search all notes"
                className="flex-row items-center pb-1.5"
              >
                <AppText variant="caption" color="text-accent">
                  Search all
                </AppText>
              </PressableScale>
            ) : null}
          </View>
          {scopeNotes.length === 0 ? (
            <Card className="px-4 py-5">
              <AppText variant="footnote" color="text-textMuted" className="text-center">
                No notes in this period yet.
              </AppText>
            </Card>
          ) : (
            scopeNotes.map((date) => {
              const moods = dayMoods[date] ?? [];
              return (
                <PressableScale key={date} onPress={() => openDay(date)} haptic activeScale={0.99} className="mb-2.5">
                  <Card className="px-4 py-3.5 flex-row items-center">
                    {moods.length > 0 ? (
                      <MoodFace
                        emotion={emotionOf(moods[0].label, moods[0].emotion)}
                        color={moods[0].colorHex}
                        size={34}
                      />
                    ) : null}
                    <View className="flex-1 ml-3">
                      <AppText variant="caption" color="text-textMuted">
                        {shortDate(date)}
                        {moods.length > 0 ? ` · ${moods.map((m) => m.label).join(', ')}` : ''}
                      </AppText>
                      <AppText variant="body" className="mt-0.5" numberOfLines={2}>
                        {noteByDate[date]}
                      </AppText>
                    </View>
                  </Card>
                </PressableScale>
              );
            })
          )}
        </View>}
      </ScrollView>

      <DayPickerSheet
        visible={dayPickerOpen}
        value={selectedDate}
        maxDate={today}
        weekStart={weekStartsOn}
        onSelect={setSelectedDate}
        onClose={() => setDayPickerOpen(false)}
      />
      <DayPickerSheet
        visible={weekPickerOpen}
        value={
          weekDates(weekAnchor, weekStartsOn).includes(today)
            ? today
            : startOfWeek(weekAnchor, weekStartsOn)
        }
        maxDate={today}
        weekStart={weekStartsOn}
        onSelect={(date) => setWeekAnchor(startOfWeek(date, weekStartsOn))}
        onClose={() => setWeekPickerOpen(false)}
      />
      <MonthPickerSheet
        visible={monthPickerOpen}
        year={year}
        month={month}
        maxDate={today}
        onSelect={(y, m) => setMonthPeriod([y, m])}
        onClose={() => setMonthPickerOpen(false)}
      />
      <YearPickerSheet
        visible={yearPickerOpen}
        year={yearShown}
        maxYear={now.getFullYear()}
        onSelect={setYearShown}
        onClose={() => setYearPickerOpen(false)}
      />
    </Screen>
  );
}

/**
 * Title band added to the shared image.
 *
 * Rendered only during capture — a grid of colours says nothing about whose
 * year it is or which one, which is fine on your own phone and meaningless
 * once it is sent to somebody.
 */
function ShareCaption({
  scope,
  reference,
  count,
}: {
  scope: Scope;
  reference: string;
  count: number;
}) {
  const { title, subtitle } = shareCaption(scope, reference, count);
  return (
    <View className="px-screen pb-3">
      <AppText variant="title3">{title}</AppText>
      <AppText variant="caption" color="text-textMuted" className="mt-0.5">
        {subtitle}
      </AppText>
    </View>
  );
}

/** Shift a year/month pair by `delta` months. */
function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const zero = year * 12 + (month - 1) + delta;
  return [Math.floor(zero / 12), (zero % 12) + 1];
}
