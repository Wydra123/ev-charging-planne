/**
 * Stands in for `matchMedia('(prefers-color-scheme: dark)')`, which jsdom does not have. Returns a
 * switch that changes the system's mode and tells the listeners, like the browser does.
 */
export function mockSystemDark(initiallyDark: boolean): { setDark(dark: boolean): void } {
  let dark = initiallyDark;
  const listeners = new Set<EventListener>();

  window.matchMedia = (query: string) => {
    const media: Pick<MediaQueryList, 'media' | 'addEventListener' | 'removeEventListener'> & {
      readonly matches: boolean;
    } = {
      media: query,
      get matches() {
        return dark;
      },
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        listeners.add(listener as EventListener);
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        listeners.delete(listener as EventListener);
      },
    };
    // The members the app uses; the rest of MediaQueryList is never read.
    return media as MediaQueryList;
  };

  return {
    setDark(value: boolean) {
      dark = value;
      for (const listener of listeners) {
        listener(new Event('change'));
      }
    },
  };
}
