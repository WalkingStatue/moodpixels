import { View, ScrollView, TextInput } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { SectionLabel } from '../../../components/SectionLabel';
import { PressableScale } from '../../../components/PressableScale';
import { MoodFace, emotionMap, faceStyles, moodColors } from '../../../components/MoodFace';
import type { EmotionName, FaceStyle } from '../../../components/MoodFace';
import { useToast } from '../../../components/Toast';
import { useAppearance } from '../../../components/AppearanceProvider';
import { useThemeColors } from '../../../lib/theme';
import { setAccentBase } from '../../../lib/themeStore';
import { plusAccents, plusPreviewAvailable } from '../../../lib/plusPreview';
import {
  DEFAULT_DISPLAY_NAME,
  MAX_DISPLAY_NAME_LENGTH,
  loadDisplayName,
  normalizeDisplayName,
  saveDisplayName,
} from '../../../lib/profile';

const ACCENTS = [{ name: 'Follow face', color: null }, ...plusAccents];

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

  const { avatar, setAvatar } = useAppearance();
  const savedEmotion = useRef(avatar);
  const [emotion, setEmotion] = useState(avatar);
  const [faceStyle, setFaceStyle] = useState<FaceStyle>('classic');
  const [accent, setAccent] = useState<string | null>(null);
  const previewingPlus = faceStyle !== 'classic' || accent !== null;
  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useFocusEffect(useCallback(() => {
    setEmotion(savedEmotion.current);
    setFaceStyle('classic');
    setAccent(null);
    return () => setAccentBase(moodColors[savedEmotion.current]);
  }, []));

  useEffect(() => {
    loadDisplayName().then((storedName) => {
      // The default name is a placeholder, not a value — showing it in the
      // field would make every user look like they had typed "You".
      setName(storedName === DEFAULT_DISPLAY_NAME ? '' : storedName);
      setLoaded(true);
    });
  }, []);

  const save = async () => {
    if (!loaded || savingRef.current) return;
    if (previewingPlus) {
      router.push('/plus');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveDisplayName(name);
      await setAvatar(emotion);
      savedEmotion.current = emotion;
      toast.success('Profile saved');
      router.back();
    } catch (e) {
      console.error('Could not save the profile', e);
      toast.error('Could not save your profile');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const cancel = () => router.back();

  const preview = normalizeDisplayName(name) || DEFAULT_DISPLAY_NAME;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Your profile" compact onBack={cancel} />

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Live preview — the whole point of the screen. */}
        <View className="flex-row items-center gap-4 bg-accentSoft rounded-card mx-screen p-5 mb-4">
          <MoodFace emotion={emotion} faceStyle={faceStyle} size={76} />
          <View className="flex-1">
            <AppText variant="title2" numberOfLines={2}>{preview}</AppText>
            <AppText variant="footnote" color="text-badgeText" className="mt-1">{emotionLabel(emotion)}</AppText>
          </View>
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
            editable={loaded && !saving}
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel="Your name"
            className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text"
            style={{ fontFamily: 'Inter_400Regular' }}
          />

          {plusPreviewAvailable && (
            <>
              <SectionLabel className="mt-8">Face &amp; accent</SectionLabel>
              <AppText variant="caption" color="text-textMuted" className="mb-3">
                Try Plus face styles and accent colours here.
              </AppText>
              <View className="flex-row flex-wrap -mx-1" accessibilityRole="radiogroup" accessibilityLabel="Face style">
                {faceStyles.map(({ id, label }) => (
                  <View key={id} className="w-1/3 px-1 mb-2">
                    <PressableScale
                      onPress={() => setFaceStyle(id)}
                      disabled={saving}
                      haptic
                      accessibilityRole="radio"
                      accessibilityLabel={label}
                      aria-checked={faceStyle === id}
                      className={`items-center gap-1 rounded-xl border px-1 py-2 ${faceStyle === id ? 'border-accent bg-accentSoft' : 'border-border bg-surface'}`}
                    >
                      <MoodFace emotion={emotion} faceStyle={id} size={40} />
                      <AppText variant="caption" className="text-center">{label}</AppText>
                    </PressableScale>
                  </View>
                ))}
              </View>
              <View className="flex-row flex-wrap gap-2 mt-3">
                {ACCENTS.map(({ name: label, color }) => (
                  <PressableScale
                    key={label}
                    onPress={() => {
                      setAccent(color);
                      setAccentBase(color ?? moodColors[emotion]);
                    }}
                    disabled={saving}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: accent === color }}
                    className={`flex-row items-center gap-2 rounded-xl border px-3 py-2.5 ${accent === color ? 'border-accent bg-accentSoft' : 'border-border bg-surface'}`}
                  >
                    {color && <View className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: color }} />}
                    <AppText variant="caption">{label}</AppText>
                  </PressableScale>
                ))}
              </View>
            </>
          )}
          <SectionLabel className="mt-8">Face</SectionLabel>
          <AppText variant="caption" color="text-textFaint" className="mb-2">
            Follow face matches the app’s buttons, tabs and highlights to your profile face.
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
                  onPress={() => {
                    setEmotion(option);
                    setAccentBase(accent ?? moodColors[option]);
                  }}
                  disabled={saving}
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
                  <MoodFace emotion={option} faceStyle={faceStyle} size={40} />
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
          <Button title="Cancel" variant="secondary" fullWidth adaptiveHeight disabled={saving} onPress={cancel} />
        </View>
        <View className="flex-1">
          <Button
            title={previewingPlus ? 'See Plus' : 'Save'}
            leftIcon={previewingPlus ? undefined : 'check'}
            fullWidth
            adaptiveHeight
            disabled={!loaded}
            loading={saving}
            onPress={save}
          />
        </View>
      </View>
    </Screen>
  );
}
