import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../auth.types';

export const ROLES_KEY = 'roles';

/** Restringe una ruta a los roles indicados (se evalúa después de autenticar). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
