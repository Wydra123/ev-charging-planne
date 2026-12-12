import type { Charger, LatLng } from '@ev/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { CHARGERS } from '@/test/chargers';

import { ChargerMap } from './charger-map';
import { nearestChargers } from './nearest-chargers';

const BIRMINGHAM: LatLng = { lat: 52.4862, lng: -1.8904 };
const KRAKOW: LatLng = { lat: 50.0614, lng: 19.9366 };

/** The map with the form's part played by a state: a pin picks its charger. */
function MapWithPick({
  chargers = CHARGERS,
  location,
}: {
  chargers?: readonly Charger[];
  location?: LatLng;
}) {
  const [selectedId, setSelectedId] = useState('');
  const nearest = location && nearestChargers(chargers, location);
  return (
    <ChargerMap
      chargers={chargers}
      selectedId={selectedId}
      onPick={setSelectedId}
      location={location}
      km={nearest?.km}
      nearestId={nearest?.nearestId}
    />
  );
}

function renderMap(props: Parameters<typeof MapWithPick>[0] = {}) {
  const user = userEvent.setup();
  return { user, ...render(<MapWithPick {...props} />) };
}

const pin = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

describe('ChargerMap', () => {
  it('shows the whole UK with pins and the chargers too close together as one group', () => {
    renderMap();

    expect(screen.getByText('Cała Wielka Brytania')).toBeInTheDocument();
    expect(pin('Edinburgh · Waverley Market Street \\(EDI-01\\)')).toBeInTheDocument();
    expect(pin('London · King’s Cross Rapid \\(LDN-01\\)')).toBeInTheDocument();
    expect(pin('Manchester · Piccadilly Station \\(MAN-01\\)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Ładowarki (2): Temple Meads, Central Square — przybliż',
      }),
    ).toHaveTextContent('2');
    expect(screen.getByText('Ładowarki: 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Oddal mapę' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('picks the charger of a clicked pin', async () => {
    const { user } = renderMap();

    await user.click(pin('London'));

    expect(pin('London')).toHaveAttribute('aria-pressed', 'true');
    expect(pin('Edinburgh')).toHaveAttribute('aria-pressed', 'false');
  });

  it('zooms in on a clicked group until its chargers have their own pins', async () => {
    const { user } = renderMap();

    await user.click(screen.getByRole('button', { name: /^Ładowarki \(2\)/ }));

    expect(screen.getByText('Okolica ×4')).toBeInTheDocument();
    expect(pin('Bristol · Temple Meads')).toBeInTheDocument();
    expect(pin('Cardiff · Central Square')).toBeInTheDocument();
    expect(screen.getByText(/^Przeciągnij mapę/)).toBeInTheDocument();
  });

  it('steps through the zoom levels and back to the whole UK', async () => {
    const { user } = renderMap();
    const zoomIn = screen.getByRole('button', { name: 'Przybliż mapę' });

    await user.click(zoomIn);
    expect(screen.getByText('Region ×2')).toBeInTheDocument();
    await user.click(zoomIn);
    await user.click(zoomIn);
    expect(screen.getByText('Miasto ×8')).toBeInTheDocument();
    expect(zoomIn).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('button', { name: 'Oddal mapę' }));
    expect(screen.getByText('Okolica ×4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pokaż całą Wielką Brytanię' }));
    expect(screen.getByText('Cała Wielka Brytania')).toBeInTheDocument();
  });

  it('opens chargers at one place at the closest zoom and closes them on a click on the map', async () => {
    const london = CHARGERS.find((charger) => charger.code === 'LDN-01');
    if (!london) {
      throw new Error('The sample chargers have no LDN-01');
    }
    const twin: Charger = {
      ...london,
      id: '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a99',
      code: 'LDN-02',
      name: 'King’s Cross Fast',
    };
    const { user } = renderMap({ chargers: [...CHARGERS, twin] });

    // No zoom separates them, so the group goes straight to the closest zoom and opens.
    await user.click(
      screen.getByRole('button', {
        name: 'Ładowarki (2): King’s Cross Rapid, King’s Cross Fast — rozwiń',
      }),
    );

    expect(screen.getByText('Miasto ×8')).toBeInTheDocument();
    expect(pin('London · King’s Cross Rapid')).toBeInTheDocument();
    expect(pin('London · King’s Cross Fast')).toBeInTheDocument();

    const map = screen.getByText('Miasto ×8');
    fireEvent.pointerDown(map, { clientX: 100, clientY: 100 });
    fireEvent.pointerUp(map, { clientX: 100, clientY: 100 });

    expect(screen.getByRole('button', { name: /— rozwiń$/ })).toBeInTheDocument();
  });

  it('marks the visitor and their nearest charger', () => {
    renderMap({ location: BIRMINGHAM });

    expect(screen.getByText('Ty')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Manchester · Piccadilly Station (MAN-01), 113 km, najbliżej Ciebie',
      }),
    ).toBeInTheDocument();
    expect(pin('Edinburgh')).toHaveAccessibleName(
      'Edinburgh · Waverley Market Street (EDI-01), 394 km',
    );
  });

  it('points to a visitor outside the map from its edge', () => {
    renderMap({ location: KRAKOW });

    expect(screen.queryByText('Ty')).not.toBeInTheDocument();
    expect(screen.getByText('Ty →')).toBeInTheDocument();
  });
});
