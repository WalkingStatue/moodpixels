import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { IconSymbol } from '../components/IconSymbol';
import { MoodFace } from '../components/MoodFace';
import { PressableScale } from '../components/PressableScale';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { plusAccents, plusPreviewAvailable } from '../lib/plusPreview';
import { useThemeColors } from '../lib/theme';

const SAMPLE_MONTHS = [
  { label: 'September', logged: 18, total: 30 },
  { label: 'August', logged: 12, total: 31 },
] as const;

export default function PlusScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  if (!plusPreviewAvailable) return <Redirect href="/" />;

  const skip = () => router.canGoBack() ? router.back() : router.replace('/settings');
  const closeCheckout = () => setCheckoutOpen(false);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="MoodPixels Plus" compact onBack={skip} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="px-screen pb-6 gap-4">
        <View className="pt-3 pb-1">
          <AppText variant="title1">A closer look at your moods</AppText>
          <AppText color="text-textMuted" className="mt-2">
            See how your months compare and make MoodPixels feel more like yours.
          </AppText>
        </View>

        <Card className="overflow-hidden">
          <View className="bg-accentSoft px-4 py-4 gap-3">
            <View className="gap-1">
              <AppText variant="title3">Monthly review</AppText>
              <AppText variant="caption" color="text-textMuted">Sample · Days logged</AppText>
            </View>
            {SAMPLE_MONTHS.map(({ label, logged, total }) => (
              <View
                key={label}
                accessible
                accessibilityLabel={`${label}, ${logged} of ${total} days logged`}
                className="gap-1.5"
              >
                <View className="flex-row justify-between gap-2 flex-wrap">
                  <AppText variant="footnote">{label}</AppText>
                  <AppText variant="footnote" weight="semibold">{logged} of {total}</AppText>
                </View>
                <View className="h-2.5 rounded-full bg-surface overflow-hidden">
                  <View
                    className="h-full bg-accent rounded-full"
                    style={{ width: `${logged / total * 100}%` }}
                  />
                </View>
              </View>
            ))}
          </View>
          <PressableScale
            accessibilityRole="button"
            className="flex-row items-center gap-2 px-4 py-3.5"
            onPress={() => router.push({ pathname: '/monthly-review', params: { fromOffer: 'true' } })}
          >
            <AppText variant="callout" color="text-accent" className="flex-1">Explore the monthly review</AppText>
            <IconSymbol name="chevron-right" color={colors.accent} size={20} />
          </PressableScale>
        </Card>

        <Card className="p-4 gap-3">
          <View className="gap-1">
            <AppText variant="title3">Faces and colours</AppText>
            <AppText variant="footnote" color="text-textMuted">
              Preview new faces and choose a colour for buttons, tabs and highlights.
            </AppText>
          </View>
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <View className="flex-row items-center gap-2" accessible accessibilityLabel="Origami, Bot and Bloom face samples">
              <MoodFace emotion="inLove" faceStyle="origami" size={42} />
              <MoodFace emotion="dynamic" faceStyle="bot" size={42} />
              <MoodFace emotion="happy" faceStyle="bloom" size={42} />
            </View>
            <View className="flex-row flex-wrap items-center gap-2" accessible accessibilityLabel="Lavender, Ocean, Peach and Forest accent colours">
              {plusAccents.map(({ name, color }) => (
                <View key={name} className="w-5 h-5 rounded-full" style={{ backgroundColor: color }} />
              ))}
            </View>
          </View>
        </Card>
      </ScrollView>

      <View className="px-screen pt-3 gap-1 border-t border-border bg-background">
        <AppText variant="caption" color="text-textMuted" className="text-center mb-2">
          Pay once and help fund future updates.
        </AppText>
        <Button title="Preview one-time purchase" adaptiveHeight fullWidth onPress={() => setCheckoutOpen(true)} />
        <Button title="Skip" variant="ghost" adaptiveHeight fullWidth onPress={skip} />
      </View>

      <Modal visible={checkoutOpen} transparent animationType="fade" onRequestClose={closeCheckout} statusBarTranslucent>
        <View className="flex-1 bg-shadow/50 justify-center px-6">
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <View accessibilityViewIsModal className="bg-surface rounded-3xl p-6 gap-4">
              <AppText variant="title3">One-time purchase</AppText>
              <AppText color="text-textMuted">
                Google Play checkout will be available when Plus launches. This preview makes no charges.
              </AppText>
              <Button title="Back to Plus" fullWidth adaptiveHeight onPress={closeCheckout} />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}
