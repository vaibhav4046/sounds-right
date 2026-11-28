import { memo, useMemo } from 'react';
import qrcode from 'qrcode-generator';

export const QrCode = memo(function QrCode({ text, size = 220 }: { text: string; size?: number }) {
  const { cells, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const dark: { x: number; y: number; w: number }[] = [];
    for (let y = 0; y < n; y++) {
      let start = -1;
      for (let x = 0; x <= n; x++) {
        const isDark = x < n && qr.isDark(y, x);
        if (isDark && start < 0) start = x;
        if (!isDark && start >= 0) {
          dark.push({ x: start, y, w: x - start });
          start = -1;
        }
      }
    }
    return { cells: dark, count: n };
  }, [text]);

  return (
    <svg
      className="crisp qr"
      viewBox={`-2 -2 ${count + 4} ${count + 4}`}
      width={size}
      height={size}
      role="img"
      aria-label={`QR code to join: ${text}`}
    >
      <rect x={-2} y={-2} width={count + 4} height={count + 4} fill="#ffffff" />
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width={cell.w}
          height={1}
          fill="#120c26"
        />
      ))}
    </svg>
  );
});
