import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class LoginResponseDto {
  @ApiProperty({
    description: 'JWT access token (Bearer token)',
    example:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJULTAwMSIsImJpZCI6IkJSSy1BUldQIn0...',
  })
  @Expose()
  accessToken: string;
}
