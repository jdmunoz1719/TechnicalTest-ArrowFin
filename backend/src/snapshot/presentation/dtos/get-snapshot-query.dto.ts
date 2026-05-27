import { ApiProperty } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsTradingDate } from '../../../common/validators';

export class GetSnapshotQueryDto {
  @ApiProperty({
    description: 'Trading date in ISO 8601 format (optional, defaults to today)',
    example: '2026-05-26',
    required: false,
  })
  @IsOptional()
  @IsTradingDate()
  date?: string;
}
