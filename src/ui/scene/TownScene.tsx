import { useEffect, useRef } from 'react';
import { isMotionReduced } from '../a11y/prefs';
import { buildTown, SCENE_HEIGHT, TownRenderer } from './town';

interface TownSceneProps {
  className?: string;
  isMoving?: boolean;
}

export function TownScene({ className, isMoving = true }: TownSceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = ref.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx) return;

    let renderer: TownRenderer | null = null;
    let frame = 0;
    let isVisible = true;
    const startedAt = performance.now();

    const resize = () => {
      const aspect = element.clientWidth / Math.max(1, element.clientHeight);
      const width = Math.max(240, Math.round(SCENE_HEIGHT * aspect));
      element.width = width;
      element.height = SCENE_HEIGHT;
      ctx.imageSmoothingEnabled = false;
      renderer = new TownRenderer(buildTown(width), width);
      renderer.draw(ctx, 0, false);
    };

    const loop = (now: number) => {
      frame = 0;
      if (!renderer || !isVisible) return;
      renderer.draw(ctx, (now - startedAt) / 1000, isMoving && !isMotionReduced());
      if (!isMotionReduced()) frame = requestAnimationFrame(loop);
    };

    const kick = () => {
      if (!frame && isVisible) frame = requestAnimationFrame(loop);
    };

    const sizer = new ResizeObserver(() => {
      resize();
      kick();
    });
    const watcher = new IntersectionObserver(([entry]) => {
      isVisible = entry?.isIntersecting ?? true;
      kick();
    });
    sizer.observe(element);
    watcher.observe(element);
    document.addEventListener('visibilitychange', kick);

    return () => {
      sizer.disconnect();
      watcher.disconnect();
      document.removeEventListener('visibilitychange', kick);
      cancelAnimationFrame(frame);
    };
  }, [isMoving]);

  return (
    <canvas
      ref={ref}
      className={['crisp', className].filter(Boolean).join(' ')}
      aria-hidden="true"
    />
  );
}
