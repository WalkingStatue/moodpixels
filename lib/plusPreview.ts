import * as Updates from 'expo-updates';

export const plusPreviewAvailable = __DEV__ || Updates.channel === 'preview';

export const plusAccents = [
  { name: 'Lavender', color: '#9462D4' },
  { name: 'Ocean', color: '#2879C4' },
  { name: 'Peach', color: '#C36143' },
  { name: 'Forest', color: '#288968' },
] as const;
