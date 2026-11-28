import { useRef, useState } from 'react';
import type { PipLook } from '../../core/avatar';
import { Pip, type PipMood } from './Pip';

const LAYERS = 7;

interface Pip3DProps {
  look?: PipLook;
  mood?: PipMood;
  scale?: number;
  autoSpin?: boolean;
}

export function Pip3D({ look, mood = 'wow', scale = 8, autoSpin = true }: Pip3DProps) {
  const [angle, setAngle] = useState(-24);
  const [isDragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; start: number } | null>(null);

  const onPointerDown = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start: angle };
    setDragging(true);
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if (drag.current) setAngle(drag.current.start + (event.clientX - drag.current.x) * 0.8);
  };
  const stop = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') setAngle((a) => a - 15);
    if (event.key === 'ArrowRight') setAngle((a) => a + 15);
  };

  return (
    <div
      className={`pip3d ${autoSpin && !isDragging ? 'pip3d--spin' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label="Spin Pip. Use left and right arrow keys."
      aria-valuenow={Math.round(((angle % 360) + 360) % 360)}
      aria-valuemin={0}
      aria-valuemax={359}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
    >
      <div className="pip3d__turntable">
        <div className="pip3d__model" style={{ transform: `rotateX(-8deg) rotateY(${angle}deg)` }}>
          {Array.from({ length: LAYERS }, (_, i) => (
            <div
              key={i}
              className="pip3d__layer"
              aria-hidden={i !== LAYERS - 1}
              style={{
                transform: `translateZ(${(i - LAYERS / 2) * scale * 0.45}px)`,
                filter: i === LAYERS - 1 ? undefined : `brightness(${0.35 + (i / LAYERS) * 0.45})`,
              }}
            >
              <Pip look={look} mood={mood} scale={scale} tracking={i === LAYERS - 1} />
            </div>
          ))}
        </div>
      </div>
      <div className="pip3d__shadow" aria-hidden="true" />
    </div>
  );
}
