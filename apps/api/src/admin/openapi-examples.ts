// Errors shown as examples in the OpenAPI document (ApiErrorResponse renders them like the API).
import { AdminOnlyError } from '../auth/auth.errors';
import { ActivityQueryDto } from './admin.dto';
import { NotANoShowError } from './not-a-no-show.error';

export const ADMIN_ONLY = new AdminOnlyError();

/** A source the log does not have. */
export const INVALID_ACTIVITY_QUERY = ActivityQueryDto.schema.safeParse({ source: 'SMS' }).error;

export const NOT_A_NO_SHOW = new NotANoShowError('ACTIVE');
