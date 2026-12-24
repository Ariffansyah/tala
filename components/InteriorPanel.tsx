"use client";

import { isOpening, ITEMS, MAX_ITEMS, type Item, type ItemKind } from "@/lib/interior";
import { DEPTH_LIMITS, LENGTH_LIMITS, type Size } from "@/lib/plan";

const GROUPS: readonly (readonly [title: string, kinds: readonly ItemKind[]])[] = [
  ["Add to the building", ["door", "window", "wall", "closed", "stairs"]],
  [
    "Add furniture",
    ["tables", "desks", "computers", "booths", "pods", "lounge", "shelves", "counter", "plant"],
  ],
];

type LengthProps = {
  id: string;
  label: string;
  value: number;
  limits: readonly [low: number, high: number];
  onChange: (value: number) => void;
};

function Length({ id, label, value, limits: [min, max], onChange }: LengthProps) {
  return (
    <div>
      <label htmlFor={id} className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono text-muted tabular-nums">{value} m</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full"
      />
    </div>
  );
}

type Props = {
  size: Size;
  item: Item | undefined;
  count: number;
  filled: boolean;
  onResize: (size: Size) => void;
  onAdd: (kind: ItemKind) => void;
  onTurn: () => void;
  onCopy: () => void;
  onRemove: () => void;
  onClear: () => void;
};

export function InteriorPanel(props: Props) {
  const { size, item, count, filled, onResize, onAdd, onTurn, onCopy, onRemove, onClear } = props;
  const full = count >= MAX_ITEMS;
  return (
    <>
      {item ? (
        <section aria-labelledby="item-title" className="grid gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="item-title" className="text-lg font-medium">
              {ITEMS[item.kind].label}
            </h2>
            <p className="font-mono text-sm text-muted tabular-nums">
              {isOpening(item) ? `${item.w + item.h} m` : `${item.w} by ${item.h} m`}
            </p>
          </div>
          {item.kind === "closed" && (
            <p className="text-sm text-muted">
              Not part of the room. Put one in a corner to make the room L-shaped, or use it for a
              storeroom.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className="btn" onClick={onTurn}>
              {isOpening(item) ? "Next wall" : "Turn"}
            </button>
            <button type="button" className="btn" onClick={onCopy} disabled={full}>
              Copy
            </button>
            <button type="button" className="btn" onClick={onRemove}>
              Remove
            </button>
          </div>
        </section>
      ) : (
        <p className="text-muted">Select a piece on the plan to change it, or add one below.</p>
      )}
      <div className="grid gap-5">
        {GROUPS.map(([title, kinds]) => (
          <fieldset key={title}>
            <legend className="font-medium">{title}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {kinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="btn"
                  disabled={full}
                  onClick={() => onAdd(kind)}
                >
                  {ITEMS[kind].label}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="text-sm text-muted">
          {count} of {MAX_ITEMS} pieces placed.
          {filled && " Zones also fill themselves with furniture. Clear that to place every piece yourself."}
        </p>
        {filled && (
          <button type="button" className="btn" onClick={onClear}>
            Clear the automatic furniture
          </button>
        )}
      </div>
      <section aria-labelledby="size-title">
        <h2 id="size-title" className="font-medium">
          Room size
        </h2>
        <div className="mt-2 grid gap-2">
          <Length
            id="room-length"
            label="Long side"
            value={size.w}
            limits={LENGTH_LIMITS}
            onChange={(w) => onResize({ w, h: Math.min(size.h, w) })}
          />
          <Length
            id="room-depth"
            label="Short side"
            value={size.h}
            limits={[DEPTH_LIMITS[0], Math.min(DEPTH_LIMITS[1], size.w)]}
            onChange={(h) => onResize({ ...size, h })}
          />
        </div>
      </section>
    </>
  );
}
