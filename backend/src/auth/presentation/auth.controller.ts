import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from '../application/auth.service';
import { LoginRequestDto, LoginResponseDto } from './dtos';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({
    summary: 'Login trader (dev-only)',
    description:
      'Development endpoint for obtaining a JWT token. ' +
      'In production, this would authenticate against an identity provider. ' +
      'Returns a JWT token to be used in Bearer authorization for protected endpoints.',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful - JWT token returned',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - missing or invalid traderId/accountId',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid credentials (trader/account not found)',
  })
  async login(@Body() dto: LoginRequestDto): Promise<LoginResponseDto> {
    const token = await this.authService.login(dto.traderId, dto.accountId);
    return { accessToken: token };
  }
}
