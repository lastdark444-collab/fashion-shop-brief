# SEAM — макет магазина одежды

Демонстрационный интернет-магазин без реальной оплаты: главная, каталог с фильтрами, страница товара,
избранное, корзина, вход/регистрация с подтверждением почты, оформление заказа и админка (`/admin`),
через которую добавляется всё, что видит покупатель. ТЗ: [docs/TZ.md](docs/TZ.md),
референсы: [docs/design/README.md](docs/design/README.md).

## Запуск

Нужен Node.js 22+.

```bash
npm install
cp .env.example .env   # заполнить ADMIN_EMAIL и ADMIN_PASSWORD; SMTP для разработки можно не трогать
npm run db:seed        # схема, 5 категорий и администратор; товаров нет; повторный запуск безопасен
npm run dev            # http://localhost:3000, админка — /admin
npm run db:demo        # необязательно, только для разработки: 24 демо-товара с фото
```

### Администратор и админка

`npm run db:seed` создаёт администратора из `ADMIN_EMAIL` и `ADMIN_PASSWORD` (почта сразу
подтверждена). Пароля по умолчанию нет; в production он должен быть не короче 12 символов. Уже
созданному администратору пароль при повторном seed не перезаписывается — чтобы сменить пароль,
удалите пользователя из БД и запустите seed снова. Вход — обычным окном «Личный кабинет», в меню
появится пункт «Админка».

Админка (ТЗ 4.7): дашборд, товары (список с поиском и фильтрами, форма из трёх блоков, публикация
по чек-листу, предпросмотр черновика, архив и удаление), категории, заказы со сменой статуса,
пользователи (только просмотр). Гость и покупатель видят на `/admin/*` обычную 404, API отвечает 403.

### Фото товаров

Загружаются в форме товара (JPG, PNG, WebP до 10 МБ, до 8 на цвет; тип проверяется по содержимому).
sharp поворачивает по EXIF, удаляет метаданные и сохраняет WebP: оригинал до 2400 px и копии 800 и
200 px — в `UPLOAD_DIR` (по умолчанию `./uploads`, не в репозитории). Раздаёт их маршрут
`/media/products/<uuid>.webp`. Непривязанные файлы удаляются перед каждой загрузкой и командой
`npm run media:cleanup`. На хостинге нужен постоянный диск для `uploads/` и `data/`.

Production: `npm run build && npm start`. Для production в `.env` обязательны SMTP (`SMTP_*`,
`MAIL_FROM`) и `EMAIL_CODE_SECRET` — без них сервер не запустится и напишет, чего не хватает.

### Почта и коды подтверждения

Регистрация подтверждается 6-значным кодом из письма (ТЗ 4.6). Реализация почты выбирается сама:

- **SMTP не настроен, `npm run dev`** — `ConsoleMailSender`: письмо печатается в терминале,
  где запущен dev-сервер (блок «Письмо (ConsoleMailSender…)» с кодом).
