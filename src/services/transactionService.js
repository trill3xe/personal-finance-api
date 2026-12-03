import prisma from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_TYPES = ['INCOME', 'EXPENSE'];

const TRANSACTION_INCLUDE = {
  user: {
    select: { id: true, name: true, email: true, role: true },
  },
  account: {
    select: { id: true, name: true, currency: true, balance: true },
  },
  category: {
    select: { id: true, title: true, type: true, isSystem: true },
  },
};

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный ID операции');
  }
  return id;
}

export async function getAllTransactions(currentUser, query = {}) {
  const where = {};

  if (currentUser.role !== 'ADMIN') {
    where.userId = currentUser.id;
  } else if (query.userId !== undefined) {
    const uid = Number(query.userId);
    if (Number.isInteger(uid) && uid > 0) {
      where.userId = uid;
    }
  }

  if (query.type && ALLOWED_TYPES.includes(String(query.type).toUpperCase())) {
    where.type = String(query.type).toUpperCase();
  }

  if (query.accountId !== undefined) {
    const aid = Number(query.accountId);
    if (Number.isInteger(aid) && aid > 0) {
      where.accountId = aid;
    }
  }

  if (query.categoryId !== undefined) {
    const cid = Number(query.categoryId);
    if (Number.isInteger(cid) && cid > 0) {
      where.categoryId = cid;
    }
  }

  return prisma.transaction.findMany({
    where,
    include: TRANSACTION_INCLUDE,
    orderBy: { transactionDate: 'desc' },
  });
}

export async function getTransactionsSummary(currentUser) {
  const where = currentUser.role === 'ADMIN' ? {} : { userId: currentUser.id };

  const [incomeAgg, expenseAgg, accounts] = await Promise.all([
    prisma.transaction.aggregate({
      where: { ...where, type: 'INCOME' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.transaction.aggregate({
      where: { ...where, type: 'EXPENSE' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.account.findMany({
      where,
      select: { id: true, name: true, currency: true, balance: true },
    }),
  ]);

  const totalIncome = incomeAgg._sum.amount || 0;
  const totalExpense = expenseAgg._sum.amount || 0;

  return {
    totalIncome,
    incomeCount: incomeAgg._count,
    totalExpense,
    expenseCount: expenseAgg._count,
    netFlow: totalIncome - totalExpense,
    accounts,
  };
}

export async function getTransactionById(rawId, currentUser) {
  const id = parsePositiveId(rawId);

  const tx = await prisma.transaction.findUnique({
    where: { id },
    include: TRANSACTION_INCLUDE,
  });

  if (!tx) {
    throw ApiError.notFound('Финансовая операция не найдена');
  }

  if (currentUser.role !== 'ADMIN' && tx.userId !== currentUser.id) {
    throw ApiError.forbidden('Нет доступа к чужой финансовой операции');
  }

  return tx;
}

export async function createTransaction(payload, currentUser) {
  const accountId = Number(payload.accountId);
  const categoryId = Number(payload.categoryId);
  const amount = Number(payload.amount);
  const description =
    typeof payload.description === 'string' && payload.description.trim()
      ? payload.description.trim()
      : null;
  const transactionDate = payload.transactionDate ? new Date(payload.transactionDate) : new Date();

  const errors = {};
  if (!Number.isInteger(accountId) || accountId <= 0) {
    errors.accountId = 'Укажите корректный accountId';
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    errors.categoryId = 'Укажите корректный categoryId';
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    errors.amount = 'Сумма операции должна быть положительным целым числом';
  }
  if (Number.isNaN(transactionDate.getTime())) {
    errors.transactionDate = 'Некорректная дата операции';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации финансовой операции', errors);
  }

  const [account, category] = await Promise.all([
    prisma.account.findUnique({ where: { id: accountId } }),
    prisma.category.findUnique({ where: { id: categoryId } }),
  ]);

  if (!account) {
    throw ApiError.notFound('Счёт не найден');
  }
  if (account.userId !== currentUser.id) {
    throw ApiError.forbidden('Нельзя провести операцию по чужому счёту');
  }

  if (!category) {
    throw ApiError.notFound('Категория не найдена');
  }
  if (!category.isSystem && category.userId !== currentUser.id) {
    throw ApiError.forbidden('Нельзя использовать чужую личную категорию');
  }

  const type = category.type;

  if (type === 'EXPENSE' && account.balance < amount) {
    throw ApiError.conflict('Недостаточно средств на счёте для списания');
  }

  const balanceDelta = type === 'INCOME' ? amount : -amount;

  const [createdTx] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        userId: currentUser.id,
        accountId,
        categoryId,
        type,
        amount,
        description,
        transactionDate,
      },
      include: TRANSACTION_INCLUDE,
    }),
    prisma.account.update({
      where: { id: accountId },
      data: { balance: { increment: balanceDelta } },
    }),
  ]);

  return createdTx;
}

export async function updateTransaction(rawId, payload, currentUser) {
  const id = parsePositiveId(rawId);

  const existing = await prisma.transaction.findUnique({
    where: { id },
    include: { account: true },
  });

  if (!existing) {
    throw ApiError.notFound('Финансовая операция не найдена');
  }

  if (currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете изменять чужую операцию');
  }

  const nextAmount = payload.amount !== undefined ? Number(payload.amount) : existing.amount;
  if (!Number.isInteger(nextAmount) || nextAmount <= 0) {
    throw ApiError.badRequest('Сумма операции должна быть положительным целым числом');
  }

  const nextDescription =
    payload.description !== undefined
      ? typeof payload.description === 'string' && payload.description.trim()
        ? payload.description.trim()
        : null
      : existing.description;

  let nextDate = existing.transactionDate;
  if (payload.transactionDate !== undefined) {
    const parsedDate = new Date(payload.transactionDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw ApiError.badRequest('Некорректный формат даты');
    }
    nextDate = parsedDate;
  }

  const oldEffect = existing.type === 'INCOME' ? existing.amount : -existing.amount;
  const newEffect = existing.type === 'INCOME' ? nextAmount : -nextAmount;
  const netDelta = newEffect - oldEffect;

  if (existing.account.balance + netDelta < 0) {
    throw ApiError.conflict('Недостаточно средств на счёте после пересчёта суммы');
  }

  const [updatedTx] = await prisma.$transaction([
    prisma.transaction.update({
      where: { id },
      data: {
        amount: nextAmount,
        description: nextDescription,
        transactionDate: nextDate,
      },
      include: TRANSACTION_INCLUDE,
    }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: netDelta } },
    }),
  ]);

  return updatedTx;
}

export async function deleteTransaction(rawId, currentUser) {
  const id = parsePositiveId(rawId);

  const existing = await prisma.transaction.findUnique({
    where: { id },
    include: { account: true },
  });

  if (!existing) {
    throw ApiError.notFound('Финансовая операция не найдена');
  }

  if (currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете удалить чужую операцию');
  }

  // Возвращаем баланс счёта в исходное состояние
  const revertDelta = existing.type === 'INCOME' ? -existing.amount : existing.amount;

  if (existing.account.balance + revertDelta < 0) {
    throw ApiError.conflict('Нельзя удалить доходную операцию: средства уже израсходованы');
  }

  await prisma.$transaction([
    prisma.transaction.delete({ where: { id } }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: revertDelta } },
    }),
  ]);
}