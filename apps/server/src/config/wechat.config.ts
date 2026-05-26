import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigEntity } from '../modules/base/config/entities/config.entity';

@Injectable()
export class WechatConfigService implements OnModuleInit {
  private cache = new Map<string, string>();

  constructor(
    @InjectRepository(ConfigEntity)
    private readonly configRepo: Repository<ConfigEntity>,
  ) {}

  async onModuleInit() {
    await this.loadConfigs();
  }

  private async loadConfigs() {
    try {
      const keys = [
        'wechat_app_id',
        'wechat_app_secret',
        'wechat_mch_id',
        'wechat_mch_key',
        'wechat_pay_notify_url',
      ];
      const configs = await this.configRepo.find({
        where: keys.map((key) => ({ key })),
      });
      for (const config of configs) {
        this.cache.set(config.key, config.value ?? '');
      }
    } catch (error) {
      console.log('Wechat config load failed (table may not exist yet):', error instanceof Error ? error.message : String(error));
    }
  }

  get(key: string): string {
    return this.cache.get(key) ?? '';
  }

  async reload() {
    this.cache.clear();
    await this.loadConfigs();
  }
}
