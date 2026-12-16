import React from 'react';

interface QrCodeMatrixProps {
  payload: string;
  size?: number;
}

function isFinderCell(r: number, c: number, n: number): boolean | null {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= n - 7;
  const inBottomLeft = r >= n - 7 && c < 7;
  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const lr = r < 7 ? r : r - (n - 7);
  const lc = c < 7 ? c : c - (n - 7);
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
  return false;
}

export const QrCodeMatrix: React.FC<QrCodeMatrixProps> = ({ payload, size = 160 }) => {
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: React.ReactElement[] = [];
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const finder = isFinderCell(r, c, grid);
      let dark = false;
      if (finder !== null) {
        dark = finder;
      } else if ((r === 7 && c < 8) || (c === 7 && r < 8) || (r === 7 && c >= grid - 8) || (c === grid - 8 && r < 8) || (r === grid - 8 && c < 8)) {
        dark = false;
      } else {
        const idx = r * grid + c;
        const charVal = payload.charCodeAt(idx % Math.max(1, payload.length)) || 13;
        const bit = ((hash ^ (idx * 73 + charVal * 31)) >>> (idx % 16)) & 1;
        dark = bit === 1;
      }
      if (dark) {
        cells.push(<rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F172A" />);
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-1 -1 ${grid + 2} ${grid + 2}`}
      role="img"
      aria-label={`QR code de paiement DJOMY ${payload}`}
      className="rounded-lg border border-slate-200 bg-white p-2"
    >
      <rect x={-1} y={-1} width={grid + 2} height={grid + 2} fill="#FFFFFF" />
      {cells}
    </svg>
  );
};
