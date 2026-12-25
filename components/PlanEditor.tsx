"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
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
  LENGTH_LIMITS,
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
import { Lead } from "./Lead";
import { isUpright, PlanSheet, planShape, SHEET_MARGIN } from "./PlanSheet";
import { Segments } from "./Segments";

/** Says whether the piece moved. */
type Shift = (across: number, down: number, change: Change) => boolean;

type Drag = { shift: Shift; change: Change; x: number; y: number; pointerId: number };

type View = "zones" | "room";

const VIEWS: Record<View, string> = { zones: "Zones", room: "Room and furniture" };

export const DISCARD = "Your changes to the plan are not saved. Discard them?";

const EASY_TO_GRAB = 1.4;
// Enough half-metre steps to cross the longest room.
const MOST_STEPS = LENGTH_LIMITS[1] * 2;

const layoutOf = (plan: Plan) => JSON.stringify([plan.zones, sizeOf(plan), itemsOf(plan)]);

const samePlace = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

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
        className={`zone-button size-full cursor-move flex-col items-start p-1 sm:p-2 ${
          selected ? "touch-none" : ""
        } ${side}`}
        onPointerDown={(event) => {
          // A finger on a zone that is not selected scrolls the page.
          if (selected || event.pointerType !== "touch") onGrab(event, "move");
        }}
        onClick={onSelect}
        onKeyDown={(event) => {
          const arrow = ARROWS[event.key];
          if (!arrow) return;
          event.preventDefault();
          onSelect();
          const kind = event.shiftKey ? "size" : "move";
          // When the next step is taken, go on to the first free place behind it.
          for (let by = step; by <= MOST_STEPS * step; by += step)
            if (onShift(arrow[0] * by, arrow[1] * by, kind)) break;
        }}
      >
        <span
          className={
            hideLabel
              ? "sr-only"
              : `tag max-w-full px-1.5 py-1 text-left text-xs leading-tight break-words sm:px-2 sm:text-sm ${
                  selected ? "tag-best" : ""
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
  unsavedRef: RefObject<boolean>;
  onSave: (plan: Plan) => Promise<string | null>;
  onClose: () => void;
};

export function PlanEditor({ plan, unsavedRef, onSave, onClose }: Props) {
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
  const resized = useRef<{ from: Size; items: readonly Item[]; fitted: readonly Item[] } | null>(null);
  const [opened, setOpened] = useState(() => layoutOf(plan));
  const zone = findZone({ zones }, selected);
  const changed = layoutOf({ zones, size, items: [...items] }) !== opened;

  useEffect(() => {
    unsavedRef.current = changed;
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (unsavedRef.current) event.preventDefault();
    };
    const onLink = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || link.target || event.ctrlKey || event.metaKey || event.shiftKey) return;
      unsavedRef.current = !confirm(DISCARD);
      if (!unsavedRef.current) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const onBack = (event: Event & { navigationType?: string }) => {
      if (event.navigationType !== "traverse" || !event.cancelable) return;
      if (!confirm(DISCARD)) event.preventDefault();
    };
    const { navigation } = window as { navigation?: EventTarget };
    addEventListener("beforeunload", warn);
    addEventListener("click", onLink, true);
    navigation?.addEventListener("navigate", onBack);
    return () => {
      unsavedRef.current = false;
      removeEventListener("beforeunload", warn);
      removeEventListener("click", onLink, true);
      navigation?.removeEventListener("navigate", onBack);
    };
  }, [unsavedRef, changed]);

  const update = (id: string, change: Partial<Zone>) =>
    setZones((current) => current.map((z) => (z.id === id ? { ...z, ...change } : z)));

  const shiftFrom = (from: Zone): Shift => (across, down, change) => {
    const others = zones.filter((z) => z.id !== from.id);
    const by = [Math.round(across), Math.round(down)] as const;
    const next = shiftZone(from, others, ...by, change, isUpright(), size);
    if (next) update(from.id, { x: next.x, y: next.y, w: next.w, h: next.h });
    return next !== null && !samePlace(next, from);
  };

  const othersThan = (index: number) => items.filter((_, other) => other !== index);

  const change = (index: number, next: Item) =>
    setItems(settle(items.with(index, next), size));

  const shiftItemFrom = (index: number): Shift => (across, down, kind) => {
    const from = items[index];
    const next = shiftItem(from, othersThan(index), across, down, kind, isUpright(), size);
    change(index, next);
    return !samePlace(next, from);
  };

  const grab = (event: React.PointerEvent, shift: Shift, kind: Change) => {
    event.stopPropagation();
    if (event.button !== 0 || drag.current) return;
    const { pointerId, clientX: x, clientY: y } = event;
    event.currentTarget.setPointerCapture(pointerId);
    drag.current = { shift, change: kind, x, y, pointerId };
  };

  const pull = (event: React.PointerEvent) => {
    const held = drag.current;
    const box = frame.current?.getBoundingClientRect();
    if (!held || !box || held.pointerId !== event.pointerId) return;
    const unit = box.width / ((isUpright() ? size.h : size.w) + SHEET_MARGIN * 2);
    held.shift((event.clientX - held.x) / unit, (event.clientY - held.y) / unit, held.change);
  };

  const release = (event: React.PointerEvent) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  const resize = (next: Size) => {
    const outside = zones.find((z) => z.x + z.w > next.w || z.y + z.h > next.h);
    if (outside) {
      setProblem(`${outside.name || "A zone"} would be outside the room. Move it or make it smaller first.`);
      return;
    }
    setProblem(null);
    // One drag of the slider gives many sizes. Each starts from the same pieces, so going back restores them.
    const first = resized.current?.fitted === items ? resized.current : { from: size, items };
    const fitted = fitItems(first.items, first.from, next);
    resized.current = { ...first, fitted };
    setItems(fitted);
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
    const id = newZoneId();
    setZones([...zones, { ...space, id, name: "New zone", use: "quiet", seating: "tables" }]);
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
    if (layoutOf(plan) !== opened) {
      setOpened(layoutOf(plan));
      setProblem("Someone else changed this plan while you edited it. Save again to replace it with yours.");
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
    if (failure) return setProblem(failure);
    unsavedRef.current = false;
    onClose();
  };

  return (
    <div
      className="room-grid"
      style={planShape(size)}
      inert={busy}
      onPointerDownCapture={() => setProblem(null)}
    >
      <div className="plan-fit">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 lg:flex-nowrap">
          <div>
            <Lead as="h1" title="Match the plan to your room.">
              <span className="hidden pointer-coarse:inline">Tap a piece to select it. </span>
              Drag to move. Drag the corner to resize.{" "}
              <span className="pointer-coarse:hidden">
                Arrow keys move what is selected. Hold Shift to resize.
              </span>
            </Lead>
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
        {/* On a phone the controls are far below the plan, so there it stays at the edge of the screen. */}
        <p
          role="alert"
          className="note mood-murmur mt-3 max-lg:fixed max-lg:inset-x-4 max-lg:bottom-4 max-lg:z-10 max-lg:empty:hidden lg:min-h-6 lg:bg-transparent lg:p-0"
        >
          {problem}
        </p>
        <div className="mb-4 max-w-md">
          <Segments
            name="plan-view"
            legend="What to change"
            hideLegend
            value={view}
            options={entries<View, string>(VIEWS)}
            onChange={setView}
          />
        </div>
        <div className="plan-card">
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
              <label htmlFor="zone-name" className="mb-1.5 block text-sm font-bold">
                Name
              </label>
              <input
                id="zone-name"
                value={zone.name}
                maxLength={MAX_ZONE_NAME}
                autoComplete="off"
                onChange={(event) => update(zone.id, { name: event.target.value })}
                className="field"
              />
            </div>
            <div>
              <Segments
                name="zone-use"
                legend="House rule"
                value={zone.use}
                options={entries<ZoneUse, string>(USE_LABEL)}
                onChange={(use) => update(zone.id, { use })}
              />
              <p className="mt-2 text-sm text-muted">{RULE[zone.use]}.</p>
            </div>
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
            <p className="font-bold">Start over from a layout</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(TEMPLATES).map(([id, template]) => (
                <button
                  key={id}
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (changed && !confirm(DISCARD)) return;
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
                  if (changed && !confirm(DISCARD)) return;
                  setZones([]);
                  setItems(settle(items.filter(isOpening), size));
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
