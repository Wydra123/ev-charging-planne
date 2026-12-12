import { describe, expect, it } from 'vitest';

import { CHARGERS } from '@/test/chargers';

import {
  type MapView,
  mapMarks,
  nextZoom,
  panFrom,
  project,
  toScreen,
  WHOLE_UK,
  zoomTo,
} from './map-view';

/** The test chargers as map items, by code. */
const ITEMS = CHARGERS.map((charger) => ({ id: charger.code, point: project(charger) }));

describe('project', () => {
  it('places London and Edinburgh where the design drew them', () => {
    // The design's pins: King's Cross at 76.02 %, 83.86 %; Leith at 44.62 %, 33.68 %.
    const london = project({ lat: 51.5309, lng: -0.1233 });
    const edinburgh = project({ lat: 55.9758, lng: -3.17 });

    expect(london.x).toBeCloseTo(76.02, 0);
    expect(london.y).toBeCloseTo(83.86, 0);
    expect(edinburgh.x).toBeCloseTo(44.62, 0);
    expect(edinburgh.y).toBeCloseTo(33.68, 0);
  });

  it('puts a place outside the UK outside the map', () => {
    expect(project({ lat: 50.0647, lng: 19.945 }).x).toBeGreaterThan(100);
  });
});

describe('zooming and dragging', () => {
  it('keeps the zoomed map over the whole box', () => {
    const view = zoomTo({ zoom: 1, center: { x: 95, y: 2 } }, 2);

    expect(view).toEqual({ zoom: 2, center: { x: 75, y: 25 } });
    expect(toScreen({ x: 100, y: 0 }, view)).toEqual({ x: 100, y: 0 });
  });

  it('centres the whole UK', () => {
    expect(zoomTo({ zoom: 4, center: { x: 80, y: 80 } }, 1)).toEqual(WHOLE_UK);
  });

  it('steps between the zoom levels and stops at the ends', () => {
    expect(nextZoom(1, 1)).toBe(2);
    expect(nextZoom(4, 1)).toBe(8);
    expect(nextZoom(8, 1)).toBe(8);
    expect(nextZoom(1, -1)).toBe(1);
  });

  it('moves the centre against the drag, slower when zoomed in, within the edges', () => {
    const start: MapView = { zoom: 4, center: { x: 50, y: 50 } };

    expect(panFrom(start, 20, -8)).toEqual({ zoom: 4, center: { x: 45, y: 52 } });
    expect(panFrom(start, -400, 0).center.x).toBe(87.5);
  });
});

describe('mapMarks', () => {
  it('groups Bristol and Cardiff, which would overlap on the whole map', () => {
    const marks = mapMarks(ITEMS, WHOLE_UK, null);

    expect(marks.pins.map((pin) => pin.id).sort()).toEqual(['EDI-01', 'LDN-01', 'MAN-01']);
    expect(marks.groups.map((group) => group.ids)).toEqual([['BRS-01', 'CDF-01']]);
  });

  it('zooms a group in until its pins stand apart', () => {
    const [group] = mapMarks(ITEMS, WHOLE_UK, null).groups;

    expect(group?.target.open).toBe(false);
    expect(group?.target.view.zoom).toBe(4);
    const zoomed = group ? mapMarks(ITEMS, group.target.view, null) : undefined;
    expect(zoomed?.groups).toEqual([]);
    expect(zoomed?.pins.map((pin) => pin.id)).toEqual(expect.arrayContaining(['BRS-01', 'CDF-01']));
  });

  it('opens a group that stays together even at the closest zoom', () => {
    const twins = [
      { id: 'A', point: { x: 50, y: 50 } },
      { id: 'B', point: { x: 50.1, y: 50 } },
    ];

    const [group] = mapMarks(twins, WHOLE_UK, null).groups;
    expect(group?.target).toEqual({ view: { zoom: 8, center: { x: 50.05, y: 50 } }, open: true });

    const opened = mapMarks(twins, { zoom: 8, center: { x: 50.05, y: 50 } }, 'A+B');
    expect(opened.groups).toEqual([]);
    expect(opened.pins.map((pin) => [pin.id, pin.spread])).toEqual([
      ['A', true],
      ['B', true],
    ]);
    expect(opened.legs).toHaveLength(2);
  });

  it('leaves out marks far outside the box', () => {
    const view: MapView = { zoom: 8, center: { x: 76, y: 84 } };

    expect(mapMarks(ITEMS, view, null).pins.map((pin) => pin.id)).toEqual(['LDN-01']);
  });

  it('puts a label left of its pin when another mark is close on the right', () => {
    const marks = mapMarks(
      [
        { id: 'west', point: { x: 40, y: 50 } },
        { id: 'east', point: { x: 60, y: 50 } },
      ],
      WHOLE_UK,
      null,
    );

    expect(marks.pins.map((pin) => [pin.id, pin.side])).toEqual([
      ['west', 'l'],
      ['east', 'r'],
    ]);
  });
});
