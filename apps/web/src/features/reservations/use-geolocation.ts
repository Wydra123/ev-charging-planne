import type { LatLng } from '@ev/shared';
import { useCallback, useRef, useState } from 'react';

import { isInUk } from './nearest-chargers';

export type GeolocationState =
  | { status: 'off' }
  | { status: 'asking' }
  | { status: 'on'; position: LatLng; inUk: boolean }
  | { status: 'denied' }
  | { status: 'unavailable' };

const PERMISSION_DENIED = 1;

const OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 5 * 60_000,
};

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({ status: 'off' });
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
