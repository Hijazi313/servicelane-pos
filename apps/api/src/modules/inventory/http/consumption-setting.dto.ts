import { IsIn, IsInt, Max, Min } from 'class-validator';

export class ConsumptionSettingDto {
  @IsIn(['dispatch', 'preparation-start']) declare event: string;
  @IsInt() @Min(0) @Max(2147483647) declare expectedRevision: number;
}
