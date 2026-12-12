import type { Charger, LatLng } from '@ev/shared';
import { Maximize, Minus, Plus, Zap } from 'lucide-react';
import { type PointerEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import {
  type LabelSide,
  type MapView,
  mapMarks,
  nextZoom,
  panFrom,
  project,
  toScreen,
  WHOLE_UK,
  zoomTo,
} from './map-view';
import { GREAT_BRITAIN, IRELAND, OUTLINE_BOX } from './uk-outline';

/** A pointer must move this far (px) before pressing on the map counts as dragging it. */
const DRAG_THRESHOLD = 3;

const LABEL_PLACE: Record<LabelSide, string> = {
  r: 'translate-x-[22px] -translate-y-1/2',
  l: 'translate-x-[calc(-100%-22px)] -translate-y-1/2',
  b: '-translate-x-1/2 translate-y-5',
};

const NEAREST_RING = 'shadow-[0_0_0_4px_rgb(36_86_230/0.85),0_2px_8px_rgb(0_0_0/0.2)]';

/**
 * The design's map of the UK with a pin per charger (D-189): a pin picks its charger, pins that
 * would overlap form a group that zooms in (or opens, at the closest zoom), and a zoomed map can
 * be dragged. With the visitor's location it shows „Ty” and a line to the nearest charger. The map
 * is a convenience for pointing: the list below picks the same chargers with the keyboard.
 */
export function ChargerMap({
  chargers,
  selectedId,
  onPick,
  location,
  km,
  nearestId,
}: {
  chargers: readonly Charger[];
  selectedId: string;
  onPick: (chargerId: string) => void;
  /** The visitor's position, when they share it. */
  location: LatLng | undefined;
  km: ReadonlyMap<string, number> | undefined;
  nearestId: string | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [view, setView] = useState<MapView>(WHOLE_UK);
  const [opened, setOpened] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; view: MapView; moved: boolean } | null>(null);

  const byId = useMemo(() => new Map(chargers.map((charger) => [charger.id, charger])), [chargers]);
  const items = useMemo(
    () => chargers.map((charger) => ({ id: charger.id, point: project(charger) })),
    [chargers],
  );
  const marks = mapMarks(items, view, opened);
  const sharedCity = (charger: Charger) =>
    chargers.filter((other) => other.city === charger.city).length > 1;

  const show = (next: MapView) => {
    setView(next);
    setOpened(null);
  };

  const pinLabel = (charger: Charger) =>
    [
      t('reservation.map.pin', { city: charger.city, name: charger.name, code: charger.code }),
      km?.has(charger.id) &&
        t('reservation.charger.km', { km: format.number(Math.round(km.get(charger.id) ?? 0)) }),
      charger.id === nearestId && t('reservation.map.nearest'),
    ]
      .filter(Boolean)
      .join(', ');

  const me = location && project(location);
  const meOnScreen = me && toScreen(me, view);
  const meVisible =
    meOnScreen !== undefined &&
    meOnScreen.x >= 0 &&
    meOnScreen.x <= 100 &&
    meOnScreen.y >= 0 &&
    meOnScreen.y <= 100;
  const nearest = nearestId === undefined ? undefined : byId.get(nearestId);
  const nearestPoint = nearest && project(nearest);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (view.zoom === 1 || (event.target as Element).closest('button')) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, view, moved: false };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const size = box.current?.getBoundingClientRect();
    if (!start || !size || size.width === 0 || size.height === 0) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.abs(dx) + Math.abs(dy) < DRAG_THRESHOLD) {
      return;
    }
    start.moved = true;
    setView(panFrom(start.view, (dx / size.width) * 100, (dy / size.height) * 100));
    setOpened(null);
  };
  const onPointerUp = () => {
    // A click on the map itself (no drag) closes an opened group.
    if (drag.current && !drag.current.moved) {
      setOpened(null);
    }
    drag.current = null;
    setDragging(false);
  };

  return (
    <div>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          'relative mt-1 overflow-hidden select-none',
          view.zoom > 1 ? 'touch-none' : 'touch-pan-y',
          view.zoom > 1 && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        )}
      >
        <div
          ref={box}
          className="relative mx-auto aspect-[647/1000] h-[300px] max-[560px]:h-[240px]"
        >
          <div
            aria-hidden
            className={cn(
              'absolute inset-0 origin-top-left',
              !dragging && 'transition-transform duration-350 ease-out',
            )}
            style={{
              transform: `translate(${50 - view.center.x * view.zoom}%, ${50 - view.center.y * view.zoom}%) scale(${view.zoom})`,
            }}
          >
            <svg
              viewBox={`0 0 ${OUTLINE_BOX.width} ${OUTLINE_BOX.height}`}
              className="absolute inset-0 block size-full overflow-visible"
            >
              <path
                d={IRELAND}
                className="fill-land2 stroke-coast"
                strokeWidth={4 / view.zoom}
                strokeLinejoin="round"
              />
              <path
                d={GREAT_BRITAIN}
                className="fill-land stroke-coast"
                strokeWidth={4 / view.zoom}
                strokeLinejoin="round"
              />
              {me && nearestPoint && (
                <line
                  x1={(me.x / 100) * OUTLINE_BOX.width}
                  y1={(me.y / 100) * OUTLINE_BOX.height}
                  x2={(nearestPoint.x / 100) * OUTLINE_BOX.width}
                  y2={(nearestPoint.y / 100) * OUTLINE_BOX.height}
                  className="stroke-ring"
                  strokeWidth={8 / view.zoom}
                  strokeDasharray={`${20 / view.zoom} ${16 / view.zoom}`}
                  strokeLinecap="round"
                  opacity={0.9}
                />
              )}
            </svg>
          </div>

          {marks.legs.map((leg) => (
            <span
              key={leg.angle}
              aria-hidden
              className="pointer-events-none absolute h-0.5 origin-left rounded-[1px] bg-ink opacity-45"
              style={{
                left: `${leg.x}%`,
                top: `${leg.y}%`,
                width: `${leg.length}%`,
                transform: `rotate(${leg.angle}deg)`,
              }}
            />
          ))}

          {marks.groups.map((group) => {
            const members = group.ids.flatMap((id) => byId.get(id) ?? []);
            const cities = [...new Set(members.map((charger) => charger.city))];
            const selected = group.ids.includes(selectedId);
            return (
              <div key={group.key}>
                <span
                  aria-hidden
                  className="pointer-events-none absolute translate-x-[26px] -translate-y-1/2 rounded-md border border-line bg-surface px-1.5 py-px text-xs font-semibold whitespace-nowrap text-ink"
                  style={{ left: `${group.x}%`, top: `${group.y}%` }}
                >
                  {cities.length === 1
                    ? cities[0]
                    : t('reservation.map.groupLabel', { n: group.ids.length })}
                </span>
                <button
                  type="button"
                  aria-label={t(
                    group.target.open ? 'reservation.map.groupOpen' : 'reservation.map.groupZoom',
                    {
                      n: group.ids.length,
                      names: members.map((charger) => charger.name).join(', '),
                    },
                  )}
                  onClick={() => {
                    setView(group.target.view);
                    setOpened(group.target.open ? group.key : null);
                  }}
                  className={cn(
                    'absolute flex size-[42px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-3 border-surface font-display text-base font-bold',
                    selected ? 'bg-cta text-cta-ink' : 'bg-ink text-mark-ink',
                    nearestId !== undefined && group.ids.includes(nearestId)
                      ? NEAREST_RING
                      : 'shadow-[0_2px_8px_rgb(0_0_0/0.25)]',
                  )}
                  style={{ left: `${group.x}%`, top: `${group.y}%` }}
                >
                  {group.ids.length}
                </button>
              </div>
            );
          })}

          {marks.pins.map((pin) => {
            const charger = byId.get(pin.id);
            if (!charger) {
              return null;
            }
            const selected = charger.id === selectedId;
            const label =
              pin.spread || (view.zoom >= 4 && sharedCity(charger)) ? charger.name : charger.city;
            return (
              <div key={pin.id}>
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute rounded-md border border-line bg-surface px-1.5 py-px text-xs whitespace-nowrap text-ink transition-[left,top] duration-350',
                    LABEL_PLACE[pin.side],
                    selected ? 'font-bold' : 'font-medium',
                    pin.spread && 'max-[560px]:hidden',
                  )}
                  style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                >
                  {label}
                </span>
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={pinLabel(charger)}
                  onClick={() => onPick(charger.id)}
                  className={cn(
                    'absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-[left,top,background-color,box-shadow] duration-350',
                    selected
                      ? 'border-cta-ink bg-cta text-cta-ink'
                      : 'border-ink bg-surface text-ink',
                    charger.id === nearestId ? NEAREST_RING : 'shadow-[0_2px_6px_rgb(0_0_0/0.18)]',
                  )}
                  style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                >
                  <Zap aria-hidden className="size-3.5 fill-current" strokeWidth={0} />
                </button>
              </div>
            );
          })}

          {meOnScreen && meVisible && (
            <div
              aria-hidden
              className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-350"
              style={{ left: `${meOnScreen.x}%`, top: `${meOnScreen.y}%` }}
            >
              <span className="absolute inset-0 animate-ripple rounded-full bg-ring/35" />
              <span className="absolute inset-0 rounded-full border-3 border-white bg-ring shadow-[0_1px_4px_rgb(0_0_0/0.3)]" />
              <span className="absolute top-1/2 right-[22px] -translate-y-1/2 rounded-md bg-ring px-1.5 py-px text-xs font-bold whitespace-nowrap text-white">
                {t('reservation.map.you')}
              </span>
            </div>
          )}
        </div>

        {meOnScreen && !meVisible && (
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute inline-flex -translate-y-1/2 items-center rounded-full bg-ring px-2.5 py-1 text-xs font-bold whitespace-nowrap text-white shadow-[0_2px_8px_rgb(0_0_0/0.2)] max-[560px]:hidden',
              meOnScreen.x < 0 ? 'left-1' : 'right-1',
            )}
            style={{ top: `${Math.min(80, Math.max(20, meOnScreen.y))}%` }}
          >
            {meOnScreen.x < 0 ? t('reservation.map.youLeft') : t('reservation.map.youRight')}
          </span>
        )}

        <div
          role="group"
          aria-label={t('reservation.map.zoom.label')}
          className="absolute top-2.5 right-2.5 flex flex-col gap-1.5"
        >
          <ZoomButton
            label={t('reservation.map.zoom.in')}
            disabled={view.zoom === 8}
            onClick={() => show(zoomTo(view, nextZoom(view.zoom, 1)))}
          >
            <Plus aria-hidden className="size-4.5" strokeWidth={2.4} />
          </ZoomButton>
          <ZoomButton
            label={t('reservation.map.zoom.out')}
            disabled={view.zoom === 1}
            onClick={() => show(zoomTo(view, nextZoom(view.zoom, -1)))}
          >
            <Minus aria-hidden className="size-4.5" strokeWidth={2.4} />
          </ZoomButton>
          <ZoomButton
            label={t('reservation.map.zoom.fit')}
            disabled={view.zoom === 1}
            onClick={() => show(WHOLE_UK)}
          >
            <Maximize aria-hidden className="size-4.5" />
          </ZoomButton>
        </div>
        <span
          aria-live="polite"
          className="pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-semibold"
        >
          {t(`reservation.map.zoom.level${view.zoom}`)}
        </span>
      </div>
      <p className="px-3.5 pt-2 text-xs text-muted-foreground">
        {view.zoom > 1 ? t('reservation.map.hintZoomed') : t('reservation.map.hint')}
      </p>
    </div>
  );
}

/** aria-disabled, not disabled: the focus stays on a button that reached the end of the zoom. */
function ZoomButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="flex size-10 items-center justify-center rounded-[10px] border border-line bg-surface text-ink shadow-[0_1px_4px_rgb(0_0_0/0.12)] aria-disabled:opacity-45"
    >
      {children}
    </button>
  );
}
