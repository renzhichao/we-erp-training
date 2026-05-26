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
import { LabelService } from './label.service';
import { LabelQueryDto } from './dto/label-query.dto';
import { CreateLabelDto } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { CreateLabelItemDto } from './dto/create-label-item.dto';
import { UpdateLabelItemDto } from './dto/update-label-item.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/base/labels')
export class LabelController {
  constructor(private readonly labelService: LabelService) {}

  @Get()
  findAll(@Query() query: LabelQueryDto) {
    return this.labelService.findAll(query);
  }

  @Get('types')
  getTypes() {
    return this.labelService.getLabelTypes();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.labelService.findOne(id);
  }

  @Get(':id/items')
  findLabelItems(@Param('id') id: string) {
    return this.labelService.findLabelItems(id);
  }

  @Get(':id/preview')
  previewLabel(@Param('id') id: string, @Query('materialId') materialId?: string) {
    return this.labelService.previewLabel(id, materialId);
  }

  @Post()
  create(@Body() dto: CreateLabelDto) {
    return this.labelService.create(dto);
  }

  @Post('items')
  createLabelItems(@Body() dto: CreateLabelItemDto) {
    return this.labelService.createLabelItems(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateLabelDto) {
    return this.labelService.update(id, dto);
  }

  @Put('items/:itemId')
  updateLabelItem(@Param('itemId') itemId: string, @Body() dto: UpdateLabelItemDto) {
    return this.labelService.updateLabelItem(itemId, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.labelService.remove(id);
  }
}