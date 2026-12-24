"use client";

import { useRef, useState, type CSSProperties } from "react";
import {
  fitItems,
  isOpening,
  ITEMS,
  newItem,
  placeItem,
  settle,
  shiftItem,
  turnItem,
  type Item,
} from "@/lib/interior";
import {
  findSpace,
  findZone,
  MAX_ZONE_NAME,
  itemsOf,
  MAX_ZONES,
  newZoneId,
  RULE,
  SEATING_LABEL,
  shiftZone,
  sizeOf,
  TEMPLATES,
  USE_LABEL,
  type Change,
  type Plan,
  type Rect,
  type Seating,
  type Size,
  type Zone,
  type ZoneUse,
} from "@/lib/plan";
import { Choice } from "./Choice";
import { labelSide, zoneBox } from "./FloorPlan";
import { InteriorPanel } from "./InteriorPanel";
import { isUpright, PlanSheet, planShape, SHEET_MARGIN } from "./PlanSheet";

type Shift = (across: number, down: number, change: Change) => void;

type Drag = { shift: Shift; change: Change; x: number; y: number };

type View = "zones" | "room";

const VIEWS: Record<View, string> = { zones: "Zones", room: "Room and furniture" };

const EASY_TO_GRAB = 1.4;

function grabArea({ x, y, w, h }: Rect): Rect {
  const width = Math.max(w, EASY_TO_GRAB);
  const height = Math.max(h, EASY_TO_GRAB);
  return { x: x + (w - width) / 2, y: y + (h - height) / 2, w: width, h: height };
}

