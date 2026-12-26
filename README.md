# AutoRia Clone: Backend (Node.js + Express + TypeScript + MongoDB)

Контрольна робота BackEnd Node.js. Платформа оголошень про продаж авто: ролі на основі пермішинів, базовий і преміум акаунти, перевірка оголошень на нецензурну лексику, ціни у трьох валютах (курс ПриватБанку), статистика переглядів і середніх цін, завантаження фото в AWS S3, cron, Swagger, Docker.

**Стек:** Node.js 20, Express 4, TypeScript (strict), MongoDB (Mongoose), JWT (access/refresh), bcryptjs, Joi, Nodemailer, node-cron, Multer, AWS S3, Swagger UI, ESLint.

## 1. Швидкий запуск

### Варіант A: Docker (все піднімається однією командою)

```bash
git clone https://github.com/lmliliia/BE-Node.js-final-test.git
cd BE-Node.js-final-test
docker compose up --build
```

Запускається MongoDB і застосунок. Щоб контейнер працював із хмарною БД, задайте змінну `DOCKER_MONGO_URI` (рядок Atlas). Курс за замовчуванням береться з API ПриватБанку (`CURRENCY_MODE=live`). При старті автоматично створюються ролі, адміністратор, довідник марок і моделей та демо-дані.

| Що | Адреса | Credentials |
|---|---|---|
| API | http://localhost:3000 | |
| Swagger | http://localhost:3000/docs | |
| Health | http://localhost:3000/health | |
| MongoDB (docker) | `mongodb://root:rootpassword@localhost:27017/autoria?authSource=admin` | user `root`, password `rootpassword` |

### Варіант B: локально (з хмарною БД MongoDB Atlas)

Потрібен Node.js 20.19 або новіший.

```bash
npm install
npm run dev              # розробка (tsx watch)
# або продакшн-режим:
npm run build && npm start
```

Початкові дані (ролі, адмін, марки, демо-користувачі й оголошення) створюються автоматично при старті сервера, якщо в `.env` задано `SEED_DEMO=true`. Окремо їх можна створити командою `npm run seed`.

### Credentials хмарної БД (MongoDB Atlas)

Рядок підключення до MongoDB Atlas записаний у файлі `.env` у корені проєкту (змінна `MONGO_URI`). Це навчальний проєкт, тому файл `.env` закомічений навмисно. Додатково налаштовувати нічого не потрібно.

## 2. Змінні середовища

Повний список із поясненнями в `.env.example`. Основні:

| Змінна | Призначення |
|---|---|
| `MONGO_URI` | рядок підключення до MongoDB |
| `JWT_*` | секрети та терміни дії токенів |
| `MAIL_MODE` | `mock` (листи друкуються в консоль) або `smtp` |
| `CURRENCY_MODE` | `live` (API ПриватБанку) або `mock` (фіксовані курси) |
| `AWS_S3_BUCKET` | якщо задано, фото зберігаються в S3, інакше локально в `/uploads` |
| `SEED_DEMO` | `true` створює демо-користувачів та оголошення |
| `DISABLED_MODULES` | вимкнення модулів без зміни коду (`auth,users,catalog,currency,adverts`) |

## 3. Демо-акаунти

| Роль | Email | Пароль |
|---|---|---|
| Admin | `admin@autoria.test` | `Admin123!` |
| Manager | `manager@autoria.test` | `Manager123!` |
| Buyer | `buyer@autoria.test` | `Buyer123!` |
| Seller (basic) | `seller.basic@autoria.test` | `Seller123!` |
| Seller (premium) | `seller.premium@autoria.test` | `Seller123!` |

## 4. Postman

Файли в папці `postman`:
- `AutoRia.postman_collection.json` (колекція)
- `AutoRia.postman_environment.json` (змінна `baseUrl`)

Як перевірити:
1. Запустіть сервер.
2. У Postman натисніть **Import** і додайте обидва файли.
3. Наведіть курсор на колекцію, натисніть **Run**, потім **Start run**.

Токени та id зберігаються у змінні колекції автоматично, а кожен запит має перевірку статусу. Папки йдуть у порядку флоу: Health, Auth, Catalog, Currency, Adverts (базовий продавець), Premium і статистика, Перевірка лексики та модерація, Admin/Manager.

