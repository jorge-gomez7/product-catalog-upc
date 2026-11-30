import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../config/env.validation';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '../generated/prisma/client';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const user: User = {
    id: 1,
    username: 'admin@prueba.local',
    passwordHash: '$argon2id$real',
    role: UserRole.admin,
    isActive: true,
    createdAt: new Date(),
  };

  let users: { findActiveByUsername: jest.Mock };
  let passwords: { hash: jest.Mock; verify: jest.Mock };
  let jwt: { signAsync: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    users = { findActiveByUsername: jest.fn() };
    passwords = {
      hash: jest.fn().mockResolvedValue('$argon2id$dummy'),
      verify: jest.fn(),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
    const config = { get: jest.fn().mockReturnValue('1h') };

    service = new AuthService(
      users as unknown as UsersService,
      passwords,
      jwt as unknown as JwtService,
      config as unknown as ConfigService<EnvironmentVariables, true>,
    );
  });

  it('emite el token con sub, username y rol, y la vigencia en segundos', async () => {
    users.findActiveByUsername.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(true);

    await expect(service.login('admin@prueba.local', 'Admin123!')).resolves.toEqual({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: '1',
      username: 'admin@prueba.local',
      role: UserRole.admin,
    });
  });

  it('rechaza una contraseña incorrecta con el error genérico', async () => {
    users.findActiveByUsername.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(false);

    await expect(service.login('admin@prueba.local', 'mala')).rejects.toMatchObject({
      response: { code: 'INVALID_CREDENTIALS', message: 'Usuario o contraseña incorrectos' },
    });
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('ante un usuario inexistente verifica contra un hash ficticio (tiempo constante) y responde igual', async () => {
    users.findActiveByUsername.mockResolvedValue(null);
    passwords.verify.mockResolvedValue(false);

    await expect(service.login('nadie@x.com', 'Admin123!')).rejects.toThrow(UnauthorizedException);
    expect(passwords.verify).toHaveBeenCalledWith('$argon2id$dummy', 'Admin123!');

    // El hash ficticio se calcula una sola vez.
    await expect(service.login('otro@x.com', 'x')).rejects.toThrow(UnauthorizedException);
    expect(passwords.hash).toHaveBeenCalledTimes(1);
  });
});
