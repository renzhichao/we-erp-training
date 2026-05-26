import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ConfigService } from './config.service';
import { ConfigQueryDto } from './dto/config-query.dto';
import { CreateConfigDto } from './dto/create-config.dto';
import { UpdateConfigDto } from './dto/update-config.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/base/configs')
export class ConfigController {
  constructor(private readonly configService: ConfigService) {}

  @Get()
  findAll(@Query() query: ConfigQueryDto) {
    return this.configService.findAll(query);
  }

  @Get('group/:groupName')
  findByGroup(@Param('groupName') groupName: string) {
    return this.configService.findByGroup(groupName);
  }

  @Get('key/:key')
  findByKey(@Param('key') key: string) {
    return this.configService.findByKey(key);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.configService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateConfigDto) {
    return this.configService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateConfigDto) {
    return this.configService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.configService.remove(id);
  }
}
