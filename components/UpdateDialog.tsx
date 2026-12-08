import { Modal, ScrollView, View } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconSymbol } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  title: string;
  message: string;
  action: string;
  onAction: () => void;
  onClose: () => void;
  busy?: string;
  onCancel?: () => void;
  error?: string | null;
};

export function UpdateDialog({ title, message, action, onAction, onClose, busy, onCancel, error }: Props) {
  const colors = useThemeColors();
  return (
    <Modal testID="update-dialog" visible transparent animationType="fade" onRequestClose={busy ? (onCancel ?? (() => {})) : onClose} statusBarTranslucent>
      <View className="flex-1 bg-shadow/50 justify-center px-6">
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
          <View accessibilityViewIsModal className="bg-surface rounded-3xl p-6">
            <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-5">
              <IconSymbol name="download-cloud" size={24} color={colors.accent} />
            </View>
            <AppText variant="title3">{title}</AppText>
            <AppText variant="body" color="text-textMuted" className="mt-3 mb-6">
              {message}
            </AppText>
            {error ? <AppText variant="footnote" color="text-danger" className="mb-4" accessibilityRole="alert">{error}</AppText> : null}
            <View className="gap-3">
              {busy ? (
                <AppText accessibilityLiveRegion="polite" className="text-center">{busy}</AppText>
              ) : (
                <Button title={action} fullWidth adaptiveHeight onPress={onAction} />
              )}
              {busy ? (
                onCancel && <Button title="Cancel download" variant="ghost" fullWidth adaptiveHeight onPress={onCancel} />
              ) : (
                <Button title="Later" variant="ghost" fullWidth adaptiveHeight onPress={onClose} />
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
