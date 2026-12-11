import {
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECIMAL = /^\d{1,12}(?:\.\d{1,3})?$/;

export class CreateStockItemDto {
  @IsString() @MaxLength(120) declare name: string;
  @IsIn(["g", "kg", "ml", "l", "each"]) declare unit: string;
  @IsString() @Matches(DECIMAL) declare openingQuantity: string;
}
export class CreatePackageDto {
  @IsString() @MaxLength(80) declare label: string;
  @IsString() @Matches(DECIMAL) declare baseQuantity: string;
}
export class CreateMovementDto {
  @IsIn(["receipt", "waste", "count"]) declare type: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(DECIMAL)
  declare quantity?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(UUID)
  declare packageId?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/^\d{1,12}$/)
  declare packageCount?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(500)
  declare reason?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/^[1-9]\d{0,18}$/)
  declare expectedRevision?: string;
}
export class StockItemParamsDto {
  @IsString() @Matches(UUID) declare id: string;
}
export class PackageParamsDto extends StockItemParamsDto {
  @IsString() @Matches(UUID) declare packageId: string;
}
export class MovementParamsDto extends StockItemParamsDto {
  @IsString() @Matches(UUID) declare movementId: string;
}
export class InventoryPageDto {
  @IsString() @Matches(/^(?:[1-9]|[1-9]\d|100)$/) limit = "50";
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(1024)
  declare cursor?: string;
}
