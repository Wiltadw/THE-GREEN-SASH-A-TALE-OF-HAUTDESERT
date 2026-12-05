import React from 'react';

interface Props {
  size?: number;
  className?: string;
  showLines?: boolean;
}

export const PentangleEmblem: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => {
  // Five-pointed endless knot (pentangle) geometry
  const pts = [0, 2, 4, 1, 3, 0].map((idx) => {
    const a = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
    return `${(50 + Math.cos(a) * 39).toFixed(1)},${(50 + Math.sin(a) * 39).toFixed(1)}`;
  });
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="50"
        cy="50"
        r="44"
        fill="none"
        stroke="#c99f44"
        strokeWidth="3.5"
        opacity="0.7"
      />
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke="#f2cf68"
        strokeWidth="4.8"
        strokeLinejoin="miter"
      />
    </svg>
  );
};

export const PentangleDivider: React.FC<Props> = ({
  size = 22,
  className = '',
  showLines = true,
}) => (
  <div className={`flex items-center justify-center gap-3 ${className}`}>
    {showLines && (
      <span className="h-[1px] w-16 sm:w-24 bg-gradient-to-r from-transparent via-[#c79a3b]/70 to-[#e8c15a]" />
    )}
    <PentangleEmblem size={size} />
    {showLines && (
      <span className="h-[1px] w-16 sm:w-24 bg-gradient-to-l from-transparent via-[#c79a3b]/70 to-[#e8c15a]" />
    )}
  </div>
);
