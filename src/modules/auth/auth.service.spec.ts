import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, FindOperator, QueryFailedError, Repository } from 'typeorm';
import { AuthSettings } from './auth-settings.service';
import { AuthSession } from './entities/auth-session.entity';
import { PasswordReset } from './entities/password-reset.entity';
import { JwtStrategy } from './jwt.strategy';
import { PasswordResetMailer } from './password-reset-mailer.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';

describe('AuthService', () => {
  let service: AuthService;
  let users: User[];
  let jwtService: JwtService;
  let strategy: JwtStrategy;
  let sessions: AuthSession[];
  let resetRequests: PasswordReset[];
  let send: jest.Mock;
  const sessionTtl = 90;
  const settings = { jwtSecret: 'test-only-signing-key', sessionTtl } as AuthSettings;
  const credentials = {
    name: 'Adopter',
    email: 'adopter@example.com',
    password: 'Password123',
  };

  beforeEach(() => {
    users = [];
    sessions = [];
    resetRequests = [];
    send = jest.fn().mockResolvedValue(undefined);

    function collection(entity: unknown): (User | AuthSession | PasswordReset)[] {
      if (entity === AuthSession) return sessions;
      if (entity === PasswordReset) return resetRequests;
      return users;
    }

    type Criteria = Record<string, unknown>;
    function matches(row: object, criteria: Criteria): boolean {
      return Object.entries(criteria).every(([key, expected]) => {
        const value = (row as Criteria)[key];
        if (value instanceof Date && expected instanceof FindOperator) {
          return expected.type === 'moreThan' ? value > expected.value : value <= expected.value;
        }
        return value === expected;
      });
    }

    const manager = {
      findOneBy: async (entity: unknown, where: Criteria) => collection(entity).find(row => matches(row, where)) ?? null,
      findOne: async (entity: unknown, options: { where: Criteria }) => manager.findOneBy(entity, options.where),
      save: async (_entity: unknown, reset: PasswordReset) => {
        resetRequests = [...resetRequests.filter(row => row.userId !== reset.userId), reset];
      },
      insert: async (_entity: unknown, session: AuthSession) => { sessions.push(session); },
      update: async (_entity: unknown, id: number, data: Partial<User>) => Object.assign(users.find(row => row.id === id)!, data),
      delete: async (entity: unknown, criteria: string | Criteria) => {
        const rows = collection(entity);
        const remaining = rows.filter(row => !matches(row, typeof criteria === 'string' ? { id: criteria } : criteria));
        const affected = rows.length - remaining.length;
        rows.splice(0, rows.length, ...remaining);
        return { affected };
      },
    };

    const dataSource = {
      getRepository: (entity: unknown) => ({
        findOneBy: (where: Criteria) => manager.findOneBy(entity, where),
        existsBy: async (where: Criteria) => Boolean(await manager.findOneBy(entity, where)),
        delete: (criteria: string | Criteria) => manager.delete(entity, criteria),
      }),
      transaction: async (callback: (entityManager: typeof manager) => Promise<unknown>) => callback(manager),
    } as unknown as DataSource;
    const repository = {
      create: (data: Partial<User>) => Object.assign(new User(), data),
      save: (user: User) => {
        if (users.some(existing => existing.email === user.email)) {
          return Promise.reject(new QueryFailedError('INSERT', [], { code: '23505' }));
        }
        user.id = users.length + 1;
        users.push(user);
        return Promise.resolve(user);
      },
      find: () => Promise.resolve(users),
    } as Repository<User>;
    jwtService = new JwtService({ secret: settings.jwtSecret });
    service = new AuthService(new UsersService(repository), jwtService, dataSource, settings, { send } as unknown as PasswordResetMailer);
    strategy = new JwtStrategy(settings, dataSource);
  });

  it('returns only public registration fields', async () => {
    await expect(service.register(credentials)).resolves.toEqual({
      id: 1, name: credentials.name, email: credentials.email,
    });
  });

  it('reports an email collision as a conflict', async () => {
    await service.register(credentials);
    await expect(service.register(credentials)).rejects.toMatchObject({ status: 409 });
  });

  it('uses the configured JWT lifetime and revokes just the session that signed out', async () => {
    await service.register(credentials);
    const first = jwtService.verify((await service.login(credentials)).access_token);
    const second = jwtService.verify((await service.login(credentials)).access_token);
    expect(first.exp - first.iat).toBe(sessionTtl);
    expect(first.jti).not.toBe(second.jti);
    await expect(strategy.validate(first)).resolves.toMatchObject({ sessionId: first.jti });
    await service.logout(first.jti);
    await expect(strategy.validate(first)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(strategy.validate(second)).resolves.toMatchObject({ sessionId: second.jti });
  });

  it('emails a one-time reset token and revokes the account sessions when used', async () => {
    await service.register(credentials);
    const first = jwtService.verify((await service.login(credentials)).access_token);
    const second = jwtService.verify((await service.login(credentials)).access_token);
    service.requestPasswordReset('missing@example.com');
    service.requestPasswordReset(credentials.email);
    await new Promise<void>(resolve => setImmediate(resolve));
    service.requestPasswordReset(credentials.email);
    await new Promise<void>(resolve => setImmediate(resolve));

    expect(send).toHaveBeenCalledTimes(1);
    const [recipient, token] = send.mock.calls[0] as [string, string];
    expect(recipient).toBe(credentials.email);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(resetRequests[0].digest).not.toBe(token);

    await service.resetPassword({ token, password: 'NewPassword123' });
    await expect(service.resetPassword({ token, password: 'AnotherPassword' })).rejects.toMatchObject({ status: 400 });
    await expect(strategy.validate(first)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(strategy.validate(second)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login(credentials)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login({ ...credentials, password: 'NewPassword123' })).resolves.toHaveProperty('access_token');
  });

  it('rejects a reset link sent to a previous account email', async () => {
    await service.register(credentials);
    service.requestPasswordReset(credentials.email);
    await new Promise<void>(resolve => setImmediate(resolve));
    const token = send.mock.calls[0][1] as string;
    users[0].email = 'new-address@example.com';
    await expect(service.resetPassword({ token, password: 'NewPassword123' })).rejects.toMatchObject({ status: 400 });
    await expect(service.login({ ...credentials, email: users[0].email })).resolves.toHaveProperty('access_token');
  });

  it('rejects an expired reset token', async () => {
    await service.register(credentials);
    service.requestPasswordReset(credentials.email);
    await new Promise<void>(resolve => setImmediate(resolve));
    const token = send.mock.calls[0][1] as string;
    resetRequests[0].expiresAt = new Date(0);
    await expect(service.resetPassword({ token, password: 'NewPassword123' })).rejects.toMatchObject({ status: 400 });
    await expect(service.login(credentials)).resolves.toHaveProperty('access_token');
  });

  it('stores the registration email in the user email field', async () => {
    await service.register(credentials);

    expect(users[0].email).toBe('adopter@example.com');
  });

  it('stores a password hash that verifies the original password', async () => {
    await service.register(credentials);

    expect(users[0].password).not.toBe(credentials.password);
    expect(await compare(credentials.password, users[0].password)).toBe(true);
  });

  it('authenticates a registered user and returns their identity in the JWT', async () => {
    await service.register(credentials);

    const result = await service.login(credentials);

    expect(
      jwtService.verify<Record<string, unknown>>(result.access_token),
    ).toEqual(
      expect.objectContaining({
        id: 1,
        name: 'Adopter',
        email: 'adopter@example.com',
      }),
    );
  });

  it('rejects an incorrect password', async () => {
    await service.register(credentials);

    await expect(
      service.login({ ...credentials, password: 'WrongPassword' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown email', async () => {
    await expect(service.login(credentials)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('authenticates with email and password without a name', async () => {
    await service.register(credentials);
    const result = await service.login({ email: credentials.email, password: credentials.password });
    expect(jwtService.verify<Record<string, unknown>>(result.access_token).email).toBe(credentials.email);
  });

  it('validates login credentials without requiring a name', async () => {
    const input = plainToInstance(LoginAuthDto, { email: credentials.email, password: credentials.password });
    expect(await validate(input)).toEqual([]);
  });

  it.each([undefined, '', 123])('requires a valid name when registering: %s', async (name) => {
    const errors = await validate(plainToInstance(RegisterAuthDto, { ...credentials, name }));
    expect(errors.some(error => error.property === 'name')).toBe(true);
  });

  it.each(['email', 'password'])(
    'requires %s when registering',
    async (field) => {
      const input: Record<string, string> = { ...credentials };
      delete input[field];

      const errors = await validate(plainToInstance(RegisterAuthDto, input));

      expect(errors.some((error) => error.property === field)).toBe(true);
    },
  );
});
