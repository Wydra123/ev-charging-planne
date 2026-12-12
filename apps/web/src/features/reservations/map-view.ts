import type { LatLng } from '@ev/shared';

/** The map's zoom levels, as in the design: the whole UK, a region, an area, a city. */
export const MAP_ZOOMS = [1, 2, 4, 8] as const;
export type MapZoom = (typeof MAP_ZOOMS)[number];

/** Width to height of the map (the outline's 647 × 1000 box). */
export const MAP_RATIO = 647 / 1000;

/** Marks closer than this (in % of the map's height on screen) would overlap: they form a group. */
const NEAR = 12;
/** How far an opened group's pins stand from its centre, in % of the map's height. */
const SPIDER_RADIUS = 17;
/** Marks this far outside the box (in %) are left out; nearer ones may still show a part. */
const OFFSCREEN = 10;

/** A place on the map, in % of the map's width (`x`) and height (`y`). */
export interface MapPoint {
  x: number;
  y: number;
}

/** What part of the map is on screen: the zoom and the map point in the middle of the box. */
export interface MapView {
  zoom: MapZoom;
  center: MapPoint;
}

export const WHOLE_UK: MapView = { zoom: 1, center: { x: 50, y: 50 } };

/**
 * Where a point lies on the map outline (D-189): Mercator, with the outline's edges at 7.5° W –
 * 2.2° E and 58.7° N – 50° N, as the design drew it. Points outside the UK land outside 0–100.
 */
export function project(point: LatLng): MapPoint {
  const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return {
    x: ((point.lng + 7.5) / 9.7) * 100,
    y: ((mercator(58.7) - mercator(point.lat)) / (mercator(58.7) - mercator(50))) * 100,
  };
}

/** Keeps the centre where the zoomed map still covers the whole box. */
function clampCenter(center: MapPoint, zoom: MapZoom): MapPoint {
  const clamp = (value: number) => Math.min(100 - 50 / zoom, Math.max(50 / zoom, value));
  return { x: clamp(center.x), y: clamp(center.y) };
}

/** Where a map point is on screen, in % of the box. */
export function toScreen(point: MapPoint, view: MapView): MapPoint {
  return {
    x: (point.x - view.center.x) * view.zoom + 50,
    y: (point.y - view.center.y) * view.zoom + 50,
  };
}

/** The view at another zoom around the same centre; the whole UK is always centred. */
export function zoomTo(view: MapView, zoom: MapZoom): MapView {
  return zoom === 1 ? WHOLE_UK : { zoom, center: clampCenter(view.center, zoom) };
}

/** The next zoom level in (`+1`) or out (`-1`), or the same one at the ends. */
export function nextZoom(zoom: MapZoom, step: 1 | -1): MapZoom {
  return MAP_ZOOMS[MAP_ZOOMS.indexOf(zoom) + step] ?? zoom;
}

/** The view dragged by `dx`, `dy` (in % of the box) from where the drag started. */
export function panFrom(start: MapView, dx: number, dy: number): MapView {
  return {
    zoom: start.zoom,
    center: clampCenter(
      { x: start.center.x - dx / start.zoom, y: start.center.y - dy / start.zoom },
      start.zoom,
    ),
  };
}

/** Where a pin's label goes: right, left or below it. */
export type LabelSide = 'r' | 'l' | 'b';

export interface MapPin {
  id: string;
  /** On screen, in % of the box. */
  x: number;
  y: number;
  side: LabelSide;
  /** One of an opened group's pins (its label is left out on narrow screens). */
  spread: boolean;
}

export interface MapGroup {
  ids: string[];
  /** Identifies the group, e.g. to remember that it is opened. */
  key: string;
  x: number;
  y: number;
  /** What a click does: a closer view where the pins stand apart, or opening the group there. */
  target: { view: MapView; open: boolean };
}

/** A line from an opened group's centre to one of its pins. */
export interface MapLeg {
  x: number;
  y: number;
  /** Length in % of the box's width. */
  length: number;
  angle: number;
}

export interface MapMarks {
  pins: MapPin[];
  groups: MapGroup[];
  legs: MapLeg[];
}

