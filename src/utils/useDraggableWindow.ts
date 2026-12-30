import { useCallback, useEffect, useRef, useState } from 'react';

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

const TOP_BAR_MIN_Y = 40;
const TASKBAR_RESERVE_Y = 44;
const EDGE_MARGIN_X = 8;

function clampPos(pos: Point, size: Size): Point {
  if (typeof window === 'undefined') return pos;
  const maxW = Math.min(size.width, Math.max(240, window.innerWidth - 16));
  const maxH = Math.min(size.height, Math.max(180, window.innerHeight - 88));
  const maxX = Math.max(EDGE_MARGIN_X, window.innerWidth - maxW - EDGE_MARGIN_X);
  const maxY = Math.max(TOP_BAR_MIN_Y, window.innerHeight - TASKBAR_RESERVE_Y - maxH);
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN_X, pos.x)),
    y: Math.min(maxY, Math.max(TOP_BAR_MIN_Y, pos.y)),
  };
}

export function useDraggableWindow(initialPos: Point, size: Size) {
  const [pos, setPos] = useState<Point>(() => clampPos(initialPos, size));
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, textarea, select, a')) return;
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: pos.x,
        origY: pos.y,
      };
      setIsDragging(true);
    },
    [pos.x, pos.y]
  );

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPos(
        clampPos(
          { x: dragRef.current.origX + dx, y: dragRef.current.origY + dy },
          sizeRef.current
        )
      );
    };
    const onUp = () => {
      dragRef.current = null;
      setIsDragging(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
    };
  }, [isDragging]);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPos(prev, sizeRef.current));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return { pos, isDragging, handleMouseDown };
}
