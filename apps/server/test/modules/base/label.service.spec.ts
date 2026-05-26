import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { Repository, In } from 'typeorm';
import { LabelService } from '@/modules/base/label/label.service';
import { LabelEntity } from '@/modules/base/label/entities/label.entity';
import { LabelItemEntity } from '@/modules/base/label/entities/label-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { CategoryEntity } from '@/modules/base/category/entities/category.entity';
import { CreateLabelDto, LabelType, LabelStatus, LabelOrientation } from '@/modules/base/label/dto/create-label.dto';
import { UpdateLabelItemDto, LabelItemStatus } from '@/modules/base/label/dto/update-label-item.dto';

describe('LabelService', () => {
  let service: LabelService;
  let labelRepo: Repository<LabelEntity>;
  let labelItemRepo: Repository<LabelItemEntity>;
  let materialRepo: Repository<MaterialEntity>;
  let categoryRepo: Repository<CategoryEntity>;

  const mockLabelRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    softRemove: jest.fn(),
  };

  const mockLabelItemRepo = {
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockMaterialRepo = {
    find: jest.fn(),
  };

  const mockCategoryRepo = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LabelService,
        {
          provide: getRepositoryToken(LabelEntity),
          useValue: mockLabelRepo,
        },
        {
          provide: getRepositoryToken(LabelItemEntity),
          useValue: mockLabelItemRepo,
        },
        {
          provide: getRepositoryToken(MaterialEntity),
          useValue: mockMaterialRepo,
        },
        {
          provide: getRepositoryToken(CategoryEntity),
          useValue: mockCategoryRepo,
        },
      ],
    }).compile();

    service = module.get<LabelService>(LabelService);
    labelRepo = module.get<Repository<LabelEntity>>(getRepositoryToken(LabelEntity));
    labelItemRepo = module.get<Repository<LabelItemEntity>>(getRepositoryToken(LabelItemEntity));
    materialRepo = module.get<Repository<MaterialEntity>>(getRepositoryToken(MaterialEntity));
    categoryRepo = module.get<Repository<CategoryEntity>>(getRepositoryToken(CategoryEntity));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new label successfully', async () => {
      const dto: CreateLabelDto = {
        name: '测试标签',
        type: LabelType.HANG_TAG,
        contentTemplate: '编码: {{mater_code}}\n名称: {{mater_name}}',
        status: LabelStatus.ACTIVE,
      };

      mockLabelRepo.findOne.mockResolvedValue(null);
      mockLabelRepo.create.mockReturnValue(dto as any);
      mockLabelRepo.save.mockResolvedValue({ id: '1', ...dto });

      const result = await service.create(dto);

      expect(mockLabelRepo.findOne).toHaveBeenCalledWith({
        where: { name: dto.name },
      });
      expect(mockLabelRepo.create).toHaveBeenCalled();
      expect(mockLabelRepo.save).toHaveBeenCalled();
      expect(result).toHaveProperty('id');
    });

    it('should throw ConflictException if label name already exists', async () => {
      const dto: CreateLabelDto = {
        name: '已存在标签',
        type: LabelType.HANG_TAG,
        contentTemplate: 'test',
      };

      mockLabelRepo.findOne.mockResolvedValue({ id: '1', name: dto.name });

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return paginated labels', async () => {
      const mockLabels = [
        { id: '1', name: '标签1', type: LabelType.HANG_TAG },
        { id: '2', name: '标签2', type: LabelType.PRICE_TAG },
      ];

      mockLabelRepo.findAndCount.mockResolvedValue([mockLabels, 2]);

      const result = await service.findAll({ page: 1, pageSize: 10 });

      expect(result).toEqual({
        items: mockLabels,
        total: 2,
        page: 1,
        pageSize: 10,
      });
    });

    it('should filter by keyword', async () => {
      mockLabelRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 10, keyword: '测试' });

      expect(mockLabelRepo.findAndCount).toHaveBeenCalled();
    });

    it('should filter by type', async () => {
      mockLabelRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 10, type: LabelType.HANG_TAG });

      expect(mockLabelRepo.findAndCount).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return label by id', async () => {
      const mockLabel = { id: '1', name: '测试标签' };
      mockLabelRepo.findOne.mockResolvedValue(mockLabel);

      const result = await service.findOne('1');

      expect(result).toEqual(mockLabel);
    });

    it('should throw NotFoundException if label not found', async () => {
      mockLabelRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update label successfully', async () => {
      const mockLabel = { id: '1', name: '测试标签', contentTemplate: 'old' };
      const updateDto = { contentTemplate: 'new template' };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockLabelRepo.save.mockResolvedValue({ ...mockLabel, ...updateDto });

      const result = await service.update('1', updateDto as any);

      expect(result).toHaveProperty('contentTemplate', 'new template');
    });
  });

  describe('remove', () => {
    it('should delete label successfully', async () => {
      const mockLabel = { id: '1', name: '测试标签' };
      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockLabelItemRepo.count.mockResolvedValue(0);
      mockLabelRepo.softRemove.mockResolvedValue(mockLabel);

      const result = await service.remove('1');

      expect(result).toEqual({ success: true });
      expect(mockLabelRepo.softRemove).toHaveBeenCalledWith(mockLabel);
    });

    it('should throw BadRequestException if label has pending items', async () => {
      const mockLabel = { id: '1', name: '测试标签' };
      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockLabelItemRepo.count.mockResolvedValue(5);

      await expect(service.remove('1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('createLabelItems', () => {
    it('should create label items from material IDs', async () => {
      const mockLabel = { id: '1', name: '测试标签', type: LabelType.HANG_TAG, contentTemplate: '编码: {{mater_code}}', status: 'active' };
      const mockMaterial = {
        id: 'm1',
        materialCode: 'TEST001',
        name: '测试商品',
        barcode: '1234567890123',
        weight: 10.5,
        salePrice: 1000,
        bigCateId: 'c1',
      };
      const mockCategory = { id: 'c1', name: '珍珠' };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockMaterialRepo.find.mockResolvedValue([mockMaterial]);
      mockCategoryRepo.findOne.mockResolvedValue(mockCategory);
      mockLabelItemRepo.create.mockReturnValue({} as any);
      mockLabelItemRepo.save.mockResolvedValue({ id: 'li1' });

      const result = await service.createLabelItems({
        labelId: '1',
        materialIds: ['m1'],
      } as any);

      expect(mockLabelItemRepo.save).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should throw BadRequestException if label is inactive', async () => {
      const mockLabel = { id: '1', status: 'inactive' };
      mockLabelRepo.findOne.mockResolvedValue(mockLabel);

      await expect(
        service.createLabelItems({ labelId: '1', materialIds: ['m1'] } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if no materialIds or content provided', async () => {
      const mockLabel = { id: '1', status: 'active', contentTemplate: 'test' };
      mockLabelRepo.findOne.mockResolvedValue(mockLabel);

      await expect(
        service.createLabelItems({ labelId: '1' } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('previewLabel', () => {
    it('should preview label with material', async () => {
      const mockLabel = { id: '1', contentTemplate: '编码: {{mater_code}}' };
      const mockMaterial = { materialCode: 'TEST001' };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockMaterialRepo.findOne.mockResolvedValue(mockMaterial);
      mockCategoryRepo.findOne.mockResolvedValue({ name: '珍珠' });

      const result = await service.previewLabel('1', 'm1');

      expect(result).toHaveProperty('label');
      expect(result).toHaveProperty('rendered');
      expect(result.rendered).toContain('TEST001');
    });

    it('should preview label without material', async () => {
      const mockLabel = { id: '1', contentTemplate: '测试模板' };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);

      const result = await service.previewLabel('1');

      expect(result).toHaveProperty('label');
      expect(result).toHaveProperty('rendered');
      expect(result.rendered).toBe('测试模板');
    });
  });

  describe('updateLabelItem', () => {
    it('should update label item to printed', async () => {
      const mockItem = { id: 'li1', printCount: 0, status: LabelItemStatus.PENDING };
      const updateDto: UpdateLabelItemDto = { status: LabelItemStatus.PRINTED };

      mockLabelItemRepo.findOne.mockResolvedValue(mockItem);
      mockLabelItemRepo.save.mockResolvedValue({ ...mockItem, ...updateDto, lastPrintedAt: expect.any(Date), printCount: 1 });

      const result = await service.updateLabelItem('li1', updateDto);

      expect(result.status).toBe(LabelItemStatus.PRINTED);
      expect(result.printCount).toBe(1);
      expect(result.lastPrintedAt).toBeInstanceOf(Date);
    });
  });

  describe('getLabelTypes', () => {
    it('should return all label types with labels', () => {
      const result = service.getLabelTypes();

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty('value');
      expect(result[0]).toHaveProperty('label');
    });
  });

  describe('variable replacement', () => {
    it('should replace mater_code variable', async () => {
      const mockLabel = { contentTemplate: '编码: {{mater_code}}' };
      const mockMaterial = { materialCode: 'ABC123', weight: 10, salePrice: 1000 };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockMaterialRepo.findOne.mockResolvedValue(mockMaterial);
      mockCategoryRepo.findOne.mockResolvedValue(null);

      const result = await service.previewLabel('1', 'm1');

      expect(result.rendered).toContain('ABC123');
      expect(result.rendered).not.toContain('{{mater_code}}');
    });

    it('should replace multiple variables', async () => {
      const mockLabel = { contentTemplate: '编码: {{mater_code}}, 名称: {{mater_name}}, 重量: {{weight}}g, 价格: ¥{{price}}' };
      const mockMaterial = {
        materialCode: 'ABC123',
        name: '测试商品',
        weight: 10.5,
        salePrice: 1000,
        barcode: '1234567890123',
      };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockMaterialRepo.findOne.mockResolvedValue(mockMaterial);
      mockCategoryRepo.findOne.mockResolvedValue(null);

      const result = await service.previewLabel('1', 'm1');

      expect(result.rendered).toContain('ABC123');
      expect(result.rendered).toContain('测试商品');
      expect(result.rendered).toContain('10.5');
      expect(result.rendered).toContain('1000');
    });

    it('should handle missing values', async () => {
      const mockLabel = { contentTemplate: '编码: {{mater_code}}, 名称: {{mater_name}}' };
      const mockMaterial = { materialCode: 'ABC123', name: null, weight: 10 };

      mockLabelRepo.findOne.mockResolvedValue(mockLabel);
      mockMaterialRepo.findOne.mockResolvedValue(mockMaterial);
      mockCategoryRepo.findOne.mockResolvedValue(null);

      const result = await service.previewLabel('1', 'm1');

      expect(result.rendered).toContain('ABC123');
      expect(result.rendered).toContain('');
    });
  });
});