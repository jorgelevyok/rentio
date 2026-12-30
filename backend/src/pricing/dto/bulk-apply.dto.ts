import { IsString, MinLength } from 'class-validator';

export class BulkApplyDto {
  @IsString({ message: 'La referencia de vista previa es obligatoria' })
  @MinLength(1, { message: 'La referencia de vista previa es obligatoria' })
  previewToken: string;
}
