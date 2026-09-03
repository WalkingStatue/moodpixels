import { View, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { SectionLabel } from '../../../components/SectionLabel';
import { MoodFace } from '../../../components/MoodFace';
import { useToast } from '../../../components/Toast';
import { useThemeColors } from '../../../lib/theme';
import {
  DEFAULT_DISPLAY_NAME,
  MAX_DISPLAY_NAME_LENGTH,
  loadDisplayName,
  normalizeDisplayName,
  saveDisplayName,
} from '../../../lib/profile';

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadDisplayName().then((stored) => {
      // The default is a placeholder, not a value — showing it in the field
      // would make every user look like they had typed "You".
      setName(stored === DEFAULT_DISPLAY_NAME ? '' : stored);
      setLoaded(true);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await saveDisplayName(name);
      toast.success('Name saved');
      router.back();
    } catch (e) {
      console.error('Could not save the name', e);
      toast.error('Could not save your name');
    } finally {
      setSaving(false);
    }
  };

  const preview = normalizeDisplayName(name) || DEFAULT_DISPLAY_NAME;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Your name" compact onBack={() => router.back()} />

      <View className="flex-1 px-screen">
        <View className="items-center py-4">
          <MoodFace emotion="calm" size={96} />
          <AppText variant="title3" className="mt-3" numberOfLines={1}>
            {preview}
          </AppText>
        </View>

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
          className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text"
          style={{ fontFamily: 'Inter_400Regular' }}
        />

        <Card className="mt-4 px-4 py-3.5">
          <AppText variant="caption" color="text-textMuted">
            Only used on this screen and the Settings header. Leave it blank to go back to
            “{DEFAULT_DISPLAY_NAME}”. Like everything else in MoodPixels, it never leaves this
            device.
          </AppText>
        </Card>
      </View>

      <View className="px-screen pt-3 flex-row border-t border-border" style={{ gap: 12 }}>
        <View className="flex-1">
          <Button title="Cancel" variant="secondary" fullWidth onPress={() => router.back()} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth loading={saving} onPress={save} />
        </View>
      </View>
    </Screen>
  );
}
