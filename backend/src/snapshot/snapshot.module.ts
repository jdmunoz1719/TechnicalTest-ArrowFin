import { Module } from '@nestjs/common';
import { PrismaModule } from '../shared/prisma/prisma.module';
import { SnapshotService } from './application/snapshot.service';
import { SnapshotRepository } from './core/ports/snapshot.repository.port';
import { PrismaSnapshotRepository } from './infrastructure/prisma-snapshot.repository';
import { SnapshotController } from './presentation/snapshot.controller';

@Module({
  imports: [PrismaModule],
  controllers: [SnapshotController],
  providers: [
    SnapshotService,
    // Bind the port (abstract class) to its Prisma adapter
    // To swap adapters (e.g. for testing), replace PrismaSnapshotRepository here
    {
      provide: SnapshotRepository,
      useClass: PrismaSnapshotRepository,
    },
  ],
  exports: [SnapshotService],
})
export class SnapshotModule {}
