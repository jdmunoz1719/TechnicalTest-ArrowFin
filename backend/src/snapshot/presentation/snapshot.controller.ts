import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedTrader } from '../../common/decorators/current-trader.decorator';
import { CurrentTrader } from '../../common/decorators/current-trader.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { SnapshotService } from '../application/snapshot.service';
import {
  GetSnapshotQueryDto,
  SnapshotResponseDto,
} from './dtos';

@ApiTags('snapshot')
@ApiBearerAuth('access-token')
@Controller('snapshot')
@UseGuards(JwtAuthGuard)
export class SnapshotController {
  constructor(private readonly snapshotService: SnapshotService) {}

  @Get(':accountId')
  @ApiOperation({
    summary: 'Get trader daily snapshot',
    description:
      'Returns the daily trading snapshot for the authenticated trader. ' +
      'The account ID in the path must match the trader\'s account in the JWT. ' +
      'Returns 403 if account is not accessible (prevents IDOR enumeration).',
  })
  @ApiParam({
    name: 'accountId',
    description: 'Account unique identifier',
    example: 'ACC-1001',
  })
  @ApiResponse({
    status: 200,
    description: 'Daily snapshot retrieved successfully',
    type: SnapshotResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - missing or invalid JWT token',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - account not accessible to this trader',
  })
  async getSnapshot(
    @Param('accountId') accountId: string,
    @Query() query: GetSnapshotQueryDto,
    @CurrentTrader() trader: AuthenticatedTrader,
  ): Promise<SnapshotResponseDto> {
    // Enforce: requested account must match JWT's account claim.
    // Prevents trader from requesting another trader's snapshot even with valid token.
    if (accountId !== trader.accountId) {
      throw new ForbiddenException('Account not accessible');
    }

    const tradeDate = query.date ? new Date(query.date) : new Date();

    const snapshot = await this.snapshotService.getDailySnapshot({
      traderId: trader.traderId,
      brokerId: trader.brokerId,
      accountId,
      tradeDate,
    });

    return SnapshotResponseDto.from(snapshot);
  }
}
