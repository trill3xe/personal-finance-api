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
  const where = currentUser.role === 'ADMIN' ? {} : { userId: currentUser.id };
  return prisma.account.findMany({
    where,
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

  if (currentUser.role !== 'ADMIN' && account.userId !== currentUser.id) {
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
  if (name.length < 2) errors.name = 'Название счёта должно содержать минимум 2 символа';
  if (currency.length < 3 || currency.length > 5) {
    errors.currency = 'Укажите корректный код валюты (например, KZT, USD, RUB)';
  }
  if (!Number.isInteger(balance) || balance < 0) {
    errors.balance = 'Начальный баланс должен быть целым неотрицательным числом';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации данных счёта', errors);
  }

  return prisma.account.create({
    data: {
      userId: currentUser.id,
      name,
      currency,
      balance,
    },
  });
}

export async function updateAccount(rawId, payload, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.account.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Счёт не найден');
  }
  if (currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете изменять чужой счёт');
  }

  const data = {};
  const errors = {};

  if (payload.name !== undefined) {
    if (typeof payload.name !== 'string' || payload.name.trim().length < 2) {
      errors.name = 'Название счёта должно содержать минимум 2 символа';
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
    if (!Number.isInteger(balance) || balance < 0) {
      errors.balance = 'Баланс должен быть целым неотрицательным числом';
    } else {
      data.balance = balance;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации обновления счёта', errors);
  }

  return prisma.account.update({ where: { id }, data });
}

export async function deleteAccount(rawId, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.account.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Счёт не найден');
  }
  if (currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете удалить чужой счёт');
  }

  await prisma.account.delete({ where: { id } });
}