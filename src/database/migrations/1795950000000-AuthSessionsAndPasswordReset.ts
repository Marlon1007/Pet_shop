import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthSessionsAndPasswordReset1795950000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE auth_session (
        id uuid PRIMARY KEY,
        user_id integer NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query('CREATE INDEX auth_session_user_expiry_idx ON auth_session (user_id, expires_at)');
    await queryRunner.query(`
      CREATE TABLE password_reset (
        user_id integer PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
        email varchar(100) NOT NULL,
        digest varchar(64) NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE password_reset');
    await queryRunner.query('DROP TABLE auth_session');
  }
}
