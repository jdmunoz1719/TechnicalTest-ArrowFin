import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginRequestDto {
  @ApiProperty({
    description: 'Trader unique identifier (dev-only)',
    example: 'T-001',
  })
  @IsNotEmpty({ message: 'traderId is required' })
  @IsString()
  @MaxLength(50)
  traderId: string;

  @ApiProperty({
    description: 'Account unique identifier',
    example: 'ACC-1001',
  })
  @IsNotEmpty({ message: 'accountId is required' })
  @IsString()
  @MaxLength(50)
  accountId: string;
}
