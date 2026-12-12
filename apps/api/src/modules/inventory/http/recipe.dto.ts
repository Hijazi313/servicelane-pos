import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsString, Matches, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class RecipeParamsDto {
  @IsIn(['variant', 'add-on']) declare kind: string;
  @IsString() @Matches(UUID) declare id: string;
}
export class RecipeQueryDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined) @IsString() @Matches(UUID) declare sourceOrderId?: string;
}
export class RecipeIngredientDto {
  @IsString() @Matches(UUID) declare stockItemId: string;
  @IsString() @Matches(/^\d{1,12}(?:\.\d{1,3})?$/) declare quantity: string;
}
export class ReplaceRecipeDto {
  @IsIn(['tracked', 'untracked']) declare state: string;
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => RecipeIngredientDto) declare ingredients: RecipeIngredientDto[];
  @IsInt() @Min(0) @Max(2147483647) declare expectedRevision: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined) @IsString() @Matches(UUID) declare sourceOrderId?: string;
}
