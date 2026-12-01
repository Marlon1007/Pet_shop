import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import request from 'supertest';
import { UsersService } from '../users/users.service';
import { PetController } from '../pet/pet.controller';
import { PetService } from '../pet/pet.service';
import { AuthController } from './auth.controller';
import { DataSource } from 'typeorm';
import { AuthSettings } from './auth-settings.service';
import { AuthSession } from './entities/auth-session.entity';
import { PasswordResetMailer } from './password-reset-mailer.service';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('Authentication HTTP flow', () => {
  let app: INestApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const password = await hash('Password123', 4);
    const user = { id: 1, name: 'Adopter', email: 'adopter@example.com', password };
    const settings = { jwtSecret: 'test-only-signing-key', sessionTtl: 28800 };
    const sessions = new Map<string, AuthSession>();
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: settings.jwtSecret })],
      controllers: [AuthController, PetController],
      providers: [
        AuthService,
        JwtStrategy,
        { provide: AuthSettings, useValue: settings },
        { provide: UsersService, useValue: {} },
        { provide: PasswordResetMailer, useValue: { send: jest.fn() } },
        { provide: DataSource, useValue: {
          getRepository: (entity: unknown) => entity === AuthSession ? {
            existsBy: async ({ id }: { id: string }) => sessions.has(id),
            delete: async (id: string) => sessions.delete(id),
          } : {
            findOneBy: async ({ email }: { email: string }) => email === user.email ? user : null,
          },
          transaction: async (work: (manager: object) => Promise<unknown>) => work({
            findOne: async () => user,
            delete: async () => undefined,
            insert: async (_entity: unknown, session: AuthSession) => sessions.set(session.id, session),
          }),
        } },
        { provide: PetService, useValue: { findAll: async () => [] } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    jwt = module.get(JwtService);
  });

  afterAll(async () => { await app.close(); });

  it('logs in with email and password and authorizes a protected request for eight hours', async () => {
    const response = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'adopter@example.com', password: 'Password123',
    }).expect(201);
    const claims = jwt.verify<{ id: number; email: string; exp: number; iat: number }>(response.body.access_token);
    expect(claims.email).toBe('adopter@example.com');
    expect(claims.exp - claims.iat).toBe(28800);
    await request(app.getHttpServer()).get('/pet')
      .set('Authorization', `Bearer ${response.body.access_token}`).expect(200);
  });

  it('rejects a JWT at a protected endpoint after logout', async () => {
    const response = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'adopter@example.com', password: 'Password123',
    }).expect(201);
    const authorization = `Bearer ${response.body.access_token}`;
    await request(app.getHttpServer()).post('/auth/logout').set('Authorization', authorization).expect(204);
    await request(app.getHttpServer()).get('/pet').set('Authorization', authorization).expect(401);
  });

  it('rejects an incorrect password', async () => {
    await request(app.getHttpServer()).post('/auth/login').send({
      email: 'adopter@example.com', password: 'WrongPassword',
    }).expect(401);
  });

  it('rejects malformed login data', async () => {
    await request(app.getHttpServer()).post('/auth/login').send({ email: 'invalid' }).expect(400);
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign({ id: 1, email: 'adopter@example.com' }, { expiresIn: -1 });
    await request(app.getHttpServer()).get('/pet').set('Authorization', `Bearer ${token}`).expect(401);
  });
});
