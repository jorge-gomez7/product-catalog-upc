import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestWithUser, UserRole } from '../auth.types';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Guard global de autorización por rol. Se ejecuta después de JwtAuthGuard.
 * Las rutas sin @Roles() quedan disponibles para cualquier usuario autenticado.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (user && required.includes(user.role)) return true;

    throw new ForbiddenException({
      code: 'FORBIDDEN',
      message: 'No tiene permisos para realizar esta operación',
    });
  }
}
