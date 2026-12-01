import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

// "*" (cualquier origen, requerimiento original), lista de orígenes http(s) o vacío (ninguno).
const CORS_ORIGINS_FORMAT = /^\*?$|^https?:\/\/[^\s,*]+(,https?:\/\/[^\s,*]+)*$/;

/**
 * Contrato de configuración del backend. La aplicación no arranca si alguna
 * variable es inválida (fail fast), evitando ejecutar con valores inseguros.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @Matches(/^postgres(ql)?:\/\/.+/, {
    message: 'DATABASE_URL debe ser una cadena de conexión PostgreSQL',
  })
  DATABASE_URL!: string;

  @IsString()
  @MinLength(32, {
    message:
      'JWT_SECRET debe tener al menos 32 caracteres; ejecuta `npm run env:init` para generarlo',
  })
  JWT_SECRET!: string;

  @Matches(/^\d+[smhd]$/, {
    message: 'JWT_EXPIRES_IN debe tener el formato <número><s|m|h|d>, p. ej. 1h',
  })
  JWT_EXPIRES_IN = '1h';

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s/g, '') : value,
  )
  @Matches(CORS_ORIGINS_FORMAT, {
    message:
      'CORS_ORIGINS debe ser "*" o una lista de orígenes http(s) separados por comas (sin mezclar ambos)',
  })
  CORS_ORIGINS = '*';

  /**
   * Proxies de confianza para X-Forwarded-For (configuración `trust proxy` de Express).
   * Por defecto `loopback`: el servidor de Next.js (BFF) en la misma máquina puede
   * informar la IP real del cliente; un cliente remoto no puede falsearla.
   */
  @Matches(
    /^(false|(loopback|linklocal|uniquelocal|[0-9a-fA-F.:/]+)(,(loopback|linklocal|uniquelocal|[0-9a-fA-F.:/]+))*)$/,
    {
      message:
        'TRUST_PROXY debe ser false o una lista de IP/CIDR o presets de Express (loopback, linklocal, uniquelocal)',
    },
  )
  TRUST_PROXY = 'loopback';

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() === 'true' : value,
  )
  @IsBoolean()
  SWAGGER_ENABLED = false;

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(1000)
  LOGIN_RATE_LIMIT = 5;

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(86400)
  LOGIN_RATE_TTL_SECONDS = 60;

  /** Contraseñas de los usuarios de prueba creados por `npm run db:load` (opcionales). */
  @IsOptional()
  @IsString()
  @MinLength(8)
  SEED_ADMIN_PASSWORD?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  SEED_MANAGER_PASSWORD?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .map((message) => `  - ${message}`)
      .join('\n');
    throw new Error(`Configuración de entorno inválida:\n${details}`);
  }

  return env;
}
