import { IsArray, IsUUID, IsNumber, Min, ArrayMinSize, ArrayMaxSize, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class PaymentItemDto {
  @IsUUID()
  enrollmentId: string;

  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class RecordPaymentDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PaymentItemDto)
  payments: PaymentItemDto[];
}