import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Excepción explícita a la autenticación obligatoria (deny-by-default). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
