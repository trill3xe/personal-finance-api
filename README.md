# cash — Personal Finance API

REST API для учёта личных финансов. Проект построен на Node.js, Express.js, Prisma ORM и PostgreSQL.

## Технологии

- Node.js ES Modules
- Express.js
- Prisma ORM
- PostgreSQL
- Argon2 для хеширования паролей
- JSON Web Token (JWT)

## Сущности

- `User` — пользователь и владелец данных
- `Account` — счёт пользователя
- `Category` — системная или личная категория операции
- `Transaction` — доход или расход
- `AccountActivity` — история создания счетов и изменений их баланса

## ER-диаграмма

```mermaid
erDiagram
    USER {
        int id PK
        string email UK
        string name
        string password_hash
        enum role
        datetime created_at
    }

    ACCOUNT {
        int id PK
        int user_id FK
        string name
        string currency
        int balance
        datetime created_at
    }

    CATEGORY {
        int id PK
        int user_id FK "nullable"
        string title
        enum type
        boolean is_system
    }

    TRANSACTION {
        int id PK
        int user_id FK
        int account_id FK
        int category_id FK
        enum type
        int amount
        string description "nullable"
        datetime transaction_date
        datetime created_at
    }

    ACCOUNT_ACTIVITY {
        int id PK
        int user_id FK
        int account_id FK "nullable"
        string account_name
        string currency
        string action
        string description
        int balance_delta "nullable"
        int balance_after "nullable"
        datetime created_at
    }

    USER ||--o{ ACCOUNT : owns
    USER ||--o{ CATEGORY : creates
    USER ||--o{ TRANSACTION : creates
    ACCOUNT ||--o{ TRANSACTION : contains
    CATEGORY ||--o{ TRANSACTION : categorizes
    USER ||--o{ ACCOUNT_ACTIVITY : has
    ACCOUNT ||--o{ ACCOUNT_ACTIVITY : tracks
```

### Связи

- `Account.userId -> User.id` с каскадным удалением.
- `Category.userId -> User.id` с каскадным удалением; поле может быть `NULL` для системной категории.
- `Transaction.userId -> User.id` с каскадным удалением.
- `Transaction.accountId -> Account.id` с каскадным удалением.
- `Transaction.categoryId -> Category.id` с запретом удаления категории, которая используется в операциях.
- `AccountActivity.accountId -> Account.id` с `SET NULL`, чтобы история сохранялась после удаления счёта.
- `AccountActivity.userId -> User.id` с каскадным удалением.

## Быстрый запуск

### Требования

- Node.js 20 или новее
- PostgreSQL 14 или новее

### Установка

```bash
npm install
```

Создайте локальный файл `.env`:

```env
PORT=3000
DATABASE_URL="postgresql://postgres:ПАРОЛЬ@localhost:5432/personal_finance_db?schema=public"
JWT_SECRET="замените-на-длинный-случайный-секрет"
JWT_EXPIRES_IN="24h"
```

Создайте базу `personal_finance_db` в PostgreSQL и выполните:

```bash
npx prisma migrate deploy
npx prisma db seed
npx prisma generate
npm start
```

`npx prisma db seed` удаляет текущие записи пользователей, счетов, категорий и операций, затем загружает тестовые данные. Пароль тестового администратора генерируется при каждом запуске и выводится в консоль.

Для разработки:

```bash
npm run dev
```

### Тесты API

Тесты запускаются через Supertest и встроенный Node.js test runner. В PowerShell укажите подключение к тестовой базе и секрет для JWT:

```bash
$env:DATABASE_URL = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/personal_finance_test?schema=public"
$env:JWT_SECRET = "test-secret"
npx prisma migrate deploy
npm test
```

База `personal_finance_test` должна быть заранее создана. Укажите свои PostgreSQL credentials в `DATABASE_URL`; миграции применяются вручную командой `npx prisma migrate deploy`.

Проверка сервера:

```http
GET http://localhost:3000/api/health
```

### Веб-интерфейс

