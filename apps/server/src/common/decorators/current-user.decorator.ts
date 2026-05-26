import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Parameter decorator that extracts the current authenticated user
 * from the request object (set by JwtAuthGuard / JwtStrategy).
 *
 * Optionally pass a property name to extract a single field.
 *
 * @example
 * @Get('profile')
 * getProfile(@CurrentUser() user) {
 *   return user;
 * }
 *
 * @example
 * @Get('org')
 * getOrg(@CurrentUser('orgId') orgId: string) {
 *   return orgId;
 * }
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    return data ? user?.[data] : user;
  },
);
