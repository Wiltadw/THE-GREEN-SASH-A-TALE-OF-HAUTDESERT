import React, { useRef, useState } from 'react';

interface MobileControlsProps {
  onMove: (x: number, y: number, sprint: boolean) => void;
  onInteract: () => void;
}

const JOYSTICK_SIZE = 144;
const DEAD_ZONE = 0.13;
const SPRINT_THRESHOLD = 0.68;

export const MobileControls: React.FC<MobileControlsProps> = ({ onMove, onInteract }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerId = useRef<number | null>(null);
  const sprintLocked = useRef(false);
  const [stick, setStick] = useState({ x: 0, y: 0 });

  const release = () => {
    pointerId.current = null;
    sprintLocked.current = false;
    setStick({ x: 0, y: 0 });
    onMove(0, 0, false);
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const radius = rect.width / 2;
    const dx = (clientX - (rect.left + radius)) / radius;
    const dy = (clientY - (rect.top + radius)) / radius;
    const distance = Math.hypot(dx, dy);
    const scale = distance > 1 ? 1 / distance : 1;
    const x = dx * scale;
    const y = dy * scale;

    // Sprint latches once the stick is pushed well above its neutral position.
    // It remains active until the finger is lifted, avoiding awkward hold gestures.
    if (y < -SPRINT_THRESHOLD) sprintLocked.current = true;

    const magnitude = Math.hypot(x, y);
    const normalized = magnitude < DEAD_ZONE ? { x: 0, y: 0 } : { x, y };
    setStick({ x: normalized.x, y: normalized.y });
    onMove(normalized.x, normalized.y, sprintLocked.current);
  };

  return (
    <div className="mobile-controls fixed inset-0 z-[60] pointer-events-none" aria-label="Touch game controls">
      <div
        ref={baseRef}
        className="mobile-joystick pointer-events-auto"
        onPointerDown={(event) => {
          if (pointerId.current !== null) return;
          event.preventDefault();
          pointerId.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          updateFromPointer(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (pointerId.current !== event.pointerId) return;
          event.preventDefault();
          updateFromPointer(event.clientX, event.clientY);
        }}
        onPointerUp={(event) => {
          if (pointerId.current !== event.pointerId) return;
          release();
        }}
        onPointerCancel={release}
        onLostPointerCapture={release}
        role="application"
        aria-label="Movement joystick. Push upward to sprint."
      >
        <div className="mobile-joystick-ring">
          <div className="mobile-joystick-thumb" style={{ transform: `translate(${stick.x * 42}px, ${stick.y * 42}px)` }} />
        </div>
        <span className="mobile-joystick-hint">MOVE · UP TO SPRINT</span>
      </div>

      <button
        type="button"
        className="mobile-interact pointer-events-auto"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={onInteract}
        aria-label="Interact"
      >
        <span className="mobile-interact-icon">✦</span>
        <span>INTERACT</span>
      </button>
    </div>
  );
};