const ARROWS: Record<string, readonly [across: number, down: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const entries = <K extends string, V>(record: Record<K, V>) => Object.entries(record) as [K, V][];

type HandleProps = {
  box: CSSProperties;
  label: string;
  hideLabel?: boolean;
  side?: string;
  step: number;
  selected: boolean;
  onSelect: () => void;
  onGrab: (event: React.PointerEvent, change: Change) => void;
  onShift: Shift;
};

function Handle(props: HandleProps) {
  const { box, label, hideLabel, side = "", step, selected, onSelect, onGrab, onShift } = props;
  return (
    <li style={{ ...box, zIndex: selected ? 1 : undefined }} className="zone-box">
      <button
        type="button"
        aria-pressed={selected}
        className={`zone-button size-full cursor-move touch-none flex-col items-start p-1 sm:p-2 ${side}`}
        onPointerDown={(event) => onGrab(event, "move")}
        onClick={onSelect}
        onKeyDown={(event) => {
          const arrow = ARROWS[event.key];
          if (!arrow) return;
          event.preventDefault();
          onSelect();
          onShift(arrow[0] * step, arrow[1] * step, event.shiftKey ? "size" : "move");
        }}
      >
        <span
          className={
            hideLabel
              ? "sr-only"
              : `max-w-full rounded-sm px-1.5 py-0.5 text-left text-xs leading-tight font-medium break-words sm:text-sm ${
                  selected ? "bg-ink text-paper" : "bg-paper"
                }`
          }
        >
          {label}
        </span>
      </button>
      {selected && (
        <span
          aria-hidden="true"
          onPointerDown={(event) => onGrab(event, "size")}
          className={`absolute grid cursor-nwse-resize touch-none place-items-center ${
            hideLabel ? "-right-5 -bottom-5 size-8" : "-right-3 -bottom-3 size-11"
          }`}
        >
          <span className="size-4 rounded-sm border-2 border-ink bg-paper" />
        </span>
      )}
    </li>
  );
}

type Props = {
  plan: Plan;
  onSave: (plan: Plan) => Promise<string | null>;
  onClose: () => void;
};

export function PlanEditor({ plan, onSave, onClose }: Props) {
  const [zones, setZones] = useState<Zone[]>(plan.zones);
  const [size, setSize] = useState<Size>(sizeOf(plan));
  const [items, setItems] = useState<readonly Item[]>(itemsOf(plan));
  const [view, setView] = useState<View>("zones");
  const [picked, setPicked] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(plan.zones[0]?.id ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const zone = findZone({ zones }, selected);

  const update = (id: string, change: Partial<Zone>) =>
    setZones((current) => current.map((z) => (z.id === id ? { ...z, ...change } : z)));

  const shiftFrom = (from: Zone): Shift => (across, down, change) => {
    const others = zones.filter((z) => z.id !== from.id);
    const by = [Math.round(across), Math.round(down)] as const;
    const next = shiftZone(from, others, ...by, change, isUpright(), size);
    if (next) update(from.id, { x: next.x, y: next.y, w: next.w, h: next.h });
  };

  const othersThan = (index: number) => items.filter((_, other) => other !== index);

  const change = (index: number, next: Item) =>
    setItems(settle(items.with(index, next), size));

  const shiftItemFrom = (index: number): Shift => (across, down, kind) =>
    change(
      index,
      shiftItem(items[index], othersThan(index), across, down, kind, isUpright(), size)
    );

  const grab = (event: React.PointerEvent, shift: Shift, kind: Change) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { shift, change: kind, x: event.clientX, y: event.clientY };
  };

  const pull = (event: React.PointerEvent) => {
    const held = drag.current;
    const box = frame.current?.getBoundingClientRect();
    if (!held || !box) return;
    const unit = box.width / ((isUpright() ? size.h : size.w) + SHEET_MARGIN * 2);
    held.shift((event.clientX - held.x) / unit, (event.clientY - held.y) / unit, held.change);
  };

  const release = () => {
    drag.current = null;
  };

  const resize = (next: Size) => {
    const outside = zones.find((z) => z.x + z.w > next.w || z.y + z.h > next.h);
    if (outside) {
      setProblem(`${outside.name || "A zone"} would be outside the room. Move it or make it smaller first.`);
      return;
    }
    setProblem(null);
    setItems(fitItems(items, size, next));
    setSize(next);
  };

  const place = (item: Item) => {
    const placed = placeItem(item, items, size);
    if (!placed) {
      setProblem("No wall has space for this. Remove or shorten a door or window first.");
      return;
    }
    setProblem(null);
    setItems(settle([...items, placed], size));
    setPicked(items.length);
  };

  const add = () => {
    const space = findSpace(zones, size);
    if (!space) {
      setProblem("There is no space left. Make a zone smaller first.");
      return;
    }
    const name = "New zone";
    const id = newZoneId(name, zones);
    setZones([...zones, { ...space, id, name, use: "quiet", seating: "tables" }]);
    setSelected(id);
    setProblem(null);
  };

  const remove = (id: string) => {
    const left = zones.filter((z) => z.id !== id);
    setZones(left);
    setSelected(left[0]?.id ?? null);
  };

  const save = async () => {
    if (zones.length === 0) {
      setProblem("Add at least one zone before saving.");
      return;
    }
    if (zones.some((z) => z.name.trim() === "")) {
      setProblem("Every zone needs a name.");
      return;
    }
    setBusy(true);
    const failure = await onSave({
      ...plan,
      size,
      items: [...items],
      zones: zones.map((z) => ({ ...z, name: z.name.trim() })),
    });
    setBusy(false);
    if (failure) setProblem(failure);
    else onClose();
  };

  return (
    <div className="room-grid" style={planShape(size)}>
      <div className="plan-fit">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 lg:flex-nowrap">
          <div>
            <h1 className="text-3xl leading-none font-medium tracking-[-0.03em] sm:text-5xl">
              Match the plan to your room
            </h1>
            <p className="mt-3 max-w-prose text-muted">
              Drag to move. Drag the corner to resize.{" "}
              <span className="pointer-coarse:hidden">
                Arrow keys move what is selected. Hold Shift to resize.
              </span>
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void save()}
              disabled={busy}
            >
              {busy ? "Saving" : "Save the plan"}
            </button>
          </div>
        </div>
        <p className="mt-3 min-h-6 font-medium" role="alert">
          {problem}
        </p>
        <fieldset className="mb-4">
          <legend className="sr-only">What to change</legend>
          <div className="segments">
            {entries<View, string>(VIEWS).map(([option, label]) => (
              <label key={option}>
                <input
                  type="radio"
                  name="plan-view"
                  className="sr-only"
                  checked={view === option}
                  onChange={() => setView(option)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div ref={frame} className="plan-frame" style={planShape(size)}>
          <PlanSheet plan={{ zones, size }} layer="floor" />
          <PlanSheet plan={{ zones, size, items: [...items] }} layer="drawing" />
          <ul onPointerMove={pull} onPointerUp={release} onPointerCancel={release}>
            {view === "zones"
              ? zones.map((z) => (
                  <Handle
                    key={z.id}
                    box={zoneBox(z, size)}
                    label={z.name || "Unnamed"}
                    side={labelSide(z, size)}
                    step={1}
                    selected={z.id === selected}
                    onSelect={() => setSelected(z.id)}
                    onGrab={(event, kind) => {
                      setSelected(z.id);
                      grab(event, shiftFrom(z), kind);
                    }}
                    onShift={shiftFrom(z)}
                  />
                ))
              : items.map((item, index) => (
                  <Handle
                    key={index}
                    box={zoneBox(grabArea(item), size)}
                    label={`${ITEMS[item.kind].label} ${items.slice(0, index + 1).filter(({ kind }) => kind === item.kind).length}`}
                    hideLabel
                    step={0.5}
                    selected={index === picked}
                    onSelect={() => setPicked(index)}
                    onGrab={(event, kind) => {
                      setPicked(index);
                      grab(event, shiftItemFrom(index), kind);
                    }}
                    onShift={shiftItemFrom(index)}
                  />
                ))}
          </ul>
        </div>
      </div>

      <div className="room-side">
        {view === "room" ? (
          <InteriorPanel
            size={size}
            item={picked === null ? undefined : items[picked]}
            count={items.length}
            filled={zones.some((z) => z.seating !== "open")}
            onResize={resize}
            onAdd={(kind) => place(newItem(kind, size))}
            onTurn={() =>
              picked !== null && change(picked, turnItem(items[picked], othersThan(picked), size))
            }
            onCopy={() => picked !== null && place(items[picked])}
            onRemove={() => {
              if (picked === null) return;
              setItems(settle(othersThan(picked), size));
              setPicked(null);
            }}
            onClear={() => setZones(zones.map((z) => ({ ...z, seating: "open" })))}
          />
        ) : zone ? (
          <div className="grid gap-5">
            <div>
              <label htmlFor="zone-name" className="block font-medium">
                Name
              </label>
              <input
                id="zone-name"
                value={zone.name}
                maxLength={MAX_ZONE_NAME}
                autoComplete="off"
                onChange={(event) => update(zone.id, { name: event.target.value })}
                className="field mt-2"
              />
            </div>
            <fieldset>
              <legend className="font-medium">House rule</legend>
              <div className="segments mt-2 w-full">
                {entries<ZoneUse, string>(USE_LABEL).map(([use, label]) => (
                  <label key={use}>
                    <input
                      type="radio"
                      name="zone-use"
                      className="sr-only"
                      checked={zone.use === use}
                      onChange={() => update(zone.id, { use })}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">{RULE[zone.use]}.</p>
            </fieldset>
            <Choice
              label="Furniture"
              value={zone.seating}
              options={entries<Seating, string>(SEATING_LABEL)}
              onChange={(seating) => update(zone.id, { seating: seating as Seating })}
            />
            <button type="button" className="btn" onClick={() => remove(zone.id)}>
              Remove {zone.name || "this zone"}
            </button>
          </div>
        ) : (
          <p className="text-muted">The room is empty. Add a zone or start from a layout below.</p>
        )}
        <div className={view === "zones" ? "grid gap-5" : "hidden"}>
          <button
            type="button"
            className="btn"
            onClick={add}
            disabled={zones.length >= MAX_ZONES}
          >
            Add a zone
          </button>
          <div>
            <p className="font-medium">Start over from a layout</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(TEMPLATES).map(([id, template]) => (
                <button
                  key={id}
                  type="button"
                  className="btn"
                  onClick={() => {
                    setZones(template.plan.zones);
                    setSize(sizeOf(template.plan));
                    setItems(itemsOf(template.plan));
                    setPicked(null);
                    setSelected(template.plan.zones[0].id);
                    setProblem(null);
                  }}
                >
                  {template.name}
                </button>
              ))}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setZones([]);
                  setItems(items.filter(isOpening));
                  setPicked(null);
                  setSelected(null);
                }}
              >
                Empty room
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
