import {
  EventSubscriber,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
} from 'typeorm';
import { PermissionEntity } from '../../modules/system/entities/permission.entity';
import { RoleEntity } from '../../modules/system/entities/role.entity';
import { UserEntity } from '../../modules/system/entities/user.entity';
import { RequestContext } from '../context/request-context';

type EntityConstructor = new (...args: unknown[]) => unknown;

const AUDIT_ENTITIES: EntityConstructor[] = [
  UserEntity,
  RoleEntity,
  PermissionEntity,
];

const AUDIT_ENTITY_SET = new Set<EntityConstructor>(AUDIT_ENTITIES);

@EventSubscriber()
export class AuditLogSubscriber implements EntitySubscriberInterface {
  // eslint-disable-next-line @typescript-eslint/ban-types
  private shouldAudit(entity: Function | string | undefined): boolean {
    return AUDIT_ENTITY_SET.has(entity as unknown as EntityConstructor);
  }

  afterInsert(event: InsertEvent<any>): void {
    if (!this.shouldAudit(event.metadata.target)) return;
    this.log('CREATE', event.metadata.targetName, event.entity?.id, event.entity);
  }

  afterUpdate(event: UpdateEvent<any>): void {
    if (!this.shouldAudit(event.metadata.target)) return;

    const changes = (event.updatedColumns ?? []).map((col) => ({
      column: col.propertyName,
      from: event.databaseEntity?.[col.propertyName],
      to: event.entity?.[col.propertyName],
    }));

    this.log('UPDATE', event.metadata.targetName, event.entity?.id, changes);
  }

  afterSoftRemove(event: RemoveEvent<any>): void {
    if (!this.shouldAudit(event.metadata.target)) return;
    this.log('DELETE', event.metadata.targetName, event.entity?.id, null);
  }

  private log(
    action: string,
    entityName: string,
    entityId: string | undefined,
    changes: unknown,
  ): void {
    const userId = RequestContext.getUserId();
    if (!userId) return;

    console.log(
      JSON.stringify({
        type: 'AUDIT_LOG',
        timestamp: new Date().toISOString(),
        userId,
        action,
        entityName,
        entityId,
        changes,
      }),
    );
  }
}
