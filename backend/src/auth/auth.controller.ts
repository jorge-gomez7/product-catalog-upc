import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ApiErrorResponses } from '../common/api-error-responses.decorator';
import { AuthenticatedUser } from './auth.types';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { CurrentUserDto, LoginResponseDto } from './dto/auth-responses.dto';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Inicia sesión y devuelve un JWT HS256 que incluye el rol del usuario.
   * Desviación documentada: POST con las credenciales en el cuerpo, no en la URL.
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiErrorResponses(400, 401, 429)
  login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.auth.login(dto.username, dto.password);
  }

  /**
   * El login por GET con credenciales en la query string se reemplazó por POST.
   * Se responde 405 con una indicación explícita; los parámetros no se leen.
   */
  @Public()
  @Get('login')
  @Header('Allow', 'POST')
  @ApiExcludeEndpoint()
  loginViaGet(): never {
    throw new HttpException(
      {
        code: 'METHOD_NOT_ALLOWED',
        message:
          'El inicio de sesión se realiza con POST /auth/login y las credenciales en el cuerpo JSON',
      },
      HttpStatus.METHOD_NOT_ALLOWED,
    );
  }

  /** Usuario autenticado (permite al Front adaptar la interfaz según el rol). */
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Usuario autenticado' })
  @ApiErrorResponses(401)
  me(@CurrentUser() user: AuthenticatedUser): CurrentUserDto {
    return user;
  }
}
