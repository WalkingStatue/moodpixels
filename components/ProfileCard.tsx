import { View } from 'react-native';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { Card } from './Card';
import { MoodFace } from './MoodFace';
import type { EmotionName } from './MoodFace';

type Props = {
  name: string;
  /** Secondary line, e.g. "Tracking since Jan 2026". */
  subtitle?: string;
  /** Optional pill under the name. */
  badge?: string;
  /** Face used as the avatar. */
  emotion?: EmotionName;
  avatarColor?: string;
};

/**
 * Settings header showing who this journal belongs to.
 *
 * The avatar is a MoodFace rather than a photo: MoodPixels has no accounts and
 * no image picker, so there is nothing to load a portrait from — and it keeps
 * the app's own visual language on the screen.
 *
 * The name is the user's own, stored on device (see lib/profile.ts); the
 * "tracking since" subtitle is derived from their first entry.
 */
export function ProfileCard({
  name,
  subtitle,
  badge,
  emotion = 'calm',
  avatarColor,
}: Props) {
  return (
    <Card elevated className="flex-row items-center px-4 py-4">
      <MoodFace emotion={emotion} color={avatarColor} size={62} />

      <View className="flex-1 ml-4">
        <AppText variant="title3" numberOfLines={1}>
          {name}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" color="text-textMuted" className="mt-0.5" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
        {badge ? (
          <View className="flex-row mt-2">
            <Badge label={badge} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
