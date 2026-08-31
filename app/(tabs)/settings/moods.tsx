import "react-native-get-random-values";
import { View, Text, Button, TouchableOpacity, ScrollView, TextInput, Alert, StyleSheet } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../../db/db';
import { moodDefinitions } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { useState } from 'react';
import ColorPicker, { Panel1, Swatches, Preview } from 'reanimated-color-picker';

const EMOJIS = ['🤩', '🙂', '⚡', '😐', '🌿', '😣', '😒', '🥱', '🤒', '😞', '😡', '😭', '🎉'];

export default function MoodsScreen() {
  const { data: moods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false)).orderBy(moodDefinitions.sortOrder)
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#000000');
  const [icon, setIcon] = useState('🤩');

  const openEditor = (mood?: typeof moodDefinitions.$inferSelect) => {
    if (mood) {
      setEditingId(mood.id);
      setLabel(mood.label);
      setColor(mood.colorHex);
      setIcon(mood.icon);
    } else {
      if ((moods?.length || 0) >= 10) {
        Alert.alert("Maximum 10 moods allowed");
        return;
      }
      setEditingId('new');
      setLabel('');
      setColor('#E05A5A');
      setIcon('🤩');
    }
  };

  const saveMood = async () => {
    if (!label.trim()) return;

    if (editingId === 'new') {
      const newOrder = (moods?.length || 0) + 1;
      await db.insert(moodDefinitions).values({
        id: uuidv4(),
        label,
        colorHex: color,
        icon,
        sortOrder: newOrder,
        isDefault: false,
        isArchived: false
      });
    } else if (editingId) {
      await db.update(moodDefinitions)
        .set({ label, colorHex: color, icon })
        .where(eq(moodDefinitions.id, editingId));
    }
    setEditingId(null);
  };

  const archiveMood = (id: string, label: string) => {
     Alert.alert(
       'Archive mood?',
       `"${label}" will be hidden from new entries. Days already logged with it keep their color.`,
       [
         { text: 'Cancel', style: 'cancel' },
         {
           text: 'Archive',
           style: 'destructive',
           onPress: async () => {
             await db.update(moodDefinitions).set({ isArchived: true }).where(eq(moodDefinitions.id, id));
           },
         },
       ]
     );
  };

  if (editingId) {
    return (
       <View className="flex-1 p-4 bg-cream dark:bg-navy mt-4">
          <Text className="text-xl font-bold mb-4 text-black dark:text-white">Edit Mood</Text>

          <TextInput
             value={label} onChangeText={setLabel}
             placeholder="Mood Label"
             className="bg-white dark:bg-gray-800 p-4 rounded mb-4 text-black dark:text-white"
          />

          <Text className="text-lg mb-2 text-black dark:text-white">Icon</Text>
          <ScrollView horizontal className="mb-4">
             {EMOJIS.map(e => (
               <TouchableOpacity
                 key={e}
                 onPress={() => setIcon(e)}
                 className={`p-2 mr-2 rounded-full ${icon === e ? 'bg-blue-200' : 'bg-gray-200'}`}
               >
                 <Text className="text-2xl">{e}</Text>
               </TouchableOpacity>
             ))}
          </ScrollView>

          <Text className="text-lg mb-2 text-black dark:text-white">Color</Text>
          <ColorPicker style={{ width: '100%', marginBottom: 20 }} value={color} onComplete={({hex}) => setColor(hex)}>
            <Preview />
            <Panel1 />
            <Swatches />
          </ColorPicker>

          <View className="flex-row justify-between">
            <Button title="Cancel" onPress={() => setEditingId(null)} />
            <Button title="Save" onPress={saveMood} />
          </View>
       </View>
    );
  }

  return (
    <ScrollView className="flex-1 p-4 bg-cream dark:bg-navy">
      <View className="flex-row justify-between items-center mb-6 mt-4">
        <Text className="text-xl font-bold text-black dark:text-white">Manage Moods</Text>
        <Button title="Add New" onPress={() => openEditor()} disabled={(moods?.length || 0) >= 10} />
      </View>

      {moods?.map(mood => (
         <View key={mood.id} className="flex-row items-center justify-between bg-white dark:bg-gray-800 p-4 rounded-xl mb-2">
            <View className="flex-row items-center">
               <View style={{ backgroundColor: mood.colorHex, width: 24, height: 24, borderRadius: 12, marginRight: 8 }} />
               <Text className="text-xl mr-2">{mood.icon}</Text>
               <Text className="text-lg text-black dark:text-white">{mood.label}</Text>
            </View>
            <View className="flex-row">
               <TouchableOpacity className="mr-4" onPress={() => openEditor(mood)}><Text className="text-blue-500">Edit</Text></TouchableOpacity>
               <TouchableOpacity onPress={() => archiveMood(mood.id, mood.label)}><Text className="text-red-500">Archive</Text></TouchableOpacity>
            </View>
         </View>
      ))}
    </ScrollView>
  );
}