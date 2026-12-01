import { LoginAuthDto } from './login-auth.dto';
import { IsString, Matches, MaxLength } from 'class-validator';

export class RegisterAuthDto extends LoginAuthDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name!: string;
}
