import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from './theme';

type P = { size?: number; color?: string };

export const IconSpark = ({ size = 24, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5Z" fill={color} />
    <Circle cx="19" cy="19" r="2" fill={color} />
  </Svg>
);

export const IconPlan = ({ size = 24, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinejoin="round">
    <Rect x="3.5" y="5" width="17" height="15" rx="3.5" />
    <Path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
  </Svg>
);

export const IconQuest = ({ size = 24, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={2.4} />
    <Path d="M15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6Z" fill={color} />
  </Svg>
);

export const IconData = ({ size = 24, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Rect x="4" y="12" width="4" height="8" rx="1.5" />
    <Rect x="10" y="5" width="4" height="15" rx="1.5" />
    <Rect x="16" y="9" width="4" height="11" rx="1.5" />
  </Svg>
);

export const IconMe = ({ size = 24, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Circle cx="12" cy="8" r="4.2" />
    <Path d="M4 20.5c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5Z" />
  </Svg>
);

export const IconBolt = ({ size = 20, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M13.5 2 5 13.5h6L10 22l9-12h-6.2Z" fill={color} />
  </Svg>
);

export const IconChat = ({ size = 20, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-5 4v-4h0.5A2.5 2.5 0 0 1 4 13.5Z" fill={color} />
  </Svg>
);

export const IconPen = ({ size = 20, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" fill={color} />
  </Svg>
);

export const IconIsland = ({ size = 22, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M3 9.5 12 3l9 6.5V19a2 2 0 0 1-2 2h-4.5v-6h-5v6H5a2 2 0 0 1-2-2Z" />
  </Svg>
);

export const IconRun = ({ size = 26, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx="14.5" cy="4.5" r="2" fill={color} stroke="none" />
    <Path d="M7 9.5 10.5 7.5l3.5 1.5 1.5 3.5 3 1M10.5 7.5 9 13l3.5 2.5-1 5M9 13l-2.5 2.5-3 .5" />
  </Svg>
);

export const IconBack = ({ size = 22, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M15 5 8 12l7 7" />
  </Svg>
);

export const IconClose = ({ size = 22, color = C.ink }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round">
    <Path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
