import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser, UserRole } from '../auth.types';
import { RolesGuard } from './roles.guard';

const contextFor = (user?: AuthenticatedUser): ExecutionContext =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const admin: AuthenticatedUser = { id: 1, username: 'admin', role: UserRole.admin };
const manager: AuthenticatedUser = { id: 2, username: 'manager', role: UserRole.manager };

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const requireRoles = (roles?: UserRole[]) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);

  afterEach(() => jest.restoreAllMocks());

  it('permite a cualquier usuario autenticado las rutas sin @Roles (consultas)', () => {
    requireRoles(undefined);
    expect(guard.canActivate(contextFor(manager))).toBe(true);
  });

  it('permite al admin las rutas @Roles(admin)', () => {
    requireRoles([UserRole.admin]);
    expect(guard.canActivate(contextFor(admin))).toBe(true);
  });

  it('responde 403 al manager en rutas @Roles(admin)', () => {
    requireRoles([UserRole.admin]);
    expect(() => guard.canActivate(contextFor(manager))).toThrow(ForbiddenException);
  });

  it('responde 403 si no hay usuario en una ruta con rol requerido', () => {
    requireRoles([UserRole.admin]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(ForbiddenException);
  });
});
