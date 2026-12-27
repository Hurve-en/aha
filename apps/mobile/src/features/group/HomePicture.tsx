import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { color, font, radius, size, type } from '../../theme';

const PEOPLE = [
  { name: 'You', x: 190, y: 174, width: 40 },
  { name: 'Carlo', x: 286, y: 169, width: 54 },
  { name: 'Ben', x: 348, y: 282, width: 40 },
  { name: 'Ana', x: 42, y: 362, width: 40 },
];
const PLACE = { x: 199, y: 199 };
const AREA_RADIUS = 28;

/** A drawn example, not a real map, so it needs no internet. It fills its parent and is hidden from VoiceOver. */
export function HomePicture() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 390 520"
      preserveAspectRatio="xMidYMid slice"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Rect x={-390} y={-520} width={1170} height={1560} fill={color.mapSea} />
      <G fill={color.mapLand} stroke={color.mapCoast} strokeWidth={1.5}>
        <Path d="M-390 -520H780V30C450 60 372 100 351 142C340 165 333 184 318 199C290 222 225 250 196 282C180 300 170 315 153 333C125 360 100 388 70 401C50 408 25 403 -390 403Z" />
        <Path d="M780 192H390C350 190 315 205 303 232C293 255 293 275 287 300C282 325 279 340 283 372C285 392 292 403 303 402C325 396 365 378 390 362L780 200Z" />
      </G>
      {PEOPLE.map(({ name, x, y, width }) => (
        <G key={name}>
          <Circle cx={x} cy={y} r={AREA_RADIUS} fill={color.person} fillOpacity={0.14} />
          <Rect
            x={x - width / 2}
            y={y - size.personPin / 2}
            width={width}
            height={size.personPin}
            rx={size.personPin / 2}
            fill={color.personTint}
            stroke={color.surface}
            strokeWidth={1.5}
          />
          <SvgText
            x={x}
            y={y + type.label.fontSize / 3}
            textAnchor="middle"
            fontFamily={font.bold}
            fontSize={type.label.fontSize}
            fill={color.person}
          >
            {name}
          </SvgText>
        </G>
      ))}
      <Rect
        x={PLACE.x - size.placePin / 2}
        y={PLACE.y - size.placePin / 2}
        width={size.placePin}
        height={size.placePin}
        rx={radius.small}
        fill={color.green}
        stroke={color.surface}
        strokeWidth={2}
      />
      <Path
        d={`M${PLACE.x - 6} ${PLACE.y}l4 4l8 -8`}
        fill="none"
        stroke={color.onGreen}
        strokeWidth={2}
      />
    </Svg>
  );
}
