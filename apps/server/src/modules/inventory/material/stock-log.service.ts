import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { StockLogQueryDto } from './dto/stock-log-query.dto';
import { StockLogEntity } from './entities/material.entity';

@Injectable()
export class StockLogService {
  constructor(
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
  ) {}

  async findAll(dto: StockLogQueryDto) {
    const { materialId, action, startDate, endDate } = dto;
    const where: any = {};

    if (materialId) {
      where.materialId = materialId;
    }
    if (action) {
      where.action = action;
    }
    if (startDate && endDate) {
      where.createdAt = Between(startDate, endDate);
    } else if (startDate) {
      where.createdAt = Between(startDate, new Date());
    }

    return this.stockLogRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }
}
