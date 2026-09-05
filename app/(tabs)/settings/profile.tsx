import { View, ScrollView, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { SectionLabel } from '../../../components/SectionLabel';
import { PressableScale } from '../../../components/PressableScale';
import { MoodFace, emotionMap } from '../../../components/MoodFace';
import type { EmotionName } from '../../../components/MoodFace';
import { useToast } from '../../../components/Toast';
import { useAppearance } from '../../../components/AppearanceProvider';
import { useThemeColors } from '../../../lib/theme';
import {
  DEFAULT_DISPLAY_NAME,
  MAX_DISPLAY_NAME_LENGTH,
  loadDisplayName,
  normalizeDisplayName,
  saveDisplayName,
} from '../../../lib/profile';

const EMOTIONS = Object.keys(emotionMap) as EmotionName[];

/** Turn `lowEnergy` into "Low energy" for the picker's caption. */
function emotionLabel(emotion: EmotionName): string {
  const spaced = emotion.replace(/([A-Z])/g, ' $1').toLowerCase().trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  /*
   * The face comes from the appearance context, not local state: it also sets
   * the app's accent colour, so picking one has to repaint every screen — and
   * this screen shows the result live rather than on save.
   */
  const { avatar: emotion, setAvatar: setEmotion } = useAppearance();
  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  /**
   * The face this screen opened with.
   *
   * Picking one applies and persists immediately — that is what makes the
   * accent repaint live — so Cancel has to put it back explicitly rather than
   * just discarding local state.
   */
  const originalEmotion = useRef<EmotionName | null>(null);

  useEffect(() => {
    if (originalEmotion.current === null) originalEmotion.current = emotion;
  }, [emotion]);

  useEffect(() => {
    loadDisplayName().then((storedName) => {
      // The default name is a placeholder, not a value — showing it in the
      // field would make every user look like they had typed "You".
      setName(storedName === DEFAULT_DISPLAY_NAME ? '' : storedName);
      setLoaded(true);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      // The face is already saved by setAvatar — only the name is pending.
      await saveDisplayName(name);
      toast.success('Profile saved');
      router.back();
    } catch (e) {
      console.error('Could not save the profile', e);
      toast.error('Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    const original = originalEmotion.current;
    if (original && original !== emotion) setEmotion(original);
    router.back();
  };

  const preview = normalizeDisplayName(name) || DEFAULT_DISPLAY_NAME;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Your profile" compact onBack={cancel} />

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Live preview — the whole point of the screen. */}
        <View className="items-center py-4">
          <MoodFace emotion={emotion} size={96} />
          <AppText variant="title3" className="mt-3" numberOfLines={1}>
            {preview}
          </AppText>
          <AppText variant="caption" color="text-textFaint" className="mt-0.5">
            {emotionLabel(emotion)}
          </AppText>
        </View>

        <View className="px-screen">
          <SectionLabel className="mt-2">Name</SectionLabel>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={DEFAULT_DISPLAY_NAME}
            placeholderTextColor={colors.textFaint}
            maxLength={MAX_DISPLAY_NAME_LENGTH}
            autoCapitalize="words"
            autoCorrect={false}
            editable={loaded}
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel="Your name"
            className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text"
            style={{ fontFamily: 'Inter_400Regular' }}
          />

          <SectionLabel className="mt-8">Face</SectionLabel>
          <AppText variant="caption" color="text-textFaint" className="mb-2">
            Also sets the app’s accent colour — buttons, tabs and highlights.
          </AppText>
        </View>

        <View className="px-screen">
          {/* A wrap grid, not a horizontal rail: all 27 faces are visible at
              once, so picking one does not mean scrolling blindly sideways.
              Matches the mood editor's picker. */}
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
            {EMOTIONS.map((option) => (
              <View key={option} style={{ width: '20%' }} className="px-1 mb-2">
                <PressableScale
                  onPress={() => setEmotion(option)}
                  haptic
                  activeScale={0.9}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: emotion === option }}
                  accessibilityLabel={emotionLabel(option)}
                  className={`items-center py-2 rounded-2xl border ${
                    emotion === option ? 'border-accent bg-accentSoft' : 'border-border bg-surface'
                  }`}
                >
                  {/* No colour override: MoodFace uses the emotion's own
                      palette colour, so the face reads as itself. */}
                  <MoodFace emotion={option} size={40} />
                </PressableScale>
              </View>
            ))}
          </View>
        </View>

        <View className="px-screen">
          <Card className="mt-4 px-4 py-3.5">
            <AppText variant="caption" color="text-textMuted">
              Your name appears here and on the Settings header; your face also tints the app. Leave
              the name blank to go back to “{DEFAULT_DISPLAY_NAME}”. Like everything else in
              MoodPixels, none of it leaves this device.
            </AppText>
          </Card>
        </View>

        <View className="h-6" />
      </ScrollView>

      <View className="px-screen pt-3 flex-row border-t border-border" style={{ gap: 12 }}>
        <View className="flex-1">
          <Button title="Cancel" variant="secondary" fullWidth onPress={cancel} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth loading={saving} onPress={save} />
        </View>
      </View>
    </Screen>
  );
}
