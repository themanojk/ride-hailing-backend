import { IsEnum } from 'class-validator';

export class AdminUpdateDriverVerificationDto {
  @IsEnum(['APPROVED', 'REJECTED'] as any)
  status: 'APPROVED' | 'REJECTED';
}
