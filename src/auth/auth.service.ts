import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '@/users/users.service';
import { PasswordService } from '@/common/password/password.service';
import { User } from '@/users/entities/user.entity';
import { LoginDto } from '@/auth/dto/login.dto';
import { AuthTokenDto } from '@/auth/dto/auth-token.dto';
import { JwtPayload } from '@/auth/types/jwt-payload';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash!: string;

  constructor(
    private readonly UsersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.passwordService.hash('dummy-password-for-timing')
  }

  async login(dto: LoginDto): Promise<AuthTokenDto> {
    const user = await this.validateUser(dto.email, dto.password);

    const payload: JwtPayload = { sub: user.id, email: dto.email };

    return { accessToken: await this.jwtService.signAsync(payload) };
  }

  private async validateUser(email: string, password: string): Promise<User> {
    const user = await this.UsersService.findByEmailWithPassword(email);

    const isPasswordValid = await this.passwordService.verify(
      password,
      user?.passwordHash ?? this.dummyHash,
    )

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return user;
  }
}
