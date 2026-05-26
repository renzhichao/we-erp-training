import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import * as request from 'supertest';
import { JwtService } from '@nestjs/jwt';

/**
 * Phase 1 Full Regression Test Suite
 *
 * Covers: Auth, System Management, Base Settings, Purchase, Inventory, Sales
 *
 * Run with: npm run test -- apps/server/test/regression/phase1.spec.ts
 */
describe('Phase 1 Regression Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let authToken: string;

  // Test user credentials
  const testUser = {
    username: 'test_admin',
    password: 'test123',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get<DataSource>(DataSource);
    jwtService = app.get<JwtService>(JwtService);

    // Login to get auth token
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send(testUser);

    authToken = loginResponse.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Authentication', () => {
    it('should login successfully with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send(testUser)
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body).toHaveProperty('user');
    });

    it('should reject login with invalid credentials', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'invalid', password: 'invalid' })
        .expect(401);
    });

    it('should refresh token successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'valid-refresh-token' })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
    });

    it('should access protected route with valid token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });

    it('should reject protected route without token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .expect(401);
    });
  });

  describe('System Management', () => {
    describe('User Management', () => {
      let testUserId: string;

      it('should create a new user', async () => {
        const response = await request(app.getHttpServer())
          .post('/api/v1/users')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            username: 'test_user_' + Date.now(),
            name: 'Test User',
            phone: '13800000000',
            email: 'test@example.com',
            organizationId: 'test-org-id',
            roleIds: ['test-role-id'],
          })
          .expect(201);

        testUserId = response.body.id;
        expect(response.body).toHaveProperty('id');
        expect(response.body.username).toContain('test_user_');
      });

      it('should get user list', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/v1/users')
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);

        expect(Array.isArray(response.body.items)).toBe(true);
        expect(response.body).toHaveProperty('total');
      });

      it('should get user by id', async () => {
        await request(app.getHttpServer())
          .get(`/api/v1/users/${testUserId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);
      });

      it('should update user', async () => {
        await request(app.getHttpServer())
          .patch(`/api/v1/users/${testUserId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({ name: 'Updated Test User' })
          .expect(200);
      });

      it('should delete user', async () => {
        await request(app.getHttpServer())
          .delete(`/api/v1/users/${testUserId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);
      });
    });

    describe('Role Management', () => {
      let testRoleId: string;

      it('should create a new role', async () => {
        const response = await request(app.getHttpServer())
          .post('/api/v1/roles')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            name: 'Test Role',
            description: 'Test role description',
            permissions: ['user:view', 'user:create'],
          })
          .expect(201);

        testRoleId = response.body.id;
        expect(response.body).toHaveProperty('id');
      });

      it('should get role list', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/v1/roles')
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);

        expect(Array.isArray(response.body)).toBe(true);
      });

      it('should delete role', async () => {
        await request(app.getHttpServer())
          .delete(`/api/v1/roles/${testRoleId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);
      });
    });
  });

  describe('Base Settings', () => {
    describe('Category Management', () => {
      let testCategoryId: string;

      it('should create a new category', async () => {
        const response = await request(app.getHttpServer())
          .post('/api/v1/categories')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            name: 'Test Category',
            code: 'TEST',
            parentId: null,
          })
          .expect(201);

        testCategoryId = response.body.id;
        expect(response.body).toHaveProperty('id');
      });

      it('should get category tree', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/v1/categories/tree')
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);

        expect(Array.isArray(response.body)).toBe(true);
      });

      it('should delete category', async () => {
        await request(app.getHttpServer())
          .delete(`/api/v1/categories/${testCategoryId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);
      });
    });

    describe('Vendor Management', () => {
      let testVendorId: string;

      it('should create a new vendor', async () => {
        const response = await request(app.getHttpServer())
          .post('/api/v1/vendors')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            name: 'Test Vendor',
            code: 'V001',
            phone: '13800000000',
            type: 'customer',
          })
          .expect(201);

        testVendorId = response.body.id;
        expect(response.body).toHaveProperty('id');
      });

      it('should get vendor list', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/v1/vendors')
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);

        expect(Array.isArray(response.body.items)).toBe(true);
      });
    });
  });

  describe('Purchase Management', () => {
    let testPurchaseId: string;

    it('should create a purchase order', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/purchase/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          orderNo: 'PO-' + Date.now(),
          vendorId: 'test-vendor-id',
          totalAmount: 10000,
          items: [
            {
              materialId: 'test-material-id',
              quantity: 10,
              unitPrice: 1000,
            },
          ],
        })
        .expect(201);

      testPurchaseId = response.body.id;
    });

    it('should get purchase order list', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/purchase/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(response.body.items)).toBe(true);
    });

    it('should approve purchase order', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/purchase/orders/${testPurchaseId}/approve`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('Inventory Management', () => {
    it('should get inventory list', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/inventory/materials')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(response.body.items)).toBe(true);
    });

    it('should get stock logs', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/inventory/stock-logs')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(response.body.items)).toBe(true);
    });
  });

  describe('Sales Management', () => {
    let testSaleId: string;

    it('should create a sale order', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/sales/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          orderNo: 'SO-' + Date.now(),
          customerId: 'test-customer-id',
          totalAmount: 5000,
          items: [
            {
              materialId: 'test-material-id',
              quantity: 1,
              unitPrice: 5000,
            },
          ],
        })
        .expect(201);

      testSaleId = response.body.id;
    });

    it('should get sale order list', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/sales/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(response.body.items)).toBe(true);
    });

    it('should confirm sale order', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/sales/orders/${testSaleId}/confirm`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });
});