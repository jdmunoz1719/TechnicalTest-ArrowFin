import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SimulateFillRequestDto {
  @ApiProperty({
    description: 'Account unique identifier',
    example: 'ACC-1001',
  })
  @IsString()
  @IsNotEmpty({ message: 'accountId is required' })
  @MaxLength(50)
  accountId: string;

  @ApiProperty({
    description: 'Instrument symbol to trade',
    example: 'ES',
  })
  @IsString()
  @IsNotEmpty({ message: 'instrumentSymbol is required' })
  @MaxLength(20)
  instrumentSymbol: string;

  @ApiProperty({
    description: 'Side of the trade',
    enum: ['BUY', 'SELL'],
    example: 'BUY',
  })
  @IsEnum(['BUY', 'SELL'], {
    message: 'side must be either BUY or SELL',
  })
  side: 'BUY' | 'SELL';

  @ApiProperty({
    description: 'Quantity to trade (minimum 1, maximum 10000)',
    example: 5,
  })
  @IsInt({ message: 'quantity must be an integer' })
  @Min(1, { message: 'quantity must be at least 1' })
  @Max(10000, { message: 'quantity cannot exceed 10000' })
  quantity: number;

  @ApiProperty({
    description: 'Execution price per unit (minimum 0.0001)',
    example: 5840.5,
  })
  @IsNumber(
    { maxDecimalPlaces: 4 },
    { message: 'price must be a number with max 4 decimal places' },
  )
  @Min(0.0001, { message: 'price must be greater than 0' })
  @Max(999999.9999, { message: 'price is too high' })
  price: number;
}
