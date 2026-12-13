import { ChargerNotFoundError } from './charger-not-found.error';
import { ChargerIdParamDto, ChargersQueryDto } from './charger.dto';

export const EXAMPLE_CHARGER_ID = '0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10';

export const INVALID_CHARGER_ID = ChargerIdParamDto.schema.safeParse({ id: 'LDN-01' }).error;

export const CHARGER_NOT_FOUND = new ChargerNotFoundError(EXAMPLE_CHARGER_ID);

export const INVALID_NEAR = ChargersQueryDto.schema.safeParse({ near: 'London' }).error;
