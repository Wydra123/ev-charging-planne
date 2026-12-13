/** What the reservations need from the environment. */
export interface ReservationsConfig {
  /** Origin of the web app, for the link in the booking e-mail. */
  appUrl: string;
}

/** Injection token for {@link ReservationsConfig}; tests replace it. */
export const RESERVATIONS_CONFIG = Symbol('RESERVATIONS_CONFIG');
