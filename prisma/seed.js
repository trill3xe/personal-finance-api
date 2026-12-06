import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
    const adminPassword = randomBytes(24).toString('hex');
    const adminHash = await argon2.hash(adminPassword);
    const userHash1 = await argon2.hash('RegularUser123!');
    const userHash2 = await argon2.hash('!321resU!');

    await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE "transactions", "categories", "accounts", "users" RESTART IDENTITY CASCADE;'
    );

    await prisma.user.create({
        data: {
            id: 1,
            email: 'admin@finance.com',
            name: 'Администратор Системы',
            passwordHash: adminHash,
            role: 'ADMIN',
        },
    });

    const user1 = await prisma.user.create({
        data: {
            id: 2,
            email: 'brittany@gmail.com',
            name: 'Бриттани',
            passwordHash: userHash1,
            role: 'USER',
        },
    });

    const user2 = await prisma.user.create({
        data: {
            id: 3,
            email: 'michael@gmail.com',
            name: 'Майкл',
            passwordHash: userHash2,
            role: 'USER',
        },
    });

    const catSalary = await prisma.category.create({
        data: { id: 1, title: 'Зарплата', type: 'INCOME', isSystem: true },
    });

    const catFreelance = await prisma.category.create({
        data: { id: 2, title: 'Фриланс / Подработка', type: 'INCOME', isSystem: true },
    });

    const catFood = await prisma.category.create({
        data: { id: 3, title: 'Продукты и кафе', type: 'EXPENSE', isSystem: true },
    });

    const catTransport = await prisma.category.create({
        data: { id: 4, title: 'Транспорт и такси', type: 'EXPENSE', isSystem: true },
    });

    await prisma.category.create({
        data: {
            id: 5,
            userId: user1.id,
            title: 'Подписки и сервисы',
            type: 'EXPENSE',
            isSystem: false,
        },
    });

    const acc1Card = await prisma.account.create({
        data: { id: 1, userId: user1.id, name: 'Основная карта Kaspi', currency: 'KZT', balance: 385000 },
    });

    const acc1Cash = await prisma.account.create({
        data: { id: 2, userId: user1.id, name: 'Наличные', currency: 'KZT', balance: 25000 },
    });

    const acc2Card = await prisma.account.create({
        data: { id: 3, userId: user2.id, name: 'Зарплатная карта', currency: 'KZT', balance: 180000 },
    });

    await prisma.accountActivity.createMany({
        data: [
            { userId: user1.id, accountId: acc1Card.id, accountName: acc1Card.name, currency: acc1Card.currency, action: 'ACCOUNT_CREATED', description: 'Счёт создан', balanceAfter: acc1Card.balance },
            { userId: user1.id, accountId: acc1Cash.id, accountName: acc1Cash.name, currency: acc1Cash.currency, action: 'ACCOUNT_CREATED', description: 'Счёт создан', balanceAfter: acc1Cash.balance },
            { userId: user2.id, accountId: acc2Card.id, accountName: acc2Card.name, currency: acc2Card.currency, action: 'ACCOUNT_CREATED', description: 'Счёт создан', balanceAfter: acc2Card.balance },
        ],
    });

    await prisma.transaction.createMany({
        data: [
            {
                userId: user1.id,
                accountId: acc1Card.id,
                categoryId: catSalary.id,
                type: 'INCOME',
                amount: 400000,
                description: 'Аванс и основная зарплата за месяц',
            },
            {
                userId: user1.id,
                accountId: acc1Card.id,
                categoryId: catFood.id,
                type: 'EXPENSE',
                amount: 15000,
                description: 'Покупка продуктов на неделю',
            },
            {
                userId: user1.id,
                accountId: acc1Cash.id,
                categoryId: catTransport.id,
                type: 'EXPENSE',
                amount: 3000,
                description: 'Поездка на такси',
            },
            {
                userId: user2.id,
                accountId: acc2Card.id,
                categoryId: catFreelance.id,
                type: 'INCOME',
                amount: 80000,
                description: 'Разработка лендинга',
            },
        ],
    });

    await prisma.$queryRaw`
        SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM "users"), 1), EXISTS (SELECT 1 FROM "users"))
        UNION ALL
        SELECT setval(pg_get_serial_sequence('accounts', 'id'), COALESCE((SELECT MAX(id) FROM "accounts"), 1), EXISTS (SELECT 1 FROM "accounts"))
        UNION ALL
        SELECT setval(pg_get_serial_sequence('categories', 'id'), COALESCE((SELECT MAX(id) FROM "categories"), 1), EXISTS (SELECT 1 FROM "categories"))
        UNION ALL
        SELECT setval(pg_get_serial_sequence('transactions', 'id'), COALESCE((SELECT MAX(id) FROM "transactions"), 1), EXISTS (SELECT 1 FROM "transactions"));
    `;

    console.log('\nSeed завершён. Фиксированные test-ID:');
    console.log('Пользователи:');
    console.log(`  1 admin@finance.com / ${adminPassword}`);
    console.log('  2 brittany@gmail.com / RegularUser123!');
    console.log('  3 michael@gmail.com / !321resU!');
    console.log('Счета:');
    console.log('  1 Основная карта Kaspi (Бриттани, userId 2)');
    console.log('  2 Наличные (Бриттани, userId 2)');
    console.log('  3 Зарплатная карта (Майкл, userId 3)');
    console.log('Категории:');
    console.log('  1 Зарплата');
    console.log('  2 Фриланс / Подработка');
    console.log('  3 Продукты и кафе');
    console.log('  4 Транспорт и такси');
    console.log('  5 Подписки и сервисы (Бриттани, userId 2)');
}

main()
    .catch((err) => {
        console.error(err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
