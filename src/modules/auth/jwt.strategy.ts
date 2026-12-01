import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataSource, MoreThan } from 'typeorm';
import { AuthSettings } from './auth-settings.service';
import { AuthSession } from './entities/auth-session.entity';

interface JwtClaims {
  id: number;
  email: string;
  jti?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(settings: AuthSettings, private readonly dataSource: DataSource) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: settings.jwtSecret,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtClaims) {
    if (!payload.jti || !(await this.dataSource.getRepository(AuthSession).existsBy({
      id: payload.jti,
      userId: payload.id,
      expiresAt: MoreThan(new Date()),
    }))) {
      throw new UnauthorizedException('Session is no longer active');
    }

    return { id: payload.id, email: payload.email, sessionId: payload.jti };
  }
}
