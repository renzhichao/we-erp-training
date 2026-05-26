import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LabelController } from './label.controller';
import { LabelService } from './label.service';
import { LabelEntity } from './entities/label.entity';
import { LabelItemEntity } from './entities/label-item.entity';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { CategoryEntity } from '../category/entities/category.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LabelEntity,
      LabelItemEntity,
      MaterialEntity,
      CategoryEntity,
    ]),
  ],
  controllers: [LabelController],
  providers: [LabelService],
  exports: [LabelService],
})
export class LabelModule {}