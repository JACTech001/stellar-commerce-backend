import { IsISO8601, IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class CreatePaymentLinkDto {
  @IsString()
  @Matches(/^(0|[1-9]\\d{0,22})(\\.\\d{1,7})?$/, { message: "amount must be a positive decimal string with up to 7 fractional digits" })
  amount!: string;

  @IsString()
  @Matches(/^[A-Z0-9]{1,12}$/)
  assetCode!: string;

  @IsOptional()
  @IsString()
  @Matches(/^G[A-Z2-7]{55}$/)
  assetIssuer?: string | null;

  @IsString()
  @Matches(/^G[A-Z2-7]{55}$/)
  merchantAddress!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}
