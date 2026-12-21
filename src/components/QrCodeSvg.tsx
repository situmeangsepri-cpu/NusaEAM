import { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  margin?: number;
  className?: string;
}

export function QrCodeSvg({
  value,
  size = 112,
  margin = 2,
  className = '',
}: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    if (!value) return null;
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const data = qr.modules.data;
      const rects: Array<{ x: number; y: number }> = [];
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (data[row * count + col]) {
            rects.push({ x: col, y: row });
          }
        }
      }
      return { count, rects };
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) return null;

  const viewBoxSize = matrix.count + margin * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR Code untuk ${value}`}
      className={`block max-w-full bg-white ${className}`}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
      {matrix.rects.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x + margin}
          y={cell.y + margin}
          width={1}
          height={1}
          fill="#0F172A"
        />
      ))}
    </svg>
  );
}
