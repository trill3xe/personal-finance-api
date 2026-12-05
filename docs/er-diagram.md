# ER-диаграмма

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

## Связи

- `Account.userId -> User.id` с каскадным удалением.
- `Category.userId -> User.id` с каскадным удалением; поле может быть `NULL` для системной категории.
- `Transaction.userId -> User.id` с каскадным удалением.
- `Transaction.accountId -> Account.id` с каскадным удалением.
- `Transaction.categoryId -> Category.id` с запретом удаления категории, которая используется в операциях.
- `AccountActivity.accountId -> Account.id` с `SET NULL`, чтобы история сохранялась после удаления счёта.
- `AccountActivity.userId -> User.id` с каскадным удалением.
