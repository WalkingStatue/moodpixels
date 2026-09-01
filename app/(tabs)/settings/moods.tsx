import "react-native-get-random-values";
import { View, Text, ScrollView, TextInput, Alert } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../../db/db';
import { moodDefinitions } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { useState } from 'react';
import ColorPicker, { Panel1, Swatches, Preview } from 'reanimated-color-picker';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Chip } from '../../../components/MoodPill';
import { PressableScale } from '../../../components/PressableScale';
import { IconSymbol } from '../../../components/IconSymbol';
import { SectionLabel } from '../../../components/SectionLabel';
import { EmptyState } from '../../../components/EmptyState';
import { useToast } from '../../../components/Toast';
import { useThemeColors } from '../../../lib/theme';

const EMOJIS = ['🤩', '🙂', '⚡', '😐', '🌿', '😣', '😒', '🥱', '🤒', '😞', '😡', '😭', '🎉'];

export default function MoodsScreen() {
  const toast = useToast();
  const colors = useThemeColors();
  const { data: moods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false)).orderBy(moodDefinitions.sortOrder),
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#E05A5A');
  const [icon, setIcon] = useState('🤩');

  const openEditor = (mood?: typeof moodDefinitions.$inferSelect) => {
    if (mood) {
      setEditingId(mood.id);
      setLabel(mood.label);
      setColor(mood.colorHex);
      setIcon(mood.icon);
    } else {
      if ((moods?.length || 0) >= 10) {
        toast.error('Maximum 10 moods allowed');
        return;
      }
      setEditingId('new');
      setLabel('');
      setColor('#E05A5A');
      setIcon('🤩');
    }
  };

  const saveMood = async () => {
    if (!label.trim()) {
      toast.error('Give your mood a name');
      return;
    }
    if (editingId === 'new') {
      const newOrder = (moods?.length || 0) + 1;
      await db.insert(moodDefinitions).values({
        id: uuidv4(),
        label: label.trim(),
        colorHex: color,
        icon,
        sortOrder: newOrder,
        isDefault: false,
        isArchived: false,
      });
    } else if (editingId) {
      await db.update(moodDefinitions).set({ label: label.trim(), colorHex: color, icon }).where(eq(moodDefinitions.id, editingId));
    }
    setEditingId(null);
    toast.success('Mood saved');
  };

  const archiveMood = (id: string, moodLabel: string) => {
    Alert.alert(
      'Archive mood?',
      `"${moodLabel}" will be hidden from new entries. Days already logged with it keep their color.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            await db.update(moodDefinitions).set({ isArchived: true }).where(eq(moodDefinitions.id, id));
            toast.success('Mood archived');
          },
        },
      ],
    );
  };

  // ---- Editor view ----
  if (editingId) {
    return (
      <ScreenContainer scroll>
        <ScreenHeader title={editingId === 'new' ? 'New Mood' : 'Edit Mood'} compact onBack={() => setEditingId(null)} />
        <View className="px-screen">
          <SectionLabel>Name</SectionLabel>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Calm"
            placeholderTextColor={colors.textFaint}
            className="bg-surfaceAlt border border-border rounded-md px-4 py-3.5 text-body text-text"
          />

          <SectionLabel>Emoji</SectionLabel>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-1">
            {EMOJIS.map((e) => (
              <Chip key={e} label={e} selected={icon === e} onPress={() => setIcon(e)} />
            ))}
          </ScrollView>

          <SectionLabel>Color</SectionLabel>
          <Card className="p-4">
            <ColorPicker
              style={{ width: '100%', gap: 16 }}
              value={color}
              onCompleteJS={({ hex }) => setColor(hex)}
            >
              <Preview hideInitialColor />
              <Panel1 />
              <Swatches />
            </ColorPicker>
          </Card>

          <View className="flex-row mt-6" style={{ gap: 12 }}>
            <View className="flex-1">
              <Button title="Cancel" variant="secondary" fullWidth onPress={() => setEditingId(null)} />
            </View>
            <View className="flex-1">
              <Button title="Save" leftIcon="check" fullWidth onPress={saveMood} />
            </View>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  // ---- List view ----
  return (
    <ScreenContainer scroll>
      <ScreenHeader title="Moods" action={{ icon: 'plus', onPress: () => openEditor() }} />
      <View className="px-screen">
        {moods && moods.length === 0 ? (
          <EmptyState
            icon="droplet"
            title="No moods yet"
            message="Add moods to start tracking your days."
            action={{ title: 'Add a mood', onPress: () => openEditor() }}
          />
        ) : (
          moods?.map((mood) => (
            <Card key={mood.id} className="flex-row items-center p-4 mb-2.5">
              <View style={{ backgroundColor: mood.colorHex }} className="w-6 h-6 rounded-full mr-3" />
              <Text className="text-title3 mr-2">{mood.icon}</Text>
              <Text className="flex-1 text-body font-medium text-text" numberOfLines={1}>
                {mood.label}
              </Text>
              <PressableScale onPress={() => openEditor(mood)} haptic className="p-2 mr-1">
                <IconSymbol name="edit-2" size={18} color={colors.textMuted} />
              </PressableScale>
              <PressableScale onPress={() => archiveMood(mood.id, mood.label)} haptic className="p-2">
                <IconSymbol name="archive" size={18} color={colors.danger} />
              </PressableScale>
            </Card>
          ))
        )}
      </View>
    </ScreenContainer>
  );
}
