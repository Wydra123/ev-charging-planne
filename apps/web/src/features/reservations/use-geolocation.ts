import type { LatLng } from '@ev/shared';
import { useCallback, useRef, useState } from 'react';

import { isInUk } from './nearest-chargers';

/**
 * Where the visitor's location stands (D-188): not asked for (`off`), being found (`asking`),
 * known (`on`, in the UK or not), refused (`denied`) or impossible to get (`unavailable`: no
 * geolocation in the browser, no fix in time).
 */
export type GeolocationState =
  | { status: 'off' }
  | { status: 'asking' }
  | { status: 'on'; position: LatLng; inUk: boolean }
  | { status: 'denied' }
  | { status: 'unavailable' };

/** `GeolocationPositionError.PERMISSION_DENIED`; the constant is missing outside browsers. */
const PERMISSION_DENIED = 1;

const OPTIONS: PositionOptions = {
  // A town is close enough to sort chargers; a coarse fix is faster and spares the battery.
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 5 * 60_000,
};

/**
 * The visitor's location, asked for only when they press „Użyj mojej lokalizacji” (`locate`) and
 * kept in memory only: it is not sent anywhere or stored (D-188). `turnOff` forgets it, and an
 * answer that comes after that is ignored.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({ status: 'off' });
  // Numbers the requests, so only the answer to the last one counts.
  const request = useRef(0);

  const locate = useCallback(() => {
    const id = ++request.current;
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable' });
      return;
    }
    setState({ status: 'asking' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== request.current) return;
        const position = { lat: coords.latitude, lng: coords.longitude };
        setState({ status: 'on', position, inUk: isInUk(position) });
      },
      (error) => {
        if (id !== request.current) return;
        setState({ status: error.code === PERMISSION_DENIED ? 'denied' : 'unavailable' });
      },
      OPTIONS,
    );
  }, []);

  const turnOff = useCallback(() => {
    request.current += 1;
    setState({ status: 'off' });
  }, []);

  return { state, locate, turnOff };
}
