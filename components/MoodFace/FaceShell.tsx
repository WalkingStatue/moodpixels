import { Circle, Path, Rect } from 'react-native-svg';
import { mixColors } from '../../lib/color';
import type { FaceStyle } from './faceStyles';
import type { FacePalette } from './types';

export type ShellStyle = Extract<FaceStyle, 'origami' | 'bot' | 'bloom'>;

const INK = '#1D1A22';
const PAPER = '#FFF6E7';

export function shellPalette(color: string, style: ShellStyle): FacePalette {
  if (style === 'bot') {
    return {
      face: mixColors(INK, color, 0.12),
      stroke: mixColors(color, '#FFFFFF', 0.70),
      sclera: mixColors(color, '#FFFFFF', 0.56),
      pupil: INK,
    };
  }

  return {
    face: mixColors(color, PAPER, style === 'origami' ? 0.60 : 0.79),
    stroke: mixColors(INK, color, 0.17),
    sclera: '#FFFEFA',
    pupil: INK,
  };
}

type Props = {
  variant: ShellStyle;
  color: string;
  palette: FacePalette;
};

export function FaceShell({ variant, color, palette }: Props) {
  const shade = mixColors(color, INK, 0.32);
  const tint = mixColors(color, PAPER, 0.32);

  switch (variant) {
    case 'origami':
      return (
        <>
          <Path d="M8 12L39 24H61L92 12L94 55L81 76L50 95L19 76L6 55Z" fill={color} stroke={shade} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M8 12L39 24L22 39Z M92 12L78 39L61 24Z" fill={shade} />
          <Path d="M39 24H61L78 39L84 59L50 85L16 59L22 39Z" fill={palette.face} />
          <Path d="M6 55L16 59L50 85L19 76Z" fill={tint} />
          <Path d="M94 55L84 59L50 85V95L81 76Z" fill={shade} />
          <Path d="M16 59L50 85L84 59L50 95Z" fill={tint} />
        </>
      );
    case 'bot':
      return (
        <>
          <Rect x={2} y={42} width={96} height={24} rx={8} fill={shade} />
          <Path d="M50 21V9" stroke={shade} strokeWidth={5} strokeLinecap="round" />
          <Circle cx={50} cy={8} r={5} fill={tint} stroke={shade} strokeWidth={2} />
          <Rect x={10} y={20} width={80} height={70} rx={20} fill={color} stroke={shade} strokeWidth={2} />
          <Rect x={17} y={27} width={66} height={54} rx={15} fill={palette.face} />
          <Path d="M40 85H60" stroke={tint} strokeWidth={2} strokeLinecap="round" />
        </>
      );
    case 'bloom':
      return (
        <>
          <Path
            d="M50 16C41 1 24 3 23 23C4 19 0 36 16 49C1 60 7 77 26 75C25 94 43 100 51 85C61 100 78 93 75 76C94 79 100 62 85 50C100 37 94 20 76 23C76 4 60 1 50 16Z"
            fill={tint}
            stroke={shade}
            strokeWidth={2}
          />
          <Path d="M26 24L36 36M73 23L64 36M18 50H29M82 50H71M27 75L36 65M74 76L64 65M51 84V73" stroke={shade} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={50} cy={50} r={31} fill={palette.face} stroke={shade} strokeWidth={2} />
        </>
      );
  }
}
