// Errors shown as examples in the OpenAPI document (ApiErrorResponse renders them like the API).
import { ChargerNotFoundError } from './charger-not-found.error';
import { ChargerIdParamDto, ChargersQueryDto } from './charger.dto';

export const EXAMPLE_CHARGER_ID = '0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10';

/** A charger code where the id belongs, e.g. `/api/chargers/LDN-01`. */
export const INVALID_CHARGER_ID = ChargerIdParamDto.schema.safeParse({ id: 'LDN-01' }).error;

export const CHARGER_NOT_FOUND = new ChargerNotFoundError(EXAMPLE_CHARGER_ID);

/** A city name where the point belongs, e.g. `/api/chargers?near=London`. */
export const INVALID_NEAR = ChargersQueryDto.schema.safeParse({ near: 'London' }).error;