После запуска backend откройте в браузере:

```text
http://localhost:3000/
```

Интерфейс адаптирован для мобильных устройств и позволяет зарегистрироваться или войти, просматривать финансовую сводку, управлять счетами и категориями, а также создавать, изменять и удалять операции. Сводка и график учитывают валюту счетов, история операций содержит журнал изменений баланса, а список операций можно экспортировать в CSV. Данные загружаются из API; для защищённых запросов используется JWT из текущей сессии.

Встроенная инструкция открывается кнопкой «Как пользоваться?» в верхней панели или внизу страницы. В ней есть пошаговые иллюстрации и советы по обзору, счетам, операциям и категориям.

## Тестовые аккаунты

После запуска seed доступны фиксированные test-ID:

| Роль | Email | Пароль | User ID |
|---|---|---|---|
| Администратор | `admin@finance.com` | Сгенерированный при запуске seed пароль из вывода команды | 1 |
| Пользователь | `brittany@gmail.com` | `RegularUser123!` | 2 |
| Пользователь | `michael@gmail.com` | `!321resU!` | 3 |

Счета:

| Account ID | Владелец | Название |
|---|---|---|
| 1 | Бриттани | Основная карта Kaspi |
| 2 | Бриттани | Наличные |
| 3 | Майкл | Зарплатная карта |

Категории `1–4` системные. Категория `5` личная и принадлежит Бриттани.

## Аутентификация

