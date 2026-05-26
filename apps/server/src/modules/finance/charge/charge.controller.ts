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
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ChargeService } from './charge.service';
import { CreateChargeDto } from './dto/create-charge.dto';
import { UpdateChargeDto } from './dto/update-charge.dto';
import { ChargeQueryDto } from './dto/charge-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/finance/charges')
export class ChargeController {
  constructor(private readonly chargeService: ChargeService) {}

  @Get()
  findAll(@Query() query: ChargeQueryDto) {
    return this.chargeService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.chargeService.findOne(id);
  }

  @Post()
  create(
    @Body() dto: CreateChargeDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.chargeService.create(dto, userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateChargeDto) {
    return this.chargeService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.chargeService.remove(id);
  }

  @Post(':id/approve')
  approve(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chargeService.approve(id, userId);
  }

  @Post(':id/reject')
  reject(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chargeService.reject(id, reason, userId);
  }
}
