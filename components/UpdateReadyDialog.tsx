import { Modal, ScrollView, View } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconSymbol } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

export function UpdateReadyDialog({ visible, onLater, onRestart, error }: { visible: boolean; onLater: () => void; onRestart: () => void; error?: string | null }) {
  const colors = useThemeColors();
  return (
    <Modal testID="update-ready-modal" visible={visible} transparent animationType="fade" onRequestClose={onLater} statusBarTranslucent>
      <View className="flex-1 bg-shadow/50 justify-center px-6">
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
          <View accessibilityViewIsModal className="bg-surface rounded-3xl p-6">
            <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-5">
              <IconSymbol name="download-cloud" size={24} color={colors.accent} />
            </View>
            <AppText variant="title3">Your update is ready</AppText>
            <AppText variant="body" color="text-textMuted" className="mt-3 mb-6">
              Restart MoodPixels to apply the update. Your journal stays right where it is.
            </AppText>
            {error ? <AppText variant="footnote" color="text-danger" className="mb-4" accessibilityRole="alert">{error}</AppText> : null}
            <View className="gap-3">
              <Button title="Restart now" fullWidth adaptiveHeight onPress={onRestart} />
              <Button title="Later" variant="ghost" fullWidth adaptiveHeight onPress={onLater} />
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
