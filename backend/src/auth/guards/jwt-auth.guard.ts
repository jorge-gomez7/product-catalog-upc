import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';
import { isJwtPayload, RequestWithUser } from '../auth.types';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*)$/;

/**
 * Guard global de autenticación (deny-by-default): toda ruta exige un JWT
 * válido salvo que se marque explícitamente con @Public().
 *
 * - Solo se acepta HS256 (evita `alg: none` y confusión de algoritmos).
 * - Se exige y valida `exp` (un token sin expiración se rechaza).
 * - Se valida la forma de los claims antes de confiar en ellos.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const match = BEARER.exec(request.headers.authorization ?? '');
    if (!match) {
      throw new UnauthorizedException({
        code: 'MISSING_TOKEN',
        message: 'Se requiere un token de acceso en la cabecera Authorization: Bearer',
      });
    }

    let payload: unknown;
    try {
      payload = await this.jwt.verifyAsync(match[1], { algorithms: ['HS256'] });
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw new UnauthorizedException({
          code: 'TOKEN_EXPIRED',
          message: 'La sesión expiró; inicie sesión nuevamente',
        });
      }
      throw this.invalidToken();
    }

    if (!isJwtPayload(payload)) throw this.invalidToken();

    request.user = { id: Number(payload.sub), username: payload.username, role: payload.role };
    return true;
  }

  private invalidToken(): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_TOKEN',
      message: 'Token de acceso inválido',
    });
  }
}
