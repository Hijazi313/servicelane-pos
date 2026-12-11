import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from "@nestjs/common";
import {
  AccessEntry,
  proof,
  staffReadContext,
  type AccessRequest,
} from "../../authentication/http/public.js";
import { HttpContract } from "../../../infrastructure/http/http-contract.decorator.js";
import { DtoValidationPipe } from "../../../infrastructure/http/dto-validation.pipe.js";
import { EmptyQueryDto } from "../../../infrastructure/http/empty-query.dto.js";
import { HttpPage } from "../../../infrastructure/http/http-response.interceptor.js";
import { InventoryService } from "../application/inventory.service.js";
import { InventoryJsonGuard } from './inventory-json.guard.js';
import { InventoryExceptionFilter } from "./inventory-exception.filter.js";
import {
  CreateMovementDto,
  CreatePackageDto,
  CreateStockItemDto,
  InventoryPageDto,
  MovementParamsDto,
  PackageParamsDto,
  StockItemParamsDto,
} from "./inventory-input.dto.js";

type Reply = { header(name: string, value: string): unknown };

@Controller("api/v1/inventory/stock-items")
@UseFilters(InventoryExceptionFilter)
export class InventoryController {
  // Delegate inventory behavior to the application service.
  constructor(private readonly inventory: InventoryService) {}

  // Create an item with its initial movement and a retry-safe result.
  @Post()
  @AccessEntry("staff")
  @HttpContract()
  @UseGuards(InventoryJsonGuard)
  async create(
    @Req() request: AccessRequest,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
    @Body(new DtoValidationPipe()) body: CreateStockItemDto,
    @Res({ passthrough: true }) reply: Reply,
  ) {
    const result = await this.inventory.createItem(
      proof(request),
      request.headers["idempotency-key"],
      body,
    );
    reply.header("Location", `/api/v1/inventory/stock-items/${result.id}`);
    return result;
  }

  // List the signed-in branch's stock items in stable pages.
  @Get()
  @AccessEntry("staff-read-context")
  @HttpContract()
  async list(
    @Req() request: AccessRequest,
    @Query(new DtoValidationPipe("query")) query: InventoryPageDto,
  ) {
    const result = await this.inventory.listItems(
      staffReadContext(request),
      query,
    );
    return new HttpPage(result.items, result.nextCursor);
  }

  // Read one item and its branch balance.
  @Get(":id")
  @AccessEntry("staff-read-context")
  @HttpContract()
  get(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: StockItemParamsDto,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
  ) {
    return this.inventory.getItem(staffReadContext(request), params.id);
  }

  // Add an immutable purchase package to an item.
  @Post(":id/packages")
  @AccessEntry("staff")
  @HttpContract()
  @UseGuards(InventoryJsonGuard)
  async createPackage(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: StockItemParamsDto,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
    @Body(new DtoValidationPipe()) body: CreatePackageDto,
    @Res({ passthrough: true }) reply: Reply,
  ) {
    const result = await this.inventory.createPackage(
      proof(request),
      params.id,
      request.headers["idempotency-key"],
      body,
    );
    reply.header(
      "Location",
      `/api/v1/inventory/stock-items/${params.id.toLowerCase()}/packages/${result.id}`,
    );
    return result;
  }

  // Read a package only when it belongs to the visible item.
  @Get(":id/packages/:packageId")
  @AccessEntry("staff-read-context")
  @HttpContract()
  getPackage(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: PackageParamsDto,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
  ) {
    return this.inventory.getPackage(
      staffReadContext(request),
      params.id,
      params.packageId,
    );
  }

  // Record a receipt, waste or physical count with a durable retry key.
  @Post(":id/movements")
  @AccessEntry("staff")
  @HttpContract()
  @UseGuards(InventoryJsonGuard)
  async createMovement(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: StockItemParamsDto,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
    @Body(new DtoValidationPipe()) body: CreateMovementDto,
    @Res({ passthrough: true }) reply: Reply,
  ) {
    const result = await this.inventory.createMovement(
      proof(request),
      params.id,
      request.headers["idempotency-key"],
      body,
    );
    reply.header(
      "Location",
      `/api/v1/inventory/stock-items/${result.itemId}/movements/${result.id}`,
    );
    return result;
  }

  // Page the immutable movement history for a visible item.
  @Get(":id/movements")
  @AccessEntry("staff-read-context")
  @HttpContract()
  async movements(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: StockItemParamsDto,
    @Query(new DtoValidationPipe("query")) query: InventoryPageDto,
  ) {
    const result = await this.inventory.listMovements(
      staffReadContext(request),
      params.id,
      query,
    );
    return new HttpPage(result.items, result.nextCursor);
  }

  // Read one movement within its item and branch.
  @Get(":id/movements/:movementId")
  @AccessEntry("staff-read-context")
  @HttpContract()
  movement(
    @Req() request: AccessRequest,
    @Param(new DtoValidationPipe("path")) params: MovementParamsDto,
    @Query(new DtoValidationPipe("query")) _query: EmptyQueryDto,
  ) {
    return this.inventory.getMovement(
      staffReadContext(request),
      params.id,
      params.movementId,
    );
  }
}
