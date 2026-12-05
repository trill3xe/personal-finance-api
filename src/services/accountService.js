import prisma from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный ID счёта');
  }
  return id;
}

export async function getAllAccounts(currentUser) {
  return prisma.account.findMany({
    where: { userId: currentUser.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { id: 'asc' },
  });
}

export async function getAccountById(rawId, currentUser) {
  const id = parsePositiveId(rawId);
  const account = await prisma.account.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      transactions: {
        orderBy: { transactionDate: 'desc' },
        take: 10,
        include: {
          category: { select: { id: true, title: true, type: true } },
        },
      },
    },
  });

  if (!account) {
    throw ApiError.notFound('Счёт не найден');
  }

  if (account.userId !== currentUser.id) {
    throw ApiError.forbidden('Нет доступа к чужому счёту');
  }

  return account;
}

export async function createAccount(payload, currentUser) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const currency =
    typeof payload.currency === 'string' && payload.currency.trim()
      ? payload.currency.trim().toUpperCase()
      : 'KZT';
  const balance = payload.balance !== undefined ? Number(payload.balance) : 0;

  const errors = {};
  if (!name) errors.name = 'Укажите название счёта';
  if (currency.length < 3 || currency.length > 5) {
    errors.currency = 'Укажите корректный код валюты (например, KZT, USD, RUB)';
  }
  if (!Number.isInteger(balance)) {
    errors.balance = 'Начальный баланс должен быть целым числом';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации данных счёта', errors);
  }

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.create({
      data: {
        userId: currentUser.id,
        name,
        currency,
        balance,
      },
    });
    await tx.accountActivity.create({
      data: {
        userId: currentUser.id,
        accountId: account.id,
        accountName: account.name,
        currency: account.currency,
        action: 'ACCOUNT_CREATED',
        description: 'Счёт создан',
        balanceAfter: account.balance,
      },
    });
    return account;
  });
}

export async function updateAccount(rawId, payload, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.account.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Счёт не найден');
  }
  if (existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете изменять чужой счёт');
  }

  const data = {};
  const errors = {};

  if (payload.name !== undefined) {
    if (typeof payload.name !== 'string' || !payload.name.trim()) {
      errors.name = 'Укажите название счёта';
    } else {
      data.name = payload.name.trim();
    }
  }

  if (payload.currency !== undefined) {
    const cur = typeof payload.currency === 'string' ? payload.currency.trim().toUpperCase() : '';
    if (cur.length < 3 || cur.length > 5) {
      errors.currency = 'Некорректный код валюты';
    } else {
      data.currency = cur;
    }
  }

  if (payload.balance !== undefined) {
    const balance = Number(payload.balance);
    if (!Number.isInteger(balance)) {
      errors.balance = 'Баланс должен быть целым числом';
    } else {
      data.balance = balance;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации обновления счёта', errors);
  }

  if (Object.keys(data).length === 0) return existing;

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.update({ where: { id }, data });
    const changedFields = Object.keys(data).map((field) => ({
      name: { name: 'название счёта', currency: 'валюта', balance: 'баланс' }[field],
      value: field === 'balance' ? `${existing.balance} → ${account.balance}` : `${existing[field]} → ${account[field]}`,
    }));
    await tx.accountActivity.create({
      data: {
        userId: existing.userId,
        accountId: account.id,
        accountName: account.name,
        currency: account.currency,
        action: 'ACCOUNT_UPDATED',
        description: `Изменено: ${changedFields.map(({ name, value }) => `${name} (${value})`).join(', ')}`,
        balanceDelta: data.balance !== undefined && account.currency === existing.currency
          ? account.balance - existing.balance
          : null,
        balanceAfter: account.balance,
      },
    });
    return account;
  });
}

export async function deleteAccount(rawId, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.account.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Счёт не найден');
  }
  if (existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете удалить чужой счёт');
  }

  await prisma.$transaction(async (tx) => {
    await tx.accountActivity.create({
      data: {
        userId: existing.userId,
        accountName: existing.name,
        currency: existing.currency,
        action: 'ACCOUNT_DELETED',
        description: `Счёт удалён с балансом ${existing.balance}`,
        balanceAfter: existing.balance,
      },
    });
    await tx.account.delete({ where: { id } });
  });
}

export async function getAccountHistory(currentUser, query = {}) {
  const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 200);
  return prisma.accountActivity.findMany({
    where: { userId: currentUser.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
  });
}