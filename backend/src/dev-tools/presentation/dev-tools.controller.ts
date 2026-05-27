import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedTrader } from '../../common/decorators/current-trader.decorator';
import { CurrentTrader } from '../../common/decorators/current-trader.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { DevToolsService } from '../application/dev-tools.service';
import {
  SimulateFillRequestDto,
  SimulateFillResponseDto,
} from './dtos';

@ApiTags('dev-tools')
@ApiBearerAuth('access-token')
@Controller('dev-tools')
@UseGuards(JwtAuthGuard)
export class DevToolsController {
  constructor(private readonly devToolsService: DevToolsService) {}

  @Post('fills')
  @ApiOperation({
    summary: 'Simulate a new fill (dev-only)',
    description:
      'Development endpoint that simulates a new fill arriving for the authenticated trader\'s account. ' +
      'Persists the fill to database and triggers real-time WebSocket update for subscribed clients. ' +
      'Prevents simulation of fills on accounts from other brokers.',
  })
  @ApiResponse({
    status: 201,
    description: 'Fill simulated successfully',
    type: SimulateFillResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid fill parameters',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - missing or invalid JWT token',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - account does not belong to trader\'s broker',
  })
  async simulateFill(
    @Body() dto: SimulateFillRequestDto,
    @CurrentTrader() trader: AuthenticatedTrader,
  ): Promise<SimulateFillResponseDto> {
    // Service verifies accountId belongs to the requesting broker,
    // preventing cross-broker fill simulation
    return this.devToolsService.simulateFill(dto, trader.brokerId);
  }
}
