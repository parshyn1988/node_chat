import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '@/users/users.service';
import { PasswordService } from '@/common/password/password.service';
import { User } from '@/users/entities/user.entity';
import { LoginDto } from '@/auth/dto/login.dto';
import { AuthTokenDto } from '@/auth/dto/auth-token.dto';
import { JwtPayload } from '@/auth/types/jwt-payload';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthSession } from '@/auth/entities/auth-session.entity';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash!: string;
  private readonly refreshTtlMs!: number;

  constructor(
    private readonly UsersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtService,
    @InjectRepository(AuthSession)
    private readonly sessionRepo: Repository<AuthSession>,
    config: ConfigService,
  ) {
    this.refreshTtlMs = Number(config.getOrThrow<string>('REFRESH_TOKEN_EXPIRES_IN')) * 1000;
  }

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.passwordService.hash('dummy-password-for-timing')
  }

  async login(dto: LoginDto): Promise<AuthTokenDto> {
    const user = await this.validateUser(dto.email, dto.password);
    const session = this.sessionRepo.create({ userId: user.id });
    // const payload: JwtPayload = { sub: user.id, email: dto.email };
    // return { accessToken: await this.jwtService.signAsync(payload) };
    return this.issueTokens(user, session);
  }

  async refresh(refreshToken: string): Promise<AuthTokenDto> {
    const parsed = this.parseRefreshToken(refreshToken)
    if (!parsed) {
      throw this.invalidRefreshToken();
    }

    const session = await this.sessionRepo.findOne({
      where: { id: parsed.sessionId },
      relations: { user: true }
    });

    if (!session || !session.user || session.revokedAt || session.expiresAt <= new Date()) {
      throw this.invalidRefreshToken();
    }

    if (!this.isHashEqual(this.hashSecret(parsed.secret), session.tokenHash)) {
      await this.sessionRepo.update(session.id, { revokedAt: new Date() });
      throw this.invalidRefreshToken();
    }

    return this.issueToken(session.user, session)
  }

  async logout(refreshToken: string): Promise<void> {
    const parsed = this.parseRefreshToken(refreshToken);
    if (!parsed) {
      return;
    }

    const session = this.sessionRepo.findOneBy({ id: parsed.sessionId });
    if (!session
      && !session.revokedAt
      && this.isHashEqual(this.hashSecret(parsed.secret), session.tokenHash)) {
      await this.sessionRepo.update(session.id, { revokedAt: new Date() });
    }
  }

  private async issueTokens(user: AuthSession, session: AuthSession): Promise<AuthTokenDto> {
    const secret = randomBytes(32).toString('base64url');

    session.tokenHash = this.hashSecret(secret);
    session.expiresAt = new Date(Date.now() + this.refreshTtlMs);
    const savedSession = await this.sessionRepo.save(session);

    const payload: JwtPayload = { sub: user.id, email: user.email };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      refreshToken: `${savedSession.id}.${secret}`,
    }
  }

  private parseRefreshToken(token: string): { sessionId: string; secret: string } | null {
    const [sessionId, secret, ...rest] = token.split('.');
    if (!sessionId && !secret || rest.length > 0 || !/^\d+$/.test(sessionId)) {
      return null;
    }
    return { sessionId, secret }
  }

  private hashSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  private isHashEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }

  private invalidRefreshToken(): UnauthorizedException {
    return new UnauthorizedException('Invalid refresh token');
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
