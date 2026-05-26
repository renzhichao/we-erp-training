import { randomBytes } from 'crypto';
import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import Redis from 'ioredis';
import { Repository } from 'typeorm';
import { REDIS_CLIENT } from '../../../common/redis/redis.module';
import { RoleEntity } from '../entities/role.entity';
import { UserEntity } from '../entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(RoleEntity)
    private readonly roleRepo: Repository<RoleEntity>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async create(dto: CreateUserDto) {
    const existing = await this.userRepo.findOne({
      where: { username: dto.username },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException(`用户名 ${dto.username} 已存在`);
    }

    const password = dto.password || this.generatePassword();
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = this.userRepo.create({
      username: dto.username,
      password: hashedPassword,
      realName: dto.realName,
      phone: dto.phone,
      email: dto.email,
      orgId: dto.orgId,
    });

    if (dto.roleIds?.length) {
      const roles = await this.roleRepo.find({
        where: dto.roleIds.map((id) => ({ id })),
      });
      user.roles = roles;
    }

    const saved = await this.userRepo.save(user);

    return {
      ...saved,
      password: undefined,
      _tempPassword: password,
    };
  }

  async findAll(query: UserQueryDto) {
    const { page = 1, pageSize = 10, keyword, roleId, status } = query;
    const qb = this.userRepo.createQueryBuilder('user');

    if (keyword) {
      qb.andWhere(
        '(user.username LIKE :keyword OR user.realName LIKE :keyword OR user.phone LIKE :keyword)',
        { keyword: `%${keyword}%` },
      );
    }

    if (status) {
      qb.andWhere('user.status = :status', { status });
    }

    if (roleId) {
      qb.innerJoin('user.roles', 'r', 'r.id = :roleId', { roleId });
    }

    qb.skip((page - 1) * pageSize).take(pageSize);
    qb.orderBy('user.createdAt', 'DESC');

    qb.leftJoinAndSelect('user.roles', 'roles');
    qb.leftJoinAndSelect('user.organization', 'organization');

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map(({ password, ...rest }) => rest),
      total,
      page,
      pageSize,
    };
  }

  async findOne(id: string) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['roles', 'organization'],
    });

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    const { password, ...rest } = user;
    return rest;
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    if (dto.username && dto.username !== user.username) {
      const existing = await this.userRepo.findOne({
        where: { username: dto.username },
        withDeleted: true,
      });
      if (existing) {
        throw new ConflictException(`用户名 ${dto.username} 已存在`);
      }
    }

    if (dto.username !== undefined) user.username = dto.username;
    if (dto.realName !== undefined) user.realName = dto.realName;
    if (dto.phone !== undefined) user.phone = dto.phone;
    if (dto.email !== undefined) user.email = dto.email;
    if (dto.orgId !== undefined) user.orgId = dto.orgId;

    if (dto.roleIds !== undefined) {
      const roles = await this.roleRepo.find({
        where: dto.roleIds.map((id) => ({ id })),
      });
      user.roles = roles;
    }

    const saved = await this.userRepo.save(user);
    const { password, ...rest } = saved;
    return rest;
  }

  async remove(id: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    await this.userRepo.softRemove(user);
    return { success: true };
  }

  async resetPassword(id: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    const newPassword = this.generatePassword();
    user.password = await bcrypt.hash(newPassword, 10);
    await this.userRepo.save(user);

    return {
      _tempPassword: newPassword,
    };
  }

  async toggleStatus(id: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    const newStatus = user.status === 'active' ? 'disabled' : 'active';
    user.status = newStatus;
    await this.userRepo.save(user);

    if (newStatus === 'disabled') {
      await this.blacklistUserTokens(id);
    }

    const { password, ...rest } = user;
    return rest;
  }

  private async blacklistUserTokens(userId: string) {
    const pattern = `refresh_token:${userId}:*`;
    const keys = await this.redis.keys(pattern);

    for (const key of keys) {
      const ttl = await this.redis.ttl(key);
      const parts = key.split(':');
      const jti = parts[parts.length - 1];
      if (jti && ttl > 0) {
        await this.redis.set(
          `token_blacklist:${jti}`,
          '1',
          'EX',
          ttl,
        );
      }
      await this.redis.del(key);
    }
  }

  private generatePassword(): string {
    const upperChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowerChars = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const all = upperChars + lowerChars + digits;

    // Ensure at least one of each type
    const required = [
      upperChars[randomBytes(1)[0] % upperChars.length],
      lowerChars[randomBytes(1)[0] % lowerChars.length],
      digits[randomBytes(1)[0] % digits.length],
    ];

    // Fill remaining 5 characters
    const buf = randomBytes(5);
    const remaining = Array.from(buf).map(
      (b) => all[b % all.length],
    );

    // Combine and shuffle
    const combined = [...required, ...remaining];
    for (let i = combined.length - 1; i > 0; i--) {
      const j = randomBytes(1)[0] % (i + 1);
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }

    return combined.join('');
  }
}
