import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, LessThanOrEqual, MoreThan, QueryFailedError } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthSettings } from './auth-settings.service';
import { LoginAuthDto } from './dto/login-auth.dto';
import { ResetPasswordDto } from './dto/password-reset.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { AuthSession } from './entities/auth-session.entity';
import { PasswordReset } from './entities/password-reset.entity';
import { PasswordResetMailer } from './password-reset-mailer.service';

const RESET_TTL_MS = 15 * 60_000;
const RESET_COOLDOWN_MS = 60_000;

function digestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
    private readonly settings: AuthSettings,
    private readonly mailer: PasswordResetMailer,
  ) {}

  async register(dto: RegisterAuthDto) {
    const password = await hash(dto.password, 12);
    try {
      const { id, name, email } = await this.usersService.create({
        name: dto.name.trim(),
        email: dto.email,
        password,
      });
      return { id, name, email };
    } catch (error) {
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505') {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login(credentials: LoginAuthDto) {
    const user = await this.dataSource.getRepository(User).findOneBy({ email: credentials.email });
    if (!user || !(await compare(credentials.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.dataSource.transaction(async (manager) => {
      const current = await manager.findOne(User, {
        where: { id: user.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current || current.password !== user.password || current.email !== credentials.email) {
        throw new UnauthorizedException('Invalid credentials');
      }

      const now = Math.floor(Date.now() / 1000);
      const expires = now + this.settings.sessionTtl;
      const id = randomUUID();
      const payload = { id: current.id, name: current.name, email: current.email, jti: id, iat: now, exp: expires };
      const access_token = this.jwtService.sign(payload, { secret: this.settings.jwtSecret });

      await manager.delete(AuthSession, { userId: current.id, expiresAt: LessThanOrEqual(new Date()) });
      await manager.insert(AuthSession, { id, userId: current.id, expiresAt: new Date(expires * 1000) });
      return { access_token };
    });
  }

  async logout(sessionId: string): Promise<void> {
    await this.dataSource.getRepository(AuthSession).delete(sessionId);
  }

  requestPasswordReset(email: string): void {
    void this.sendPasswordReset(email).catch(() => {
      this.logger.error('Unable to process password recovery request.');
    });
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const digest = digestToken(dto.token);
    const reset = await this.dataSource.getRepository(PasswordReset).findOneBy({
      digest,
      expiresAt: MoreThan(new Date()),
    });
    if (!reset) throw new BadRequestException('Invalid or expired password reset link');

    const password = await hash(dto.password, 12);
    await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id: reset.userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (user?.email !== reset.email) {
        throw new BadRequestException('Invalid or expired password reset link');
      }

      const consumed = await manager.delete(PasswordReset, {
        userId: reset.userId,
        digest,
        expiresAt: MoreThan(new Date()),
      });
      if (!consumed.affected) {
        throw new BadRequestException('Invalid or expired password reset link');
      }
      await manager.update(User, user.id, { password });
      await manager.delete(AuthSession, { userId: user.id });
    });
  }

  private async sendPasswordReset(email: string): Promise<void> {
    const token = randomBytes(32).toString('base64url');
    const recipient = await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { email },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) return;

      const now = Date.now();
      const existing = await manager.findOneBy(PasswordReset, { userId: user.id });
      if (existing?.email === user.email && existing.expiresAt.getTime() > now + RESET_TTL_MS - RESET_COOLDOWN_MS) return;

      await manager.save(PasswordReset, {
        userId: user.id,
        email: user.email,
        digest: digestToken(token),
        expiresAt: new Date(now + RESET_TTL_MS),
      });
      return user.email;
    });
    if (recipient) await this.mailer.send(recipient, token);
  }
}
