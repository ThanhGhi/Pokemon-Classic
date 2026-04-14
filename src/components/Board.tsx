import React, { forwardRef, useRef, useImperativeHandle } from 'react';
import { Cell } from './Cell';
import { COLS, Point } from '../utils/gameLogic';
import { PathCanvas } from './PathCanvas';

export type BoardProps = {
  board: (string | null)[][];
  selected: Point | null;
  hintCells: Point[];
  matchedCells: Point[];
  onCellClick: (r: number, c: number) => void;
};

export const Board = forwardRef<{ animatePath: (path: Point[], onDone: () => void) => void }, BoardProps>(
  ({ board, selected, hintCells, matchedCells, onCellClick }, ref) => {
    
    const boardRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<{ drawPath: (path: Point[], boardEl: HTMLElement, onDone: () => void) => void }>(null);

    useImperativeHandle(ref, () => ({
      animatePath(path, onDone) {
        if (canvasRef.current && boardRef.current) {
          canvasRef.current.drawPath(path, boardRef.current, onDone);
        } else {
          onDone();
        }
      }
    }));

    return (
      <div className="board-container" id="board-container">
        <PathCanvas ref={canvasRef} />
        <div 
          className="board" 
          id="board" 
          ref={boardRef}
          style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
        >
          {board.map((row, r) => 
            row.map((icon, c) => (
              <Cell 
                key={`${r}-${c}`} 
                r={r} 
                c={c} 
                icon={icon} 
                isSelected={selected?.r === r && selected?.c === c}
                isHint={hintCells.some(h => h.r === r && h.c === c)}
                isMatched={matchedCells.some(m => m.r === r && m.c === c)}
                onClick={onCellClick}
              />
            ))
          )}
        </div>
      </div>
    );
  }
);
