import React from 'react';
import { QuestState } from '../game/types';

interface Props {
  playerTileX: number;
  playerTileY: number;
  quest: QuestState;
  shieldIcon: string;
  onClose: () => void;
}

export const CastleMapSketch: React.FC<Props> = ({
  playerTileX,
  playerTileY,
  quest,
  shieldIcon,
  onClose,
}) => {
  // Map covers 50x38 castle tiles projected cleanly into a 250x190 SVG sketch
  const sx = (tx: number) => tx * 5;
  const sy = (ty: number) => ty * 5;

  const rooms = [
    { x: 2, y: 2, w: 13, h: 10, label: 'Library', mark: quest.keyBook ? '✓' : '', accent: '#3ce886' },
    { x: 18, y: 2, w: 14, h: 10, label: 'Vault', mark: quest.hasSash ? '✓' : '', accent: '#f2cf68' },
    { x: 35, y: 2, w: 13, h: 10, label: 'Gallery', mark: quest.keyPortrait ? '✓' : '', accent: '#3ce886' },
    { x: 2, y: 14, w: 13, h: 10, label: 'Dining Hall', mark: '', accent: '' },
    { x: 18, y: 14, w: 14, h: 10, label: 'Great Hall', mark: '', accent: '' },
    { x: 35, y: 14, w: 13, h: 10, label: 'Bedchamber', mark: '', accent: '' },
    { x: 2, y: 25, w: 4, h: 10, label: '', mark: '', accent: '' }, // Unexplained quiet alcove
    { x: 7, y: 25, w: 8, h: 10, label: 'Cellar', mark: '', accent: '' },
    { x: 17, y: 25, w: 16, h: 10, label: 'Entrance', mark: '', accent: '' },
    { x: 35, y: 25, w: 13, h: 10, label: 'Solar', mark: quest.keyCarpet ? '✓' : '', accent: '#3ce886' },
  ];

  const corridors = [
    // Horizontal
    [15, 5, 3, 3],
    [32, 5, 3, 3],
    [15, 17, 3, 3],
    [32, 17, 3, 3],
    [15, 28, 2, 3],
    [33, 28, 2, 3],
    [6, 25, 1, 2],
    [6, 33, 1, 2],
    // Vertical
    [4, 12, 2, 2],
    [11, 12, 2, 2],
    [20, 12, 2, 2],
    [28, 12, 2, 2],
    [37, 12, 2, 2],
    [44, 12, 2, 2],
    [4, 24, 2, 1],
    [11, 24, 2, 1],
    [23, 24, 4, 1],
    [37, 24, 2, 1],
    [44, 24, 2, 1],
  ];

  return (
    <div className="fixed bottom-4 right-4 z-20 pointer-events-auto bg-[#11141d]/92 border border-[#8c7446] p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.8)]">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="font-medieval text-[10px] tracking-[0.2em] uppercase text-[#e6c97a]">
          Hautdesert Plan
        </span>
        <button
          type="button"
          onClick={onClose}
          className="font-pixel text-[9px] text-[#9e947f] hover:text-white cursor-pointer"
          title="Close Map (M)"
        >
          [M] ✕
        </button>
      </div>

      <div className="relative w-[225px] h-[171px] sm:w-[250px] sm:h-[190px]">
        <svg viewBox="0 0 250 190" className="w-full h-full bg-[#0b0d14] border border-[#4a3f2d]">
          {/* Corridors */}
          {corridors.map(([x, y, w, h], i) => (
            <rect
              key={i}
              x={sx(x)}
              y={sy(y)}
              width={sx(w)}
              height={sy(h)}
              fill="#272c38"
            />
          ))}

          {/* Rooms */}
          {rooms.map((r, i) => (
            <g key={i}>
              <rect
                x={sx(r.x)}
                y={sy(r.y)}
                width={sx(r.w)}
                height={sy(r.h)}
                fill="#202530"
                stroke="#6b5a3b"
                strokeWidth="1"
              />
              {r.label && (
                <text
                  x={sx(r.x + r.w / 2)}
                  y={sy(r.y + r.h / 2) + 2}
                  textAnchor="middle"
                  fill="#cfc5ae"
                  fontSize="6.5"
                  fontFamily="Cinzel, Georgia, serif"
                >
                  {r.label}
                </text>
              )}
              {r.mark && (
                <text
                  x={sx(r.x + r.w - 1.8)}
                  y={sy(r.y + 2.7)}
                  textAnchor="middle"
                  fill={r.accent}
                  fontSize="7.5"
                  fontWeight="bold"
                >
                  {r.mark}
                </text>
              )}
            </g>
          ))}

          {/* South Castle Exit Gate indicator */}
          <rect
            x={sx(23)}
            y={sy(35) - 1}
            width={sx(4)}
            height={4}
            fill={quest.hasSash ? '#3ce886' : '#8fb1d9'}
          />
          <text
            x={sx(25)}
            y={sy(37.4)}
            textAnchor="middle"
            fill={quest.hasSash ? '#78f5af' : '#9fb8d6'}
            fontSize="5.8"
            fontFamily="Silkscreen, monospace"
          >
            EXIT ▼
          </text>
        </svg>

        {/* Sir Gawain shield marker (Lady Bertilak is intentionally NOT shown!) */}
        <img
          src={shieldIcon}
          alt="Sir Gawain"
          style={{
            left: `${(playerTileX / 50) * 100}%`,
            top: `${(playerTileY / 38) * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="absolute w-3.5 h-3.5 pixel-canvas drop-shadow-[0_0_4px_rgba(255,220,120,0.9)] pointer-events-none"
        />
      </div>
    </div>
  );
};
