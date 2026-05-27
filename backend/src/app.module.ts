import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { DevToolsModule } from './dev-tools/dev-tools.module';
import { GatewayModule } from './gateway/gateway.module';
import { PrismaModule } from './shared/prisma/prisma.module';
import { SnapshotModule } from './snapshot/snapshot.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SnapshotModule,
    GatewayModule,
    DevToolsModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
  ],
})
export class AppModule {}
