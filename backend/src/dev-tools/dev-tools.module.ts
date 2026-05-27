import { Module } from '@nestjs/common';
import { GatewayModule } from '../gateway/gateway.module';
import { PrismaModule } from '../shared/prisma/prisma.module';
import { SnapshotModule } from '../snapshot/snapshot.module';
import { DevToolsController } from './presentation/dev-tools.controller';
import { DevToolsService } from './application/dev-tools.service';

@Module({
  imports: [PrismaModule, SnapshotModule, GatewayModule],
  controllers: [DevToolsController],
  providers: [DevToolsService],
})
export class DevToolsModule {}
