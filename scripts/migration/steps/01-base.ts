import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { OrganizationEntity } from '../../apps/server/src/modules/system/entities/organization.entity';
import { RoleEntity } from '../../apps/server/src/modules/system/entities/role.entity';
import { UserEntity } from '../../apps/server/src/modules/system/entities/user.entity';
import { CategoryEntity } from '../../apps/server/src/modules/base/category/entities/category.entity';
import { StyleEntity } from '../../apps/server/src/modules/base/style/entities/style.entity';
import { VendorEntity } from '../../apps/server/src/modules/base/vendor/entities/vendor.entity';
import { ConfigEntity } from '../../apps/server/src/modules/base/config/entities/config.entity';

export async function migrateBaseData(
  dataSource: DataSource,
  framework: MigrationFramework,
  oldSystemData: any,
): Promise<void> {
  const { organizations, roles, users, categories, styles, vendors, configs } = oldSystemData;

  await framework.executeStep('01-base', async () => {
    // 1. Organizations
    if (organizations && organizations.length > 0) {
      const orgRepo = dataSource.getRepository(OrganizationEntity);
      for (const org of organizations) {
        try {
          const newOrg = orgRepo.create({
            name: org.name,
            code: org.code,
            contact: org.contact,
            phone: org.phone,
            address: org.address,
            status: 'active',
          });

          const saved = await orgRepo.save(newOrg);
          await framework.saveIdMapping('organizations', org.id, saved.id);

          console.log(`✓ Migrated organization: ${org.name}`);
        } catch (error) {
          await framework.logError('organizations', org.id, error.message, error.stack, org, '01-base');
        }
      }
    }

    // 2. Roles
    if (roles && roles.length > 0) {
      const roleRepo = dataSource.getRepository(RoleEntity);
      for (const role of roles) {
        try {
          const newRole = roleRepo.create({
            name: role.name,
            code: role.code,
            description: role.description,
            status: 'active',
          });

          const saved = await roleRepo.save(newRole);
          await framework.saveIdMapping('roles', role.id, saved.id);

          console.log(`✓ Migrated role: ${role.name}`);
        } catch (error) {
          await framework.logError('roles', role.id, error.message, error.stack, role, '01-base');
        }
      }
    }

    // 3. Users
    if (users && users.length > 0) {
      const userRepo = dataSource.getRepository(UserEntity);
      const orgIdMap = await framework.getBatchNewIds('organizations', users.map(u => u.organizationId));

      for (const user of users) {
        try {
          const newUser = userRepo.create({
            username: user.username,
            password: await hashPassword(user.password),
            realName: user.realName,
            phone: user.phone,
            email: user.email,
            organizationId: orgIdMap.get(user.organizationId),
            roleId: user.roleId,
            status: user.status || 'active',
          });

          const saved = await userRepo.save(newUser);
          await framework.saveIdMapping('users', user.id, saved.id);

          console.log(`✓ Migrated user: ${user.username}`);
        } catch (error) {
          await framework.logError('users', user.id, error.message, error.stack, user, '01-base');
        }
      }
    }

    // 4. Categories
    if (categories && categories.length > 0) {
      const categoryRepo = dataSource.getRepository(CategoryEntity);

      const parentIdMap = new Map<string, string>();
      for (const category of categories.filter(c => c.level === 1)) {
        try {
          const newCategory = categoryRepo.create({
            name: category.name,
            code: category.code,
            parentId: null,
            level: 1,
            sortOrder: category.sortOrder ?? 0,
            status: 'active',
          });

          const saved = await categoryRepo.save(newCategory);
          await framework.saveIdMapping('categories', category.id, saved.id);
          parentIdMap.set(category.id, saved.id);

          console.log(`✓ Migrated category: ${category.name} (level 1)`);
        } catch (error) {
          await framework.logError('categories', category.id, error.message, error.stack, category, '01-base');
        }
      }

      for (const category of categories.filter(c => c.level === 2)) {
        try {
          const newParentId = parentIdMap.get(category.parentId);
          if (!newParentId) {
            await framework.logError('categories', category.id, `Parent ID ${category.parentId} not found`, null, category, '01-base');
            continue;
          }

          const newCategory = categoryRepo.create({
            name: category.name,
            code: category.code,
            parentId: newParentId,
            level: 2,
            sortOrder: category.sortOrder ?? 0,
            status: 'active',
          });

          const saved = await categoryRepo.save(newCategory);
          await framework.saveIdMapping('categories', category.id, saved.id);

          console.log(`✓ Migrated category: ${category.name} (level 2)`);
        } catch (error) {
          await framework.logError('categories', category.id, error.message, error.stack, category, '01-base');
        }
      }
    }

    // 5. Styles
    if (styles && styles.length > 0) {
      const styleRepo = dataSource.getRepository(StyleEntity);
      const categoryIdMap = await framework.getBatchNewIds('categories', styles.map(s => s.categoryId));

      for (const style of styles) {
        try {
          const newStyle = styleRepo.create({
            name: style.name,
            code: style.code,
            categoryId: categoryIdMap.get(style.categoryId),
            description: style.description,
            imageUrl: style.imageUrl,
            status: style.status || 'active',
          });

          const saved = await styleRepo.save(newStyle);
          await framework.saveIdMapping('styles', style.id, saved.id);

          console.log(`✓ Migrated style: ${style.name}`);
        } catch (error) {
          await framework.logError('styles', style.id, error.message, error.stack, style, '01-base');
        }
      }
    }

    // 6. Vendors
    if (vendors && vendors.length > 0) {
      const vendorRepo = dataSource.getRepository(VendorEntity);

      for (const vendor of vendors) {
        try {
          const newVendor = vendorRepo.create({
            name: vendor.name,
            code: vendor.code,
            contact: vendor.contact,
            phone: vendor.phone,
            address: vendor.address,
            bankName: vendor.bankName,
            bankAccount: vendor.bankAccount,
            remark: vendor.remark,
            status: vendor.status || 'active',
          });

          const saved = await vendorRepo.save(newVendor);
          await framework.saveIdMapping('vendors', vendor.id, saved.id);

          console.log(`✓ Migrated vendor: ${vendor.name}`);
        } catch (error) {
          await framework.logError('vendors', vendor.id, error.message, error.stack, vendor, '01-base');
        }
      }
    }

    // 7. Configs
    if (configs && configs.length > 0) {
      const configRepo = dataSource.getRepository(ConfigEntity);

      for (const config of configs) {
        try {
          const newConfig = configRepo.create({
            key: config.key,
            value: config.value,
            description: config.description,
            type: config.type || 'string',
          });

          await configRepo.save(newConfig);
          console.log(`✓ Migrated config: ${config.key}`);
        } catch (error) {
          await framework.logError('configs', config.key, error.message, error.stack, config, '01-base');
        }
      }
    }

    console.log('\n✅ Base data migration completed');
  });
}

async function hashPassword(plainPassword: string): Promise<string> {
  const bcrypt = require('bcrypt');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
}