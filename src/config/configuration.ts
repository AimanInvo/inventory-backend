// src/config/configuration.ts

export default () => ({
  port: Number(process.env.PORT ?? 3000),

  database: {
    url: process.env.DATABASE_URL,
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  },

  bcrypt: {
    saltRounds: Number(
      process.env.BCRYPT_SALT_ROUNDS ?? 12,
    ),
  },
});