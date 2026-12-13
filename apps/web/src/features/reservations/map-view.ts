import type { LatLng } from '@ev/shared';

export const MAP_ZOOMS = [1, 2, 4, 8] as const;
export type MapZoom = (typeof MAP_ZOOMS)[number];

export const MAP_RATIO = 647 / 1000;

const NEAR = 12;
const SPIDER_RADIUS = 17;
const OFFSCREEN = 10;

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapView {
  zoom: MapZoom;
  center: MapPoint;
}

export const WHOLE_UK: MapView = { zoom: 1, center: { x: 50, y: 50 } };

export function project(point: LatLng): MapPoint {
  const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return {
    x: ((point.lng + 7.5) / 9.7) * 100,
    y: ((mercator(58.7) - mercator(point.lat)) / (mercator(58.7) - mercator(50))) * 100,
  };
}

function clampCenter(center: MapPoint, zoom: MapZoom): MapPoint {
  const clamp = (value: number) => Math.min(100 - 50 / zoom, Math.max(50 / zoom, value));
  return { x: clamp(center.x), y: clamp(center.y) };
}

export function toScreen(point: MapPoint, view: MapView): MapPoint {
  return {
    x: (point.x - view.center.x) * view.zoom + 50,
    y: (point.y - view.center.y) * view.zoom + 50,
  };
}

export function zoomTo(view: MapView, zoom: MapZoom): MapView {
  return zoom === 1 ? WHOLE_UK : { zoom, center: clampCenter(view.center, zoom) };
}

export function nextZoom(zoom: MapZoom, step: 1 | -1): MapZoom {
  return MAP_ZOOMS[MAP_ZOOMS.indexOf(zoom) + step] ?? zoom;
}

export function panFrom(start: MapView, dx: number, dy: number): MapView {
  return {
    zoom: start.zoom,
    center: clampCenter(
      { x: start.center.x - dx / start.zoom, y: start.center.y - dy / start.zoom },
      start.zoom,
    ),
  };
}

export type LabelSide = 'r' | 'l' | 'b';

export interface MapPin {
  id: string;
  x: number;
  y: number;
  side: LabelSide;
  spread: boolean;
}

export interface MapGroup {
  ids: string[];
  key: string;
  x: number;
  y: number;
  target: { view: MapView; open: boolean };
}

export interface MapLeg {
  x: number;
  y: number;
  length: number;
  angle: number;
}

export interface MapMarks {
  pins: MapPin[];
  groups: MapGroup[];
  legs: MapLeg[];
}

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
