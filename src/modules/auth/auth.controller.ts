import {
  Controller,
  Get,
  Post,
  Body,
  UsePipes,
  HttpCode,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ValidationPipe } from '../../common/pipes/validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  @UsePipes(new ValidationPipe())
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.phone, loginDto.password);
  }

  @Get('me')
  async me(@CurrentUser() user: JwtPayload) {
    if (!user?.userId) {
      throw new UnauthorizedException('Not authenticated');
    }
    return this.authService.getProfile(user.userId);
  }

  @Post('verify')
  @Public()
  @HttpCode(200)
  async verifyToken(@Headers('authorization') authHeader: string) {
    // Debug endpoint: tells you exactly what Postman is sending
    if (!authHeader) {
      return { valid: false, reason: 'No Authorization header received' };
    }
    return {
      valid: true,
      headerReceived: authHeader,
      tip: 'Use this exact format: Bearer YOUR_TOKEN_HERE',
    };
  }
}
