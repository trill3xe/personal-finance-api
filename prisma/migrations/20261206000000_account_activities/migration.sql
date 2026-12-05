CREATE TABLE "account_activities" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "account_id" INTEGER,
    "account_name" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "balance_delta" INTEGER,
    "balance_after" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_activities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "account_activities_user_id_created_at_idx" ON "account_activities"("user_id", "created_at");
CREATE INDEX "account_activities_account_id_created_at_idx" ON "account_activities"("account_id", "created_at");

ALTER TABLE "account_activities" ADD CONSTRAINT "account_activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_activities" ADD CONSTRAINT "account_activities_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "account_activities" ("user_id", "account_id", "account_name", "currency", "action", "description", "created_at")
SELECT "user_id", "id", "name", "currency", 'ACCOUNT_CREATED', 'Счёт добавлен; детальная история началась после обновления приложения', "created_at"
FROM "accounts";
