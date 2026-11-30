import { Injectable } from '@nestjs/common';
import { Algorithm, hash, verify } from '@node-rs/argon2';

/**
 * Hash de contraseñas con Argon2id (parámetros recomendados por OWASP:
 * m=19 MiB, t=2, p=1). Las contraseñas nunca se almacenan ni se registran en claro.
 */
@Injectable()
export class PasswordService {
  private static readonly OPTIONS = {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  };

  hash(password: string): Promise<string> {
    return hash(password, PasswordService.OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      // Hash corrupto o con formato inesperado: se trata como credencial inválida.
      return false;
    }
  }
}