Запит **Upload images** використовує `postman/test-car.png`. Якщо Postman не знайшов файл, виберіть його вручну у вкладці Body. З консолі: `npx newman run postman/AutoRia.postman_collection.json` із кореня проєкту.

Колекція генерується скриптом: `npm run build:postman`.

## 5. Ролі та пермішини

Права перевіряються за пермішинами, а не за назвою ролі. Ролі зберігаються в колекції `roles` (ім'я та список пермішинів), тому нові ролі додаються даними, без зміни коду.

| Роль | Можливості |
|---|---|
| buyer | зв'язатися з продавцем |
| seller | створювати, редагувати та видаляти свої оголошення, купувати преміум, повідомляти про відсутню марку |
| manager | модерація, бан користувачів, видалення чужих оголошень, керування довідником, перегляд статистики |
| admin | усе (`*`); єдиний, хто створює менеджерів |
| dealer_* | заготовка під автосалони (адмін, менеджер, сейл, механік) |

Підтримка автосалонів закладена в архітектурі: модель `Dealership`, прив'язка користувачів та оголошень до салону, пермішини `advert:update:dealership` і `advert:delete:dealership`.

## 6. Бізнес-логіка

- **Типи акаунтів:** basic (одне оголошення, без статистики) і premium (необмежено оголошень і статистика). Покупка преміуму замокана (`POST /api/users/me/premium`).
- **Марки та моделі:** вибір із довідника. Якщо потрібної немає, продавець надсилає запит `POST /api/brand-requests`, менеджери отримують лист.
- **Ціна:** задається в одній валюті (USD, EUR, UAH). Інші рахуються за курсом продажу ПриватБанку. В оголошенні зберігаються введена ціна, ціни в усіх валютах і курс, за яким рахували. Курс оновлюється раз на день (cron).
- **Перевірка лексики:** чисте оголошення стає `active`, інакше `needs_edit`. Редагувати можна до 3 невдалих спроб, після третьої оголошення стає `inactive`, а менеджерам надсилається лист. Менеджер схвалює або відхиляє оголошення через `PATCH /api/adverts/:id/moderation`.
- **Статистика (тільки premium):** `GET /api/adverts/:id/statistics`. Перегляди (всього, за добу, тиждень, місяць) і середня ціна такого авто по регіону оголошення та по Україні.
- **Список оголошень:** пагінація, фільтри (марка, модель, регіон, місто, рік, ціна у валюті) і сортування.
- **Фото:** `POST /api/adverts/:id/images`, зберігаються в AWS S3 або локально.

## 7. Що замокано

| Що | Як |
|---|---|
| Пошта | листи друкуються в консоль сервера (`MAIL_MODE=mock`) |
| Скидання пароля | токен повертається у відповіді як `debugToken` для будь-якого акаунту (лише `MAIL_MODE=mock`, не для продакшну) |
| Платіж за преміум | `src/services/payment.service.ts` |
| Курс валют | `CURRENCY_MODE=mock` |
| Сховище фото | локальна папка `uploads/`, якщо не задано `AWS_S3_BUCKET` |

## 8. Архітектура

```
src/
  config/       налаштування та підключення до БД
  constants/    пермішини, ролі, enum-и
  models/       Mongoose-схеми
  modules/      auth, users, catalog, currency, adverts (маршрути та валідація)
  services/     бізнес-логіка
  middlewares/  авторизація й пермішини, валідація (Joi), завантаження файлів, помилки
  presenters/   формат відповідей без чутливих полів
  types/        спільні типи
  scripts/      seed.ts
  docs/         Swagger (OpenAPI)
```

Шари: маршрут, сервіс, модель. Інтеграції (пошта, платіж, сховище, курс) ізольовані в сервісах. Модулі реєструються в `src/modules/index.ts` і вимикаються змінною `DISABLED_MODULES`.

## 9. Скрипти

```bash
npm run dev        # розробка
npm run build      # збірка TypeScript у dist/
npm start          # запуск зібраного коду
npm run seed       # початкові дані
npm test           # юніт-тести
npm run typecheck  # перевірка типів
npm run lint       # ESLint
```

## 10. Деплой на AWS

Застосунок контейнеризований (`Dockerfile`, `docker-compose.yml`). Типовий шлях: зібрати образ, завантажити в ECR, запустити в ECS Fargate або на EC2. `MONGO_URI` вказує на Atlas, секрети передаються через змінні середовища або Secrets Manager, а для фото задається `AWS_S3_BUCKET`.
