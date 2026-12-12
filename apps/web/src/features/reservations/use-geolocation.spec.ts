import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useGeolocation } from './use-geolocation';

type Success = (position: { coords: { latitude: number; longitude: number } }) => void;
type Failure = (error: { code: number }) => void;

/** Stands in for the browser's geolocation; the test answers the requests it keeps. */
function fakeGeolocation() {
  const requests: { success: Success; failure: Failure }[] = [];
  const getCurrentPosition = vi.fn(
    (success: Success, failure: Failure, _options?: PositionOptions) => {
      requests.push({ success, failure });
    },
  );
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
  return { requests, getCurrentPosition };
}

const at = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } });

describe('useGeolocation', () => {
  let geolocation: ReturnType<typeof fakeGeolocation>;

  beforeEach(() => {
    geolocation = fakeGeolocation();
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('asks for nothing until told to', () => {
    const { result } = renderHook(() => useGeolocation());

    expect(result.current.state).toEqual({ status: 'off' });
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('asks, then knows the location and that it is in the UK', () => {
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());
    expect(result.current.state).toEqual({ status: 'asking' });
    act(() => geolocation.requests[0]?.success(at(52.4862, -1.8904)));

    expect(result.current.state).toEqual({
      status: 'on',
      position: { lat: 52.4862, lng: -1.8904 },
      inUk: true,
    });
    // A coarse, recent fix is enough.
    expect(geolocation.getCurrentPosition.mock.calls[0]?.[2]).toMatchObject({
      enableHighAccuracy: false,
    });
  });

  it('knows a location outside the UK as such', () => {
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());
    act(() => geolocation.requests[0]?.success(at(50.0647, 19.945)));

    expect(result.current.state).toMatchObject({ status: 'on', inUk: false });
  });

  it.each([
    ['denied', 1],
    ['unavailable', 2],
    ['unavailable', 3],
  ])('is %s after error code %s', (status, code) => {
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());
    act(() => geolocation.requests[0]?.failure({ code }));

    expect(result.current.state).toEqual({ status });
  });

  it('is unavailable without geolocation in the browser', () => {
    Reflect.deleteProperty(navigator, 'geolocation');
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());

    expect(result.current.state).toEqual({ status: 'unavailable' });
  });

  it('forgets the location when turned off and ignores a late answer', () => {
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());
    act(() => result.current.turnOff());
    act(() => geolocation.requests[0]?.success(at(52.4862, -1.8904)));

    expect(result.current.state).toEqual({ status: 'off' });
  });

  it('counts only the answer to the last request', () => {
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.locate());
    act(() => result.current.locate());
    act(() => geolocation.requests[1]?.success(at(51.5, -0.12)));
    act(() => geolocation.requests[0]?.failure({ code: 1 }));

    expect(result.current.state).toMatchObject({ status: 'on', position: { lat: 51.5 } });
  });
});
