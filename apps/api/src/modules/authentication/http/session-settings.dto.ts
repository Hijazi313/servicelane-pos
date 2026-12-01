import { IsDefined, IsInt, Max, Min, ValidateIf } from 'class-validator';

export class SessionSettingsDto {
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsDefined()
  @IsInt()
  @Min(1)
  @Max(720)
  idleMinutes!: number | null;
}
