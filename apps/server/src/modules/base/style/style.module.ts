import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StyleEntity } from './entities/style.entity';
import { StyleController } from './style.controller';
import { StyleService } from './style.service';

@Module({
  imports: [TypeOrmModule.forFeature([StyleEntity])],
  controllers: [StyleController],
  providers: [StyleService],
  exports: [StyleService],
})
export class StyleModule {}
