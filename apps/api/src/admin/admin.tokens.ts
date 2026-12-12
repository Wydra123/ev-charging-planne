/** What the admin panel's API needs from the environment. */
export interface AdminConfig {
  /** Origin of the web app, for the links in the e-mails. */
  appUrl: string;
}

/** Injection token for {@link AdminConfig}; tests replace it. */
export const ADMIN_CONFIG = Symbol('ADMIN_CONFIG');
