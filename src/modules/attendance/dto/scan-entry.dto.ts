import { IsUUID, IsNotEmpty, IsBoolean, IsOptional, IsString, ValidateIf } from 'class-validator';

export class ScanEntryDto {
  @IsUUID()
  @IsNotEmpty()
  enrollmentId: string;

  @IsBoolean()
  @IsOptional()
  isOverride?: boolean;

  @IsString()
  @ValidateIf((o) => o.isOverride === true)
  @IsNotEmpty()
  overrideReason?: string;
}