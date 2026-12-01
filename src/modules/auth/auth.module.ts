import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '../../config/config.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSettings } from './auth-settings.service';
import { JwtStrategy } from './jwt.strategy';
import { PasswordResetMailer } from './password-reset-mailer.service';

@Module({
  imports: [ConfigModule, UsersModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, AuthSettings, JwtStrategy, PasswordResetMailer],
})
export class AuthModule {}
