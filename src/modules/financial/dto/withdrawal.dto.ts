import { IsUUID, IsNotEmpty, IsNumber, Min, IsOptional, IsString } from 'class-validator';

export class WithdrawalDto {
    @IsUUID()
    @IsNotEmpty()
    teacherId: string;

    @IsNumber()
    @Min(0.01)
    amount: number;

    @IsString()
    @IsOptional()
    note?: string;
}