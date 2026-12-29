import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Ingresá un correo válido' })
  @MaxLength(255, { message: 'El correo es demasiado largo' })
  email: string;

  @IsString({ message: 'La contraseña es obligatoria' })
  @MinLength(1, { message: 'Ingresá tu contraseña' })
  password: string;
}
