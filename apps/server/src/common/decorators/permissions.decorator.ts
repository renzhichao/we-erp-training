import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Decorator that declares the permissions required to access an endpoint.
 * The PermissionsGuard will check these against the current user's permissions.
 *
 * @example
 * @RequirePermissions('purchase:order:create')
 * @Post()
 * createOrder() { ... }
 *
 * @example
 * @RequirePermissions('purchase:order:view', 'purchase:order:export')
 * @Get('export')
 * exportOrders() { ... }
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
