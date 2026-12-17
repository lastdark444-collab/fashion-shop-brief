import { randomBytes } from "node:crypto";
import type { PendingVerificationDto, UserDto } from "@/shared/dto";
import type { LoginInput, RegisterInput, VerifyEmailInput } from "@/shared/schemas/auth";
import { ConflictError, EmailNotVerifiedError, UnauthorizedError } from "@/server/errors";
import type { Clock } from "@/server/lib/clock";
import type { PasswordHasher } from "@/server/lib/password-hasher";
import { toUserDto } from "@/server/mappers/user-mapper";
import type { SessionRepository, UserRepository } from "@/server/repositories/interfaces";
import type { UserRow } from "@/server/repositories/rows";
import type { VerificationService } from "@/server/services/verification-service";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Одно сообщение на «нет такой почты» и «неверный пароль», чтобы не раскрывать наличие аккаунта. */
export const INVALID_CREDENTIALS_MESSAGE = "Неверная почта или пароль";
export const EMAIL_TAKEN_MESSAGE = "Этот адрес уже зарегистрирован";

export interface AuthServiceOptions {
  sessionTtlDays: number;
}

export interface AuthResult {
  user: UserDto;
  session: { token: string; expiresAt: Date };
}

/**
 * Регистрация, вход и сессии. Войти можно только с подтверждённой почтой:
 * регистрация отправляет код, сессия открывается после его проверки (verifyEmail).
 */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
    private readonly verification: VerificationService,
    private readonly clock: Clock,
    private readonly options: AuthServiceOptions,
  ) {}

  /**
   * Создаёт пользователя без подтверждения и отправляет код. Сессию не открывает.
   * Повторная регистрация на неподтверждённую почту обновляет имя и пароль.
   */
  async register(input: RegisterInput): Promise<PendingVerificationDto> {
    const existing = this.users.findByEmail(input.email);
    if (existing?.email_verified_at) {
      throw new ConflictError(EMAIL_TAKEN_MESSAGE, { email: [EMAIL_TAKEN_MESSAGE] });
    }

    const passwordHash = await this.hasher.hash(input.password);
    const user = existing
      ? this.users.updateUnverified(existing.id, { name: input.name, passwordHash })
      : this.users.create({ email: input.email, passwordHash, name: input.name });
    return this.verification.sendIfAllowed(user);
  }

  /** Вход. Верные данные, но почта не подтверждена — 403 EMAIL_NOT_VERIFIED и новый код (с учётом лимитов). */
  async login(input: LoginInput): Promise<AuthResult> {
    const user = this.users.findByEmail(input.email);
    const valid = user ? await this.hasher.verify(input.password, user.password_hash) : false;
    if (!user || !valid) throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);

    if (!user.email_verified_at) {
      throw new EmailNotVerifiedError(await this.verification.sendIfAllowed(user));
    }
    return this.startSession(user);
  }

  /** Верный код подтверждает почту и сразу открывает сессию. */
  verifyEmail(input: VerifyEmailInput): AuthResult {
    return this.startSession(this.verification.verify(input.email, input.code));
  }

  logout(token: string): void {
    this.sessions.delete(token);
  }

  /** Пользователь по токену из cookie; null, если сессии нет, она истекла или почта не подтверждена. */
  getUserBySession(token: string | undefined): UserDto | null {
    if (!token) return null;
    const session = this.sessions.findActive(token, this.clock.now().toISOString());
    if (!session) return null;
    const user = this.users.findById(session.user_id);
    return user?.email_verified_at ? toUserDto(user) : null;
  }

  /** То же, но для мест, где вход обязателен. */
  requireUser(token: string | undefined): UserDto {
    const user = this.getUserBySession(token);
    if (!user) throw new UnauthorizedError();
    return user;
  }

  private startSession(user: UserRow): AuthResult {
    const now = this.clock.now();
    this.sessions.deleteExpired(now.toISOString());
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + this.options.sessionTtlDays * DAY_MS);
    this.sessions.create({ id: token, user_id: user.id, expires_at: expiresAt.toISOString() });
    return { user: toUserDto(user), session: { token, expiresAt } };
  }
}
