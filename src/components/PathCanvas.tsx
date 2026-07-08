import React, { forwardRef, useImperativeHandle, useRef, useEffect } from 'react';
import { Point, COLS, ROWS } from '../utils/gameLogic';

export const PathCanvas = forwardRef<{ drawPath: (path: Point[], boardEl: HTMLElement, onDone: () => void) => void }>((props, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const resize = () => {
    if (!canvasRef.current) return;
    const parent = canvasRef.current.parentElement;
    if (parent) {
      canvasRef.current.width = parent.offsetWidth;
      canvasRef.current.height = parent.offsetHeight;
    }
  };

  useEffect(() => {
    window.addEventListener('resize', resize);
    // Call resize slightly delayed to ensure DOM is fully laid out
    setTimeout(resize, 50);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useImperativeHandle(ref, () => ({
    drawPath(path: Point[], boardEl: HTMLElement, onDone: () => void) {
      const cv = canvasRef.current;
      if (!cv) return onDone();
      
      const ctx = cv.getContext('2d');
      if (!ctx) return onDone();

      const bc = cv.parentElement!;
      // Need to recount dimension if it changed
      resize();

      const offsetX = boardEl.getBoundingClientRect().left - bc.getBoundingClientRect().left;
      const offsetY = boardEl.getBoundingClientRect().top - bc.getBoundingClientRect().top;

      const childElements = boardEl.children;
      const cols = COLS;
      
      const getCellCenter = (r: number, c: number) => {
        let maxR = Math.max(0, Math.min(ROWS - 1, r));
        let maxC = Math.max(0, Math.min(COLS - 1, c));
        const index = maxR * cols + maxC;
        const el = childElements[index] as HTMLElement;
        if (!el) return null;
        
        const bRect = boardEl.getBoundingClientRect();
        const eRect = el.getBoundingClientRect();
        
        let cx = eRect.left - bRect.left + eRect.width / 2 + offsetX;
        let cy = eRect.top - bRect.top + eRect.height / 2 + offsetY;

        const cellH = eRect.height + 3;
        const cellW = eRect.width + 3;

        if (r < 0) cy -= cellH * Math.abs(r);
        if (r >= ROWS) cy += cellH * (r - (ROWS - 1));
        if (c < 0) cx -= cellW * Math.abs(c);
        if (c >= COLS) cx += cellW * (c - (COLS - 1));
        
        return { x: cx, y: cy };
      };

      const pts = path.map(p => getCellCenter(p.r, p.c)).filter(Boolean) as {x: number, y: number}[];
      if (pts.length === 0) return onDone();

      let progress = 0;
      const total = pts.length - 1;
      const speed = 0.08;

      const animLine = () => {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.strokeStyle = '#39FF14';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = '#39FF14';
        ctx.shadowBlur = 8;
        ctx.setLineDash([6, 3]);
        ctx.lineDashOffset = -progress * 20;

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        const drawn = Math.min(progress * total, total);
        for (let i = 1; i <= total; i++) {
          if (i <= drawn) {
            ctx.lineTo(pts[i].x, pts[i].y);
          } else {
            const frac = drawn - (i - 1);
            const px = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * frac;
            const py = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * frac;
            ctx.lineTo(px, py);
            break;
          }
        }
        ctx.stroke();

        const headIdx = Math.min(Math.floor(progress * total), total - 1);
        const frac = (progress * total) - headIdx;
        const nextPt = pts[headIdx + 1] || pts[headIdx];
        const hx = pts[headIdx].x + (nextPt.x - pts[headIdx].x) * frac;
        const hy = pts[headIdx].y + (nextPt.y - pts[headIdx].y) * frac;
        
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 14;
        ctx.fill();

        progress += speed;
        if (progress < 1.05) {
          requestAnimationFrame(animLine);
        } else {
          setTimeout(() => {
            ctx.clearRect(0, 0, cv.width, cv.height);
            onDone();
          }, 120);
        }
      };
      
      animLine();
    }
  }));

  return <canvas ref={canvasRef} className="path-canvas"></canvas>;
});

