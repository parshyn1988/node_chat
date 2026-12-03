import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail} from '@/common/decorators/normalize-email.decorator';

export class LoginDto {
  @ApiProperty({ example: 'name@example.com' })
  @NormalizeEmail()
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'Str0ngPassw0rd!', minLength: 8 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
