import { View } from 'react-native';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { Card } from './Card';
import { withAlpha } from '../lib/color';

type Props = {
  /** Small uppercase kicker above the value, e.g. "MOST COMMON". */
  kicker: string;
  value: string;
  /** Right-hand pill, e.g. "12 days". */
  badge?: string;
  /** Leading visual — normally a MoodFace. */
  leading?: React.ReactNode;
  /** Mood color: paints the left edge accent and the leading tint. */
  accentHex?: string;
};

/**
 * Highlight row with a colored left edge — the mockups' "Most common mood"
 * treatment. The edge is drawn in the mood's own color, which is why the color
 * comes in as a hex rather than a token.
 */
export function SummaryRow({ kicker, value, badge, leading, accentHex }: Props) {
  return (
    <Card className="overflow-hidden">
      <View className="flex-row items-center">
        {accentHex ? <View style={{ width: 5, alignSelf: 'stretch', backgroundColor: accentHex }} /> : null}

        <View className="flex-row items-center flex-1 px-4 py-3.5">
          {leading ? (
            <View
              className="w-11 h-11 rounded-full items-center justify-center mr-3.5"
              style={accentHex ? { backgroundColor: withAlpha(accentHex, 0.14) } : undefined}
            >
              {leading}
            </View>
          ) : null}

          <View className="flex-1">
            <AppText variant="label" color="text-textMuted">
              {kicker}
            </AppText>
            <AppText variant="title3" className="mt-0.5" numberOfLines={1}>
              {value}
            </AppText>
          </View>

          {badge ? <Badge label={badge} className="ml-2" /> : null}
        </View>
      </View>
    </Card>
  );
}
