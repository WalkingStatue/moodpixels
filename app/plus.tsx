import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ListRow } from '../components/ListRow';
import { MoodFace } from '../components/MoodFace';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { plusPreviewAvailable } from '../lib/plusPreview';

export default function PlusScreen() {
  const router = useRouter();
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  if (!plusPreviewAvailable) return <Redirect href="/" />;

  const skip = () => router.canGoBack() ? router.back() : router.replace('/settings');
  const closeCheckout = () => setCheckoutOpen(false);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="MoodPixels Plus" compact onBack={skip} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="px-screen pb-6">
        <View className="items-center py-5">
          <View className="flex-row items-center gap-3 mb-4" accessible={false}>
            <MoodFace emotion="calm" faceStyle="pixel" size={50} />
            <MoodFace emotion="happy" faceStyle="doodle" size={64} />
            <MoodFace emotion="dynamic" size={50} />
          </View>
          <AppText variant="title2" className="text-center">Get more from your journal</AppText>
          <AppText color="text-textMuted" className="text-center mt-2">
            Pay once for Plus and help fund future MoodPixels updates.
          </AppText>
        </View>
        <Card>
          <ListRow
            icon="bar-chart-2"
            label="Monthly review"
            sublabel="Compare months and revisit the notes you wrote."
            wrapSublabel
            onPress={() => router.push({ pathname: '/monthly-review', params: { fromOffer: 'true' } })}
          />
          <ListRow
            icon="smile"
            label="New face styles"
            sublabel="Give your profile a Pixel or Doodle face."
            wrapSublabel
          />
          <ListRow
            icon="sliders"
            label="Custom accents"
            sublabel="Choose a colour for buttons, tabs and highlights."
            wrapSublabel
            last
          />
        </Card>
      </ScrollView>

      <View className="px-screen pt-3 gap-1 border-t border-border bg-background">
        <AppText variant="caption" color="text-textMuted" className="text-center mb-2">
          Preview only · Checkout is unavailable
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
