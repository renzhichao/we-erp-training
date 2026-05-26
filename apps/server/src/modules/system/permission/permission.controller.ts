import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionService } from './permission.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/system/permissions')
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  @Get('tree')
  findTree() {
    return this.permissionService.findTree();
  }

  @Get()
  findAll() {
    return this.permissionService.findAll();
  }

  @Post()
  create(
    @Body()
    dto: {
      code: string;
      name: string;
      module: string;
      type: string;
      parentId?: string;
      sortOrder?: number;
    },
  ) {
    return this.permissionService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body()
    dto: {
      code?: string;
      name?: string;
      module?: string;
      type?: string;
      parentId?: string;
      sortOrder?: number;
    },
  ) {
    return this.permissionService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.permissionService.remove(id);
  }
}
