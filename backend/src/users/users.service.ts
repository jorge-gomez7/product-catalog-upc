import { Injectable } from '@nestjs/common';
import { User, UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

export const normalizeUsername = (username: string): string => username.trim().toLowerCase();

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  findActiveByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { username: normalizeUsername(username), isActive: true },
    });
  }

  /**
   * Crea el usuario si no existe. Es idempotente y nunca sobrescribe la
   * contraseña ni el rol de un usuario existente.
   */
  async ensureUser(
    username: string,
    password: string,
    role: UserRole,
  ): Promise<{ username: string; created: boolean }> {
    const normalized = normalizeUsername(username);
    const existing = await this.prisma.user.findUnique({ where: { username: normalized } });
    if (existing) return { username: normalized, created: false };

    const passwordHash = await this.passwords.hash(password);
    const result = await this.prisma.user.createMany({
      data: [{ username: normalized, passwordHash, role }],
      skipDuplicates: true, // tolera una ejecución concurrente
    });
    return { username: normalized, created: result.count === 1 };
  }
}
