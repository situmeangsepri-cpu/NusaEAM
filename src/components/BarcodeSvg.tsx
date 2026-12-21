import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 54,
  width = 1.6,
  displayValue = true,
  className = '',
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        lineColor: '#0F172A',
        background: '#FFFFFF',
        width,
        height,
        displayValue,
        font: 'JetBrains Mono',
        fontSize: 11,
        margin: 6,
      });
    } catch {
      // ignore invalid char edge case cleanly
    }
  }, [value, height, width, displayValue]);

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={`Barcode Code 128 untuk ${value}`}
      className={`max-w-full ${className}`}
    />
  );
}