/**
 * The marks on screen for `items` in `view` (D-189): pins that would overlap form a group, drawn as
 * one mark with their number; the group `opened` (by key) shows its pins in a circle instead.
 * Marks far outside the box are left out.
 */
export function mapMarks(
  items: readonly { id: string; point: MapPoint }[],
  view: MapView,
  opened: string | null,
): MapMarks {
  const groups = groupItems(items, view.zoom);
  const pins: MapPin[] = [];
  const marks: MapGroup[] = [];
  const legs: MapLeg[] = [];

  for (const group of groups) {
    const center = toScreen(average(group.map((item) => item.point)), view);
    if (!isNearScreen(center)) {
      continue;
    }
    const [only] = group;
    if (only && group.length === 1) {
      const { x, y } = toScreen(only.point, view);
      pins.push({ id: only.id, x, y, side: 'r', spread: false });
      continue;
    }
    const key = group.map((item) => item.id).join('+');
    if (key === opened) {
      group.forEach((item, index) => {
        const angle = -Math.PI / 2 + (index * 2 * Math.PI) / group.length;
        pins.push({
          id: item.id,
          x: center.x + (SPIDER_RADIUS * Math.cos(angle)) / MAP_RATIO,
          y: center.y + SPIDER_RADIUS * Math.sin(angle),
          side: Math.cos(angle) < -0.2 ? 'l' : 'r',
          spread: true,
        });
        legs.push({
          x: center.x,
          y: center.y,
          length: SPIDER_RADIUS / MAP_RATIO,
          angle: (angle * 180) / Math.PI,
        });
      });
      continue;
    }
    marks.push({
      ids: group.map((item) => item.id),
      key,
      ...center,
      target: groupTarget(group, view),
    });
  }

  return { pins: placeLabels(pins, marks), groups: marks, legs };
}

/** Greedy grouping, as in the design: an item joins the first group with a mark too close. */
function groupItems<T extends { point: MapPoint }>(items: readonly T[], zoom: MapZoom): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const group = groups.find((members) =>
      members.some((member) => screenDistance(member.point, item.point, zoom) < NEAR),
    );
    if (group) {
      group.push(item);
    } else {
      groups.push([item]);
    }
  }
  return groups;
}

/** The first closer zoom at which the group's pins stand apart; at the closest, open the group. */
function groupTarget(group: readonly { point: MapPoint }[], view: MapView): MapGroup['target'] {
  const center = average(group.map((item) => item.point));
  const closest = MAP_ZOOMS[MAP_ZOOMS.length - 1] ?? 8;
  if (view.zoom >= closest) {
    return { view, open: true };
  }
  const apart = MAP_ZOOMS.find(
    (zoom) =>
      zoom > view.zoom &&
      group.every((a) =>
        group.every((b) => a === b || screenDistance(a.point, b.point, zoom) >= NEAR),
      ),
  );
  const zoom = apart ?? closest;
  return { view: { zoom, center: clampCenter(center, zoom) }, open: apart === undefined };
}

/** Labels go right, unless a mark to the right is in the way: then left, or below if both are. */
function placeLabels(pins: MapPin[], groups: readonly MapGroup[]): MapPin[] {
  const others = (pin: MapPin) =>
    [...pins.filter((other) => other !== pin), ...groups].filter(
      (other) => Math.abs(other.y - pin.y) < 8,
    );
  return pins.map((pin) => {
    if (pin.spread) {
      return pin;
    }
    const near = others(pin);
    const right = near.some((other) => other.x > pin.x && other.x - pin.x < 35);
    const left = near.some((other) => other.x < pin.x && pin.x - other.x < 35);
    return { ...pin, side: right ? (left ? 'b' : 'l') : 'r' };
  });
}

function screenDistance(a: MapPoint, b: MapPoint, zoom: number): number {
  return Math.hypot((a.x - b.x) * zoom * MAP_RATIO, (a.y - b.y) * zoom);
}

function average(points: readonly MapPoint[]): MapPoint {
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

function isNearScreen(point: MapPoint): boolean {
  return (
    point.x >= -OFFSCREEN &&
    point.x <= 100 + OFFSCREEN &&
    point.y >= -OFFSCREEN &&
    point.y <= 100 + OFFSCREEN
  );
}
