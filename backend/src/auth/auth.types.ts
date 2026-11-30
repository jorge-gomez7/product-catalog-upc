import type { Request } from 'express';
import { UserRole } from '../generated/prisma/enums';

export { UserRole };

/** Claims firmados en el JWT. `exp` e `iat` se validan explícitamente. */
export interface JwtPayload {
  sub: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: UserRole;
}

export interface RequestWithUser extends Request {
  user?: AuthenticatedUser;
}

const ROLES: readonly string[] = Object.values(UserRole);

export function isJwtPayload(value: unknown): value is JwtPayload {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.sub === 'string' &&
    /^[1-9]\d{0,9}$/.test(p.sub) &&
    typeof p.username === 'string' &&
    p.username.length > 0 &&
    typeof p.role === 'string' &&
    ROLES.includes(p.role) &&
    typeof p.iat === 'number' &&
    typeof p.exp === 'number'
  );
}
