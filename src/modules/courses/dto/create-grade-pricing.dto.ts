import { IsString, IsNumber, IsInt, Min, Max } from 'class-validator';

export class CreateGradePricingDto {
  @IsString()
  grade: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsInt()
  @Min(0)
  graceDays: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  centerSharePercent: number;
}
