<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Class 18

Pet listing follows the class query-builder workflow. The authenticated endpoint
`GET /pet/back` accepts optional `q` (case-sensitive name search), `sort` (`asc` or
`desc` by age), and `page` (positive integer, default `1`). Each page contains up
to two pets. The response contains `data`, `total`, `page`, and `last_page`.
The original `GET /pet` returns an array.

Use `docs/rest/pet.rest` for the slide-by-slide requests. Set the account values
and an existing breed ID, then execute the named login request to obtain a token.
Swagger is available at `/api` with bearer authorization.

Pet creation requires `name`, numeric `breed`, integer `age`, and `gender`.
`image` and `status` are optional. Updates accept partial payloads.

Run the focused checks with `npm test -- --runInBand --runTestsByPath
src/modules/pet/pet.service.spec.ts src/modules/pet/pet.controller.spec.ts`.

## Authentication

Public registration at `POST /auth/register` accepts `name`, `email` and
`password`. New accounts can sign in immediately and have full staff access.
`POST /auth/login` returns a bearer JWT for the current session, and
`POST /auth/logout` revokes that session. Exchanging a valid recovery token
for a new password at `POST /auth/reset-password` revokes all account sessions.

Set `JWT_SECRET` to a random signing key in the local, ignored
`.env.development` file or in the process environment. For example, generate
a value with `openssl rand -hex 32`. The auth configuration reads process
variables first. `JWT_SESSION_TTL_SECONDS` defaults to `28800`. Change it and
restart Nest to give newly issued tokens a different lifetime. Set
`FRONTEND_URL` to the Angular origin if it differs from `http://localhost:4200`.

Run `npm run migration:run` with the existing PostgreSQL configuration before
starting the updated backend. This migration adds two tables. Existing users
keep their accounts and passwords and sign in again to obtain a session-backed JWT.

Start or reuse a local Mailpit instance. To start an instance with Podman:

```bash
podman run --rm --name pet-shop-mailpit -p 127.0.0.1:8025:8025 docker.io/axllent/mailpit
```

The backend sends through Mailpit's HTTP API. `MAILPIT_URL` defaults to
`http://127.0.0.1:8025` and `MAIL_FROM` defaults to `no-reply@pet-shop.test`.
Use a test account, request a reset from the login screen, and open the link
from the Mailpit inbox. The link expires after 15 minutes and can be used once.
