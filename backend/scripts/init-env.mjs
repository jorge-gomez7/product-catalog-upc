#!/usr/bin/env node
/**
 * Genera backend/.env a partir de .env.example con un JWT_SECRET aleatorio.
 *
 * - No sobrescribe un .env existente (usar --force para regenerarlo).
 * - El secreto se genera localmente y nunca se versiona.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const examplePath = join(backendRoot, '.env.example');
const targetPath = join(backendRoot, '.env');
const force = process.argv.includes('--force');

if (existsSync(targetPath) && !force) {
  console.log('backend/.env ya existe; no se modifica (usa --force para regenerarlo).');
  process.exit(0);
}

const secret = randomBytes(48).toString('base64url'); // 384 bits
const template = readFileSync(examplePath, 'utf8');

if (!/^JWT_SECRET=.*$/m.test(template)) {
  console.error('.env.example no contiene la clave JWT_SECRET.');
  process.exit(1);
}

const content = template.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`);
writeFileSync(targetPath, content, { encoding: 'utf8', mode: 0o600 });

console.log('backend/.env creado con un JWT_SECRET aleatorio de 384 bits.');
