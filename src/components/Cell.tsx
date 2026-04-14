import React, { memo } from 'react';

type CellProps = {
  r: number;
  c: number;
  icon: string | null;
  isSelected?: boolean;
  isHint?: boolean;
  isMatched?: boolean;
  onClick: (r: number, c: number) => void;
};

export const Cell = memo(({ r, c, icon, isSelected, isHint, isMatched, onClick }: CellProps) => {
  if (icon === null) {
    return <div className="cell empty"></div>;
  }

  let classNames = "cell";
  if (isSelected) classNames += " selected";
  if (isHint) classNames += " hint";
  if (isMatched) classNames += " matched";

  const isImage = icon.endsWith('.png');

  return (
    <div className={classNames} onClick={() => onClick(r, c)}>
      <div className="cell-inner">
        {isImage ? (
          <img src={icon} alt="sprite" className="sprite sprite-img" />
        ) : (
          <span className="sprite">{icon}</span>
        )}
      </div>
    </div>
  );
});
