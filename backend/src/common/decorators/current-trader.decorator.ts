import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthenticatedTrader {
  traderId: string;
  brokerId: string;
  accountId: string;
}

/**
 * Extracts the authenticated trader context from the JWT payload.
 * Usage: @CurrentTrader() trader: AuthenticatedTrader
 */
export const CurrentTrader = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedTrader => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
