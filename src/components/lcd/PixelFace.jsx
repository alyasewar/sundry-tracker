import { useMemo } from 'react';
import './PixelFace.css';

// Fine pixel art faces - 16x16 grid
const FACES = {
  happy: [
    '0000000000000000',
    '0000111111110000',
    '0001111111111000',
    '0011111111111100',
    '0111111111111110',
    '0111011111101110',
    '0111011111101110',
    '0111111111111110',
    '0111111111111110',
    '0111111111111110',
    '0111100000011110',
    '0111110000111110',
    '0011111111111100',
    '0001111111111000',
    '0000111111110000',
    '0000000000000000',
  ],
  neutral: [
    '0000000000000000',
    '0000111111110000',
    '0001111111111000',
    '0011111111111100',
    '0111111111111110',
    '0111011111101110',
    '0111011111101110',
    '0111111111111110',
    '0111111111111110',
    '0111111111111110',
    '0111100000011110',
    '0111100000011110',
    '0011111111111100',
    '0001111111111000',
    '0000111111110000',
    '0000000000000000',
  ],
  worried: [
    '0000000000000000',
    '0000111111110000',
    '0001111111111000',
    '0011111111111100',
    '0111111111111110',
    '0111011111101110',
    '0111011111101110',
    '0111111111111110',
    '0111111111111110',
    '0111111111111110',
    '0111110000111110',
    '0111100000011110',
    '0011111111111100',
    '0001111111111000',
    '0000111111110000',
    '0000000000000000',
  ],
  sad: [
    '0000000000000000',
    '0000111111110000',
    '0001111111111000',
    '0011111111111100',
    '0111111111111110',
    '0111011111101110',
    '0111011111101110',
    '0111111111111110',
    '0111111111111110',
    '0111111001111110',
    '0111110110111110',
    '0111100000011110',
    '0011111111111100',
    '0001111111111000',
    '0000111111110000',
    '0000000000000000',
  ],
};

// Eye positions for blinking animation
const EYE_POSITIONS = [
  { row: 5, cols: [4, 10] },
  { row: 6, cols: [4, 10] },
];

export default function PixelFace({ mood = 'happy', color = '#00ff00', size = 128, blinking = false }) {
  const faceData = FACES[mood] || FACES.happy;
  const pixelSize = size / 16;

  const pixels = useMemo(() => {
    const result = [];
    faceData.forEach((row, y) => {
      row.split('').forEach((pixel, x) => {
        if (pixel === '1') {
          // Check if this is an eye pixel that should blink
          const isEye = EYE_POSITIONS.some(
            (pos) => pos.row === y && pos.cols.includes(x)
          );
          
          result.push({
            x: x * pixelSize,
            y: y * pixelSize,
            isEye,
            key: `${x}-${y}`,
          });
        }
      });
    });
    return result;
  }, [faceData, pixelSize]);

  return (
    <div className="pixel-face" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {pixels.map(({ x, y, isEye, key }) => (
          <rect
            key={key}
            x={x}
            y={y}
            width={pixelSize}
            height={pixelSize}
            fill={isEye && blinking ? 'transparent' : color}
            className={isEye ? 'eye-pixel' : ''}
          />
        ))}
      </svg>
    </div>
  );
}