- **Настоящие письма локально без отправки наружу** — [Mailpit](https://mailpit.axllent.org/):
  запустить `mailpit` (или `docker run -p 8025:8025 -p 1025:1025 axllent/mailpit`), в `.env` указать
  `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, `MAIL_FROM="SEAM <no-reply@seam.local>"`,
  перезапустить `npm run dev`; письма (текст и HTML) видны на http://localhost:8025.
- **Реальная доставка** — SMTP провайдера (Яндекс 360, Mail.ru, Gmail с паролем приложения,
  Unisender Go, Resend…). Отправитель `MAIL_FROM` должен быть подтверждён у провайдера (SPF/DKIM).
  Перед сдачей отправьте тестовый код на реальный ящик.

Правила кода: действует 10 минут, одноразовый, 5 неверных попыток, новый — не чаще раза в 60 секунд
и не больше 5 в час. В БД хранится только HMAC-SHA256 кода с секретом `EMAIL_CODE_SECRET`.
Пользователи, зарегистрированные до этого этапа, при первом запуске считаются подтверждёнными.

### Показать сайт другому человеку (ссылка в интернет)

Дважды кликнуть `share-site.cmd` в корне проекта (или `npm run share`). Скрипт подготовит базу,
соберёт сайт, запустит его и откроет бесплатный Cloudflare Tunnel: в окне появится ссылка вида
`https://….trycloudflare.com`, она сразу копируется в буфер обмена — её можно отправить кому угодно.

- Сайт открывается по ссылке, пока открыто окно скрипта и компьютер не спит; закрыть окно — остановить.
- При каждом запуске ссылка новая. Если сайт не менялся: `npm run share -- -SkipBuild` (без пересборки).
- Нужен установленный `cloudflared` (`winget install --id Cloudflare.cloudflared`).
- Посетители работают с вашей базой `data/seam.db`: их регистрации, корзины и заказы сохраняются у вас.
- Перед запуском закройте `npm run dev`, если он работает на порту 3000.
- Сайт запускается в production-режиме, поэтому в `.env` нужны SMTP и `EMAIL_CODE_SECRET` —
  иначе посетители не смогут зарегистрироваться, и сервер не стартует.

| Команда                 | Что делает                                 |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | dev-сервер Next.js                         |
| `npm run build`         | production-сборка                          |
| `npm start`             | запуск production-сборки                   |
| `npm run lint`          | ESLint                                     |
| `npm run typecheck`     | генерация типов маршрутов + `tsc --noEmit` |
| `npm run test`          | unit-тесты (Vitest)                        |
| `npm run format`        | Prettier                                   |
| `npm run db:seed`       | схема, миграции, категории и администратор |
| `npm run db:demo`       | демо-товары с фото (только разработка)     |
| `npm run media:cleanup` | удалить файлы фото, которых нет в БД       |

**Про `.npmrc` (`ignore-scripts=true`).** `better-sqlite3` уже содержит готовые бинарники, но при
установке по `package-lock.json` npm пытается собрать его через node-gyp — без Python и Visual Studio
Build Tools установка падает. Поэтому install-скрипты зависимостей отключены; сайту они не нужны.
Pre-commit (husky + lint-staged) после `git init` включается командой `npm run prepare`.

Сбросить данные: удалить `data/seam.db` и `uploads/`, затем снова `npm run db:seed`.

## Структура

```
src/
  app/                        страницы и API (App Router)
    (shop)/                   витрина со своей шапкой и подвалом: главная, каталог, товар (?preview=1 —
                              черновик для админа), избранное, «Спасибо за заказ»
    admin/                    админка: свой layout, доступ только для роли admin (иначе 404)
    media/[...path]/          раздача загруженных фото из UPLOAD_DIR
    api/                      auth, cart, favorites, orders, admin/* — тонкие контроллеры
  components/
    ui/                       shadcn/ui, приведённые к дизайну (44 px, 2 px, без теней)
    common/                   общие блоки: секция с товарами, плашки выбора, степпер, поле формы…
    layout/                   шапка, подвал, мобильное меню, корневые модальные окна
    home/ catalog/ product/   блоки страниц
    cart/ auth/ favorites/
    admin/                    каркас админки, редактор товара (основное, цвета и фото, остатки), таблицы
  stores/                     Zustand: ui-store (модальные окна, шаг входа, почта на подтверждении), cart-store, favorites-store
  hooks/                      useMediaQuery, useScrolled, useFormState, useAuthActions, useCountdown
  lib/api-client.ts           fetch к своему API, ошибки → ApiError с полями
  config/                     бренд, меню, подвал, главная, каталог, размеры, палитра, статусы заказа
  shared/                     общее для клиента и сервера
    dto/                      типы ответов API (camelCase, деньги в виде { amountKop, formatted })
    schemas/                  Zod-схемы входных данных (сообщения на русском)
    lib/                      цены/даты/склонения, URL каталога, расчёт корзины, лимиты, размеры
  server/
    container.ts              composition root: репозитории и сервисы
    errors.ts                 AppError → Validation / Unauthorized / Forbidden / EmailNotVerified / NotFound /
                              Conflict / TooManyRequests / MailDelivery, toHttpError
    validation.ts             parseInput: Zod-схема → данные или ValidationError по полям
    config.ts, startup.ts     переменные окружения; проверка SMTP и секрета при старте (instrumentation.ts)
    http/                     обёртка route handler'ов (+ проверка Origin), сессия в cookie, лимиты запросов, 404
    mail/                     MailSender: SmtpMailSender (Nodemailer), ConsoleMailSender, шаблон письма с кодом
    lib/                      часы, хеш паролей, HMAC кодов, ограничитель частоты в памяти
    auth/                     requireUser / requireAdmin (route handler), getAdminOrNotFound (страницы), assertAdmin (сервисы)
    domain/                   ProductReadiness (чек-лист публикации), OrderStatusPolicy (переходы статусов)
    media/                    ImageProcessor (sharp), FileStorage (LocalFileStorage), проверка загрузок, ProductImageStore
    db/                       подключение, схема, версионные миграции, транзакции, seed, demo
    repositories/             интерфейсы, строки БД, реализации на SQLite (sqlite/)
    mappers/                  строки БД → DTO
    services/                 Auth, Verification, Catalog, Cart, Favorites, Order, Admin* (+ тесты)
public/images/                hero, плитки категорий (tiles/), исходники демо-фото (products/, placeholders/)
uploads/                      загруженные фото товаров (UPLOAD_DIR, в .gitignore)
```

Слои: route handler (или серверная страница) → Service → Repository. Сервисы получают зависимости
через конструктор и не знают про HTTP, репозитории не знают про бизнес-правила. Все SQL-запросы
параметризованы; списки в фильтрах передаются JSON-массивом через `json_each`.

## API

| Метод и путь                          | Назначение                                                        |
| ------------------------------------- | ----------------------------------------------------------------- |
| `POST /api/auth/register`             | регистрация без сессии, отправляет код на почту                   |
| `POST /api/auth/verify`               | проверка кода: подтверждает почту и создаёт сессию                |
| `POST /api/auth/resend`               | повторная отправка кода (ответ одинаковый для любых адресов)      |
| `POST /api/auth/login`, `/logout`     | вход (почта не подтверждена — `403 EMAIL_NOT_VERIFIED`) и выход   |
| `GET /api/auth/me`                    | текущий пользователь (с ролью) или `null`                         |
| `GET /api/cart`                       | корзина вошедшего                                                 |
| `PUT /api/cart`                       | заменить содержимое; `mode: "merge"` — слить гостевую после входа |
| `POST /api/cart/items`                | добавить позицию                                                  |
| `PATCH`/`DELETE /api/cart/items/[id]` | изменить количество / удалить                                     |
| `POST /api/cart/preview`              | гостевая корзина: цены и остатки из БД, без записи                |
| `GET`/`POST`/`DELETE /api/favorites`  | избранное (`DELETE ?productId=`)                                  |
| `POST /api/orders`                    | оформить заказ `paid` в одной транзакции                          |
| `GET /media/products/<uuid>.webp`     | фото товара (`-800` — карточка, `-200` — миниатюра), кэш на год   |

Каталог и товар читаются серверными страницами напрямую через сервисы — только опубликованное.

Админка (все пути — роль `admin`, иначе `403`):

| Метод и путь                                                 | Назначение                                       |
| ------------------------------------------------------------ | ------------------------------------------------ |
| `GET /api/admin/stats`                                       | дашборд                                          |
| `GET`/`POST /api/admin/products`                             | список (поиск, фильтры, страницы по 20), создать |
| `GET`/`PATCH`/`DELETE /api/admin/products/[id]`              | товар; `status: draft/archived`; удаление        |
| `POST /api/admin/products/[id]/publish`, `/unpublish`        | публикация по чек-листу / в черновик             |
| `PUT /api/admin/products/[id]/colors`, `/variants`           | цвета целиком; сетка «цвет × размер → остаток»   |
| `POST /api/admin/products/[id]/colors/[colorId]/images`      | загрузка фото (multipart, поле `files`)          |
| `PATCH /api/admin/products/[id]/images/reorder`              | порядок фото цвета                               |
| `PATCH`/`DELETE /api/admin/images/[id]`                      | alt и источник; удаление вместе с файлами        |
| `GET`/`POST /api/admin/categories`, `PATCH`/`DELETE …/[id]`  | категории                                        |
| `GET /api/admin/orders`, `GET …/[id]`, `PATCH …/[id]/status` | заказы и смена статуса                           |
| `GET /api/admin/users`                                       | пользователи                                     |

Защита: изменяющие запросы (`POST`/`PUT`/`PATCH`/`DELETE`) с чужим `Origin` получают `403`;
`login`, `register`, `verify`, `resend` ограничены по IP и по почте (счётчик в памяти, `429` с
`Retry-After`). Лимиты — `src/server/http/rate-limit.ts`.

## Данные

- Деньги хранятся в копейках, на клиент уходят как `{ amountKop, formatted: "4 999 ₽" }`.
- Сессия — случайный токен в httpOnly-cookie (`sameSite=lax`, `secure` в production, 30 дней), пароли — bcrypt.
- Seed: 5 категорий (women, men, home — системные) и администратор. Ни одного товара, заказа и покупателя.
- Demo (`npm run db:demo`, только разработка): 24 опубликованных товара, у каждого 1–3 цвета,
  2–4 фото и варианты с остатками (часть распродана). Готовые снимки — `PRODUCT_PHOTOS` в
  `src/server/db/demo-data.ts`, остальное — заглушки; всё проходит обработку sharp.
- Размеры: одежда XS–XL, обувь 36–45, аксессуары ONE SIZE (`src/config/sizes.ts`).
- Статусы товара: черновик, опубликован, архив. Статусы заказа и переходы — `src/config/order-status.ts`;
  отмена возвращает остатки. Позиции заказа хранят снимки названия, цвета, размера и цены.
- Схема версионируется (`PRAGMA user_version`): старая БД доводится миграциями при открытии.
