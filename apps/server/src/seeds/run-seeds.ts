import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { seedCategories } from './category.seeds';
import { seedConfigs } from './config.seeds';
import { seedPermissions } from './permission.seeds';
import { seedRolePermissions, seedRoles } from './role.seeds';
import { seedUsers } from './user.seeds';
import { seedLabels } from './label.seeds';

config({ path: ['.env.local', '.env'] });

async function runSeeds(): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'we_erp',
    synchronize: false,
  });

  try {
    await dataSource.initialize();
    console.log('Database connected for seeding');

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      console.log('\nRunning seeds...\n');

      // Seed in dependency order
      console.log('1. Seeding categories...');
      await seedCategories(queryRunner);

      console.log('2. Seeding roles...');
      await seedRoles(queryRunner);

      console.log('3. Seeding permissions...');
      await seedPermissions(queryRunner);

      console.log('4. Seeding users...');
      await seedUsers(queryRunner);
      await seedRolePermissions(queryRunner);

      console.log('5. Seeding configs...');
      await seedConfigs(queryRunner);

      console.log('6. Seeding labels...');
      await seedLabels(queryRunner);

      await queryRunner.commitTransaction();
      console.log('\nAll seeds completed successfully!');
    } catch (error) {
      await queryRunner.rollbackTransaction();
      console.error('\nSeed failed, transaction rolled back:', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  } finally {
    await dataSource.destroy();
  }
}

runSeeds().catch((error) => {
  console.error('Seed execution failed:', error);
  process.exit(1);
});
