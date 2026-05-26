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
import { CreateStyleDto } from './dto/create-style.dto';
import { StyleQueryDto } from './dto/style-query.dto';
import { UpdateStyleDto } from './dto/update-style.dto';
import { StyleService } from './style.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/base/styles')
export class StyleController {
  constructor(private readonly styleService: StyleService) {}

  @Get()
  findAll(@Query() query: StyleQueryDto) {
    return this.styleService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.styleService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateStyleDto) {
    return this.styleService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStyleDto) {
    return this.styleService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.styleService.remove(id);
  }
}
