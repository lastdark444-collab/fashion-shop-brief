import { z } from "zod";

/** Пустая переменная в .env (`SMTP_HOST=`) считается незаданной. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema,
  );

const envSchema = z.object({
  DATABASE_PATH: z.string().min(1).default("data/seam.db"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  SMTP_HOST: optional(z.string().trim().optional()),
  SMTP_PORT: optional(z.coerce.number().int().positive().default(587)),
  SMTP_SECURE: optional(
    z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  ),
  SMTP_USER: optional(z.string().optional()),
  SMTP_PASS: optional(z.string().optional()),
  MAIL_FROM: optional(z.string().trim().optional()),
  EMAIL_CODE_SECRET: optional(z.string().optional()),

  /** Каталог загруженных фото: не в public/ и не в репозитории. */
  UPLOAD_DIR: optional(z.string().trim().default("uploads")),
  /** Администратор, которого создаёт npm run db:seed. Пароля по умолчанию нет. */
  ADMIN_EMAIL: optional(z.string().trim().toLowerCase().optional()),
  ADMIN_PASSWORD: optional(z.string().optional()),
});

export type ServerConfig = z.infer<typeof envSchema>;

export function loadServerConfig(
  env: Record<string, string | undefined> = process.env,
): ServerConfig {
  return envSchema.parse(env);
}

/** Ошибка настройки окружения: текст объясняет, что поправить в .env. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const MIN_SECRET_LENGTH = 32;
/** Только для разработки и тестов: в production секрет обязателен. */
const DEV_CODE_SECRET = "seam-dev-only-email-code-secret-not-for-production";

/** Секрет HMAC для кодов подтверждения. В production — обязательный и длинный. */
export function resolveCodeSecret(config: ServerConfig): string {
  const secret = config.EMAIL_CODE_SECRET;
  if (config.NODE_ENV === "production") {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new ConfigError(
        `EMAIL_CODE_SECRET не задан или короче ${MIN_SECRET_LENGTH} символов. ` +
          `Сгенерируйте: node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`,
      );
    }
    return secret;
  }
  return secret ?? DEV_CODE_SECRET;
}