Получите JWT через вход:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "michael@gmail.com",
  "password": "!321resU!"
}
```

Передавайте токен в защищённых запросах:

```http
Authorization: Bearer <JWT>
```

Публичная регистрация всегда создаёт пользователя с ролью `USER`.
При регистрации имя может содержать от одного символа, пароль — минимум 8 символов.

### Администрирование

| Метод | URL | Доступ | Назначение |
|---|---|---|---|
| GET | `/api/admin/clients?page=1&pageSize=20&search=...` | Admin | Постраничный поиск клиентов по имени или email |
| GET | `/api/admin/clients/:id` | Admin | Данные выбранного клиента: счета, категории, последние операции и история баланса |

Данные клиента загружаются отдельно только при открытии его карточки. Администратор может просматривать клиентские данные, но не может менять чужие счета, категории или операции. Обычные API-списки и сводки, включая запросы администратора, ограничены данными текущего пользователя.

## API endpoints

### Auth

| Метод | URL | Доступ | Назначение |
|---|---|---|---|
| POST | `/api/auth/register` | Guest | Регистрация |
| POST | `/api/auth/login` | Guest | Вход и получение JWT |
| GET | `/api/auth/profile` | User/Admin | Получить свой профиль |
| PATCH | `/api/auth/profile` | User/Admin | Изменить имя, email или пароль |

Регистрация:

```json
{
  "email": "new.user@example.com",
  "password": "Password123!",
  "name": "Новый пользователь"
}
```

Успешный ответ: `201`.

Вход:

```json
{
  "email": "new.user@example.com",
  "password": "Password123!"
}
```

Успешный ответ: `200`.

Для смены пароля передайте `currentPassword` и `newPassword` (минимум 8 символов). При изменении email или пароля API выдаёт обновлённый JWT.

### Accounts

Все routes требуют JWT.

| Метод | URL | Доступ | Назначение |
|---|---|---|---|
| GET | `/api/accounts` | User/Admin | Список счетов |
| GET | `/api/accounts/history` | User/Admin | История создания счетов и изменений баланса |
| GET | `/api/accounts/:id` | Владелец | Один счёт |
| POST | `/api/accounts` | User/Admin | Создать свой счёт |
| PATCH | `/api/accounts/:id` | Владелец | Обновить свой счёт |
| DELETE | `/api/accounts/:id` | Владелец | Удалить свой счёт |

Создание счёта:

```json
{
  "name": "Новая карта",
  "currency": "KZT",
  "balance": 10000
}
```

Успешные ответы: `200`, `201`.

При обновлении счёта через `PATCH /api/accounts/:id` можно изменить `name`, `currency` и `balance`. Ручная корректировка `balance` не создаёт запись в истории операций.
Название счёта может состоять из одного символа. Баланс должен быть целым числом и может быть отрицательным.

### Categories

| Метод | URL | Доступ | Назначение |
|---|---|---|---|
| GET | `/api/categories` | Guest | Только системные категории |
| GET | `/api/categories/my` | User/Admin | Системные и личные категории |
| GET | `/api/categories/admin?page=1&pageSize=25&search=...&type=INCOME` | Admin | Постраничный поиск категорий по названию или email владельца |
| GET | `/api/categories/:id` | Публичная: guest; личная: владелец | Категория по ID |
| POST | `/api/categories` | User/Admin | Создать личную категорию |
| PATCH | `/api/categories/:id` | Владелец; для системной — Admin | Обновить категорию |
| DELETE | `/api/categories/:id` | Владелец; для системной — Admin | Удалить категорию |

Создание категории:

```json
{
  "title": "Учеба",
  "type": "EXPENSE"
}
```

`type` принимает только `INCOME` или `EXPENSE`.
Название категории может состоять из одного символа.

### Transactions

Все routes требуют JWT.

| Метод | URL | Доступ | Назначение |
|---|---|---|---|
| GET | `/api/transactions` | User/Admin | Список операций |
| GET | `/api/transactions/summary` | User/Admin | Итоги |
| GET | `/api/transactions/:id` | Владелец | Операция по ID |
| POST | `/api/transactions` | User/Admin | Создать операцию |
| PATCH | `/api/transactions/:id` | Владелец | Изменить сумму, описание, дату или категорию |
| DELETE | `/api/transactions/:id` | Владелец | Удалить операцию |

Создание операции Майкла со счёта `3`:

```json
{
  "accountId": 3,
  "categoryId": 2,
  "amount": 50000,
  "description": "Оплата фриланса"
}
```

Успешные ответы:

- создание — `201`
- чтение и обновление — `200`
- удаление — `200`

Расходы могут превышать текущий баланс счёта; в этом случае баланс станет отрицательным.
Итоги доходов и расходов возвращаются отдельно по валютам счетов, суммы разных валют не складываются между собой.

## Типичные ошибки

| Код | Ситуация |
|---|---|
| 400 | Некорректный JSON, поля или типы данных |
| 401 | Нет JWT или токен недействителен |
| 403 | Ресурс принадлежит другому пользователю или прав недостаточно |
| 404 | Маршрут или запись не найдена |
| 409 | Конфликт данных или недостаточно средств |
| 500 | Непредвиденная ошибка сервера |

## Тестирование

Для проверки API используется Postman. Перед тестами подготовьте и заполните PostgreSQL:

```bash
npx prisma migrate deploy
npx prisma db seed
```

Проверенные вручную сценарии в Postman:

- CRUD всех сущностей;
- связанная выборка счетов с операциями;
- регистрация с ролью `USER`;
- вход и получение JWT;
- запросы без JWT — `401`;
- доступ к чужому ресурсу — `403`;
- административный доступ;
- некорректный запрос — `400`;
- конфликт удаления — `409`.
- отсутствующий маршрут — `404`;
- некорректный формат JSON — `400`;
- проверка health endpoint — `200`.

При демонстрации используйте отдельные запросы Postman для auth, проверки ролей и CRUD-сущностей.

## Структура проекта

```text
src/
  config/       Prisma-клиент
  controllers/  HTTP-адаптеры
  middleware/   JWT и централизованная обработка ошибок
  routes/       Маршруты Express
  services/     Бизнес-логика и Prisma-запросы
  utils/        Общие классы ошибок
prisma/
  migrations/   Миграции PostgreSQL
  schema.prisma Описание моделей и связей
  seed.js       Тестовые данные
```

Не публикуйте `.env`, реальные пароли, JWT-токены и каталог `node_modules`.
