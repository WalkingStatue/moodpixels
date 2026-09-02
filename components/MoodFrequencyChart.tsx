import { View } from 'react-native';
import { AppText } from './AppText';

export type FrequencyBar = {
  label: string;
  value: number;
  colorHex: string;
};

const LABEL_WIDTH = 112;
const COUNT_WIDTH = 28;
const BAR_HEIGHT = 18;
const ROW_GAP = 14;

type Props = {
  data: FrequencyBar[];
};

/**
 * Horizontal frequency bars that participate in normal layout.
 *
 * Gifted-charts' `horizontal` BarChart rotates a vertical chart 90°, so the
 * parent never receives the true height — bars spill into the next section
 * and y-axis labels clip. This list grows with its rows instead.
 */
export function MoodFrequencyChart({ data }: Props) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <View style={{ gap: ROW_GAP }}>
      {data.map((item) => {
        const widthPct = (item.value / max) * 100;
        return (
          <View key={item.label} className="flex-row items-center">
            <AppText
              variant="caption"
              color="text-textMuted"
              numberOfLines={2}
              style={{ width: LABEL_WIDTH, marginRight: 10 }}
            >
              {item.label}
            </AppText>
            <View
              className="flex-1 bg-surfaceSunken"
              style={{ height: BAR_HEIGHT, borderRadius: 5, overflow: 'hidden' }}
            >
              <View
                style={{
                  width: `${widthPct}%`,
                  height: BAR_HEIGHT,
                  backgroundColor: item.colorHex,
                  borderRadius: 5,
                }}
              />
            </View>
            <AppText
              variant="caption"
              color="text-textMuted"
              style={{ width: COUNT_WIDTH, marginLeft: 8, textAlign: 'right' }}
            >
              {item.value}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}
