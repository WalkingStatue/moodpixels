import 'react-native-get-random-values';
import { View, ScrollView, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import ColorPicker, { Panel1, Swatches, Preview, HueSlider } from 'reanimated-color-picker';
import { db } from '../../../../db/db';
import { moodDefinitions } from '../../../../db/schema';
import { Screen } from '../../../../components/Screen';
import { ScreenHeader } from '../../../../components/ScreenHeader';
import { AppText } from '../../../../components/AppText';
import { Card } from '../../../../components/Card';
import { Button } from '../../../../components/Button';
import { SectionLabel } from '../../../../components/SectionLabel';
import { PressableScale } from '../../../../components/PressableScale';
import { useToast } from '../../../../components/Toast';
import { useThemeColors } from '../../../../lib/theme';
import { MoodFace, emotionMap, moodColors, labelToEmotion } from '../../../../components/MoodFace';
import type { EmotionName } from '../../../../components/MoodFace';
import { Segmented } from '../../../../components/Segmented';
import { VALENCE_MAX, VALENCE_MIN, valenceLabel } from '../../../../lib/valence';
import { defaultValenceForEmotion } from '../../../../db/seedRules';

/** The valence scale as a segmented control, pleasant on the right. */
const VALENCE_OPTIONS = Array.from({ length: VALENCE_MAX - VALENCE_MIN + 1 }, (_, i) => {
  const value = VALENCE_MIN + i;
  return { value: String(value), label: valenceLabel(value) };
});

const EMOTIONS = Object.keys(emotionMap) as EmotionName[];

export default function MoodEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  const isNew = id === 'new';
  const [loaded, setLoaded] = useState(isNew);
  const [label, setLabel] = useState('');
  const [emotion, setEmotion] = useState<EmotionName>('good');
  const [color, setColor] = useState(moodColors.good);
  const [valence, setValence] = useState(0);

  useEffect(() => {
    if (isNew) return;
    async function load() {
      const mood = await db.select().from(moodDefinitions).where(eq(moodDefinitions.id, id)).get();
      if (mood) {
        setLabel(mood.label);
        setColor(mood.colorHex);
        setEmotion((mood.emotion as EmotionName | null) ?? labelToEmotion(mood.label) ?? 'good');
        setValence(mood.valence);
      }
      setLoaded(true);
    }
    load();
  }, [id, isNew]);

  /**
   * Picking a face proposes its palette color AND its valence — until the user
   * overrides either. A new mood otherwise defaults to neutral and would sit
   * invisibly outside every trend.
   */
  const pickEmotion = (next: EmotionName) => {
    const suggested = defaultValenceForEmotion(next);
    if (color === moodColors[emotion]) setColor(moodColors[next]);
    if (isNew && suggested !== null) setValence(suggested);
    setEmotion(next);
  };

  const save = async () => {
    if (!label.trim()) {
      toast.error('Give your mood a name');
      return;
    }
    try {
      if (isNew) {
        const count = (await db.select().from(moodDefinitions)).length;
        await db.insert(moodDefinitions).values({
          id: uuidv4(),
          label: label.trim(),
          colorHex: color,
          emotion,
          valence,
          icon: '',
          sortOrder: count,
          isDefault: false,
          isArchived: false,
        });
      } else {
        // isUserModified marks this row as the user's from now on, so
        // syncDefaultMoods() stops overwriting it when we ship a palette
        // change. Harmless on a user-created mood, which the seed never
        // touches anyway.
        await db
          .update(moodDefinitions)
          .set({ label: label.trim(), colorHex: color, emotion, valence, isUserModified: true })
          .where(eq(moodDefinitions.id, id));
      }
      toast.success('Mood saved');
      router.back();
    } catch (e) {
      console.error(e);
      toast.error('Could not save the mood');
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title={isNew ? 'New mood' : 'Edit mood'} compact onBack={() => router.back()} />

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Live preview — the whole point of the screen. */}
        <View className="items-center py-4">
          <MoodFace emotion={emotion} color={color} size={96} />
          <AppText variant="title3" className="mt-3">
            {label.trim() || 'Your mood'}
          </AppText>
        </View>

        <View className="px-screen">
          <SectionLabel className="mt-2">Name</SectionLabel>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Calm"
            placeholderTextColor={colors.textFaint}
            maxLength={24}
            className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text"
            style={{ fontFamily: 'Inter_400Regular' }}
          />

          <SectionLabel className="mt-8">How it feels</SectionLabel>
          <Segmented
            options={VALENCE_OPTIONS}
            value={String(valence)}
            onChange={(next) => setValence(Number(next))}
          />
          <AppText variant="caption" color="text-textFaint" className="mt-2">
            How PLEASANT this mood is, not how energetic. Used to compare one month with
            another — a mood left neutral counts towards nothing.
          </AppText>

          <SectionLabel className="mt-8">Face</SectionLabel>
        </View>

        <View className="px-screen">
          {/* A wrap grid, not a horizontal rail: all 27 faces are visible at
              once, so picking one does not mean scrolling blindly sideways. */}
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
            {EMOTIONS.map((e) => (
              <View key={e} style={{ width: '20%' }} className="px-1 mb-2">
                <PressableScale
                  onPress={() => pickEmotion(e)}
                  haptic
                  activeScale={0.9}
                  className={`items-center py-2 rounded-2xl border ${
                    emotion === e ? 'border-accent bg-accentSoft' : 'border-border bg-surface'
                  }`}
                >
                  <MoodFace emotion={e} size={40} color={color} />
                </PressableScale>
              </View>
            ))}
          </View>
        </View>

        <View className="px-screen">
          <SectionLabel className="mt-8">Color</SectionLabel>
          <Card className="px-4 py-4">
            {loaded ? (
              <ColorPicker style={{ width: '100%', gap: 16 }} value={color} onCompleteJS={({ hex }) => setColor(hex)}>
                <Preview hideInitialColor />
                <Panel1 />
                <HueSlider />
                <Swatches />
              </ColorPicker>
            ) : null}
          </Card>
        </View>

        <View className="h-6" />
      </ScrollView>

      <View className="px-screen pt-3 flex-row border-t border-border" style={{ gap: 12 }}>
        <View className="flex-1">
          <Button title="Cancel" variant="secondary" fullWidth onPress={() => router.back()} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth onPress={save} />
        </View>
      </View>
    </Screen>
  );
}
