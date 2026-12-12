import { Body, Controller, Get, Param, Put, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { AccessEntry, proof, staffReadContext, type AccessRequest } from '../../authentication/http/public.js';
import { HttpContract } from '../../../infrastructure/http/http-contract.decorator.js';
import { DtoValidationPipe } from '../../../infrastructure/http/dto-validation.pipe.js';
import { EmptyQueryDto } from '../../../infrastructure/http/empty-query.dto.js';
import { RecipeService } from '../application/recipe.service.js';
import { RecipeParamsDto, RecipeQueryDto, ReplaceRecipeDto } from './recipe.dto.js';
import { RecipeFilter } from './recipe.filter.js';
import { InventoryJsonGuard } from './inventory-json.guard.js';
@Controller('api/v1/inventory/recipes')
@UseFilters(RecipeFilter)
export class RecipeController {
  constructor(private readonly recipes: RecipeService) {}
  @Get(':kind/:id') @AccessEntry('staff-read-context') @HttpContract()
  get(@Req() request: AccessRequest, @Param(new DtoValidationPipe('path')) params: RecipeParamsDto,
    @Query(new DtoValidationPipe('query')) query: RecipeQueryDto) {
    return this.recipes.get(staffReadContext(request), params.kind, params.id, query.sourceOrderId);
  }
  @Put(':kind/:id') @AccessEntry('staff') @HttpContract() @UseGuards(InventoryJsonGuard)
  replace(@Req() request: AccessRequest, @Param(new DtoValidationPipe('path')) params: RecipeParamsDto,
    @Query(new DtoValidationPipe('query')) _query: EmptyQueryDto, @Body(new DtoValidationPipe()) body: ReplaceRecipeDto) {
    return this.recipes.replace(proof(request), params.kind, params.id, body);
  }
}
