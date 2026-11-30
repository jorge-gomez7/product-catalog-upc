import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RequestWithUser } from '../auth.types';
import { JwtAuthGuard } from './jwt-auth.guard';

const SECRET = 's'.repeat(48);

function contextFor(request: Partial<RequestWithUser>): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: SECRET, verifyOptions: { algorithms: ['HS256'] } });
  const reflector = new Reflector();
  const guard = new JwtAuthGuard(reflector, jwt);

  const sign = (payload: object, options: Parameters<JwtService['sign']>[1] = {}) =>
    jwt.sign(payload, { algorithm: 'HS256', expiresIn: 60, ...options });

  afterEach(() => jest.restoreAllMocks());

  it('permite rutas @Public() sin token', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    await expect(guard.canActivate(contextFor({ headers: {} }))).resolves.toBe(true);
  });

  it('autentica un token válido y expone el usuario en la petición', async () => {
    const request: Partial<RequestWithUser> = {
      headers: {
        authorization: `Bearer ${sign({ sub: '7', username: 'admin@prueba.local', role: 'admin' })}`,
      },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 7, username: 'admin@prueba.local', role: 'admin' });
  });

  it.each([
    ['sin cabecera', undefined],
    ['esquema no Bearer', 'Token abc.def.ghi'],
    ['token vacío', 'Bearer '],
  ])('rechaza (MISSING_TOKEN): %s', async (_case, authorization) => {
    await expect(guard.canActivate(contextFor({ headers: { authorization } }))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('distingue un token expirado', async () => {
    const token = jwt.sign(
      { sub: '1', username: 'a', role: 'admin', exp: Math.floor(Date.now() / 1000) - 5 },
      { algorithm: 'HS256' },
    );
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toMatchObject({ response: { code: 'TOKEN_EXPIRED' } });
  });

  it.each([
    ['sin exp', () => jwt.sign({ sub: '1', username: 'a', role: 'admin' }, { algorithm: 'HS256' })],
    ['rol desconocido', () => sign({ sub: '1', username: 'a', role: 'root' })],
    ['sub no numérico', () => sign({ sub: 'abc', username: 'a', role: 'admin' })],
    [
      'firmado con HS512',
      () => sign({ sub: '1', username: 'a', role: 'admin' }, { algorithm: 'HS512' }),
    ],
    [
      'firmado con otro secreto',
      () =>
        new JwtService({ secret: 'x'.repeat(48) }).sign({
          sub: '1',
          username: 'a',
          role: 'admin',
          exp: 9e9,
        }),
    ],
  ])('rechaza (INVALID_TOKEN): %s', async (_case, build) => {
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${build()}` } })),
    ).rejects.toMatchObject({ response: { code: 'INVALID_TOKEN' } });
  });
});
