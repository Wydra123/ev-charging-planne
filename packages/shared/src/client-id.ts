import { z } from 'zod';

/** Header that identifies an anonymous client: the web app or the CLI (D-24). */
export const CLIENT_ID_HEADER = 'X-Client-Id';

/** A client id is a random UUID v4, generated once by the client and kept locally (D-24). */
export const ClientIdSchema = z.uuidv4();
