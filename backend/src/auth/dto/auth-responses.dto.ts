import { UserRole } from '../auth.types';

export class LoginResponseDto {
  /** JWT firmado con HS256 que incluye el rol del usuario. */
  accessToken!: string;
  /** @example Bearer */
  tokenType!: 'Bearer';
  /** Vigencia del token en segundos. @example 3600 */
  expiresIn!: number;
}

export class CurrentUserDto {
  /** @example 1 */
  id!: number;
  /** @example admin@prueba.local */
  username!: string;
  role!: UserRole;
}
