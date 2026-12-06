import { IsString, Matches } from "class-validator";

export class VerifyPaymentDto {
  @IsString()
  @Matches(/^[0-9a-fA-F]{64}$/)
  transactionHash!: string;
}
