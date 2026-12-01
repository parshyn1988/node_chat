import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { NormalizeEmail } from '@/common/decorators/normalize-email.decorator';

export class CreateUserDto {
  @ApiProperty({ example: 'name@example.com' })
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'user name'})
  @Transform(({ value }) => {
    return typeof value === 'string' ? value.trim() : value
  })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  userName!: string;

  @ApiProperty({ example: 'Str0ngPassw0rd!', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password!: string;
}
