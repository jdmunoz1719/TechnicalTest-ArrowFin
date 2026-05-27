import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class SimulateFillResponseDto {
  @ApiProperty({
    description: 'Unique fill identifier',
    example: 'FILL-f0a5c3d2-1234-5678-abcd',
  })
  @Expose()
  fillId: string;

  @ApiProperty({
    description: 'Account ID where fill was executed',
    example: 'ACC-1001',
  })
  @Expose()
  accountId: string;

  @ApiProperty({
    description: 'Instrument symbol',
    example: 'ES',
  })
  @Expose()
  instrumentSymbol: string;

  @ApiProperty({
    description: 'Side of the trade',
    example: 'BUY',
  })
  @Expose()
  side: string;

  @ApiProperty({
    description: 'Quantity executed',
    example: 5,
  })
  @Expose()
  quantity: number;

  @ApiProperty({
    description: 'Execution price',
    example: 5840.5,
  })
  @Expose()
  price: number;

  @ApiProperty({
    description: 'ISO timestamp when fill was executed',
    example: '2026-05-26T14:30:00.000Z',
  })
  @Expose()
  filledAt: string;

  @ApiProperty({
    description: 'Message indicating successful fill simulation',
    example: 'Fill simulated successfully',
  })
  @Expose()
  message: string;
}
