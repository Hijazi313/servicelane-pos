import { Body, Controller, Get, Put, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ConsumptionSettingService } from '../../business/public.js';
import { AccessEntry, proof, staffReadContext, type AccessRequest } from '../../authentication/http/public.js';
import { AccessService } from '../../authentication/public.js';
import { HttpContract } from '../../../infrastructure/http/http-contract.decorator.js';
import { DtoValidationPipe } from '../../../infrastructure/http/dto-validation.pipe.js';
import { EmptyQueryDto } from '../../../infrastructure/http/empty-query.dto.js';
import { ConsumptionSettingDto } from './consumption-setting.dto.js';
import { ConsumptionSettingFilter } from './consumption-setting.filter.js';
import { InventoryJsonGuard } from './inventory-json.guard.js';

@Controller('api/v1/inventory/consumption-setting')
@UseFilters(ConsumptionSettingFilter)
export class ConsumptionSettingController {
  constructor(private readonly access: AccessService, private readonly setting: ConsumptionSettingService) {}
  @Get() @AccessEntry('staff-read-context') @HttpContract()
  get(@Req() request: AccessRequest, @Query(new DtoValidationPipe('query')) _query: EmptyQueryDto) {
    return this.setting.read(staffReadContext(request).businessId);
  }
  @Put() @AccessEntry('staff') @HttpContract() @UseGuards(InventoryJsonGuard)
  replace(@Req() request: AccessRequest, @Query(new DtoValidationPipe('query')) _query: EmptyQueryDto,
    @Body(new DtoValidationPipe()) body: ConsumptionSettingDto) {
    return this.access.runIdentified(proof(request), scope => this.setting.replace(scope, body));
  }
}
