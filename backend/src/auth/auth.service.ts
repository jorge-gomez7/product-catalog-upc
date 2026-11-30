import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { durationToSeconds } from '../config/duration';
import { EnvironmentVariables } from '../config/env.validation';
import { PasswordService } from '../users/password.service';
import { UsersService } from '../users/users.service';
import { LoginResponseDto } from './dto/auth-responses.dto';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Autentica al usuario. Ante usuario inexistente, inactivo o contraseña
   * incorrecta responde el mismo error y ejecuta igualmente una verificación
   * Argon2 (contra un hash ficticio), para no revelar por el mensaje ni por el
   * tiempo de respuesta qué usuarios existen.
   */
  async login(username: string, password: string): Promise<LoginResponseDto> {
    const user = await this.users.findActiveByUsername(username);
    const passwordHash = user?.passwordHash ?? (await this.getDummyHash());
    const validPassword = await this.passwords.verify(passwordHash, password);

    if (!user || !validPassword) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Usuario o contraseña incorrectos',
      });
    }

    const accessToken = await this.jwt.signAsync({
      sub: String(user.id),
      username: user.username,
      role: user.role,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: durationToSeconds(this.config.get('JWT_EXPIRES_IN', { infer: true })),
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.passwords.hash(randomBytes(32).toString('hex'));
    return this.dummyHash;
  }
}
