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
  const where = { userId: currentUser.id };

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
  const where = { userId: currentUser.id };

  const [transactionsByAccount, accounts] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where,
      _sum: { amount: true },
      _count: true,
    }),
    prisma.account.findMany({
      where,
      select: { id: true, name: true, currency: true, balance: true },
    }),
  ]);

  const currencies = new Map(accounts.map((account) => [account.id, account.currency]));
  const byCurrency = {};
  for (const currency of currencies.values()) {
    byCurrency[currency] = {
      totalIncome: 0,
      incomeCount: 0,
      totalExpense: 0,
      expenseCount: 0,
      netFlow: 0,
    };
  }
  for (const group of transactionsByAccount) {
    const currency = currencies.get(group.accountId);
    if (!currency) continue;
    const summary = byCurrency[currency];
    if (group.type === 'INCOME') {
      summary.totalIncome += group._sum.amount || 0;
      summary.incomeCount += group._count;
    } else {
      summary.totalExpense += group._sum.amount || 0;
      summary.expenseCount += group._count;
    }
    summary.netFlow = summary.totalIncome - summary.totalExpense;
  }

  return {
    byCurrency,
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

  if (tx.userId !== currentUser.id) {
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

  const balanceDelta = type === 'INCOME' ? amount : -amount;
  const descriptionText = description || category.title;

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
    prisma.accountActivity.create({
      data: {
        userId: currentUser.id,
        accountId: account.id,
        accountName: account.name,
        currency: account.currency,
        action: 'TRANSACTION_CREATED',
        description: `${type === 'INCOME' ? 'Доход' : 'Расход'} записан: ${descriptionText}`,
        balanceDelta,
        balanceAfter: account.balance + balanceDelta,
      },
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

  if (existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете изменять чужую операцию');
  }

  const nextAmount = payload.amount !== undefined ? Number(payload.amount) : existing.amount;
  if (!Number.isInteger(nextAmount) || nextAmount <= 0) {
    throw ApiError.badRequest('Сумма операции должна быть положительным целым числом');
  }

  const nextCategoryId = payload.categoryId !== undefined ? Number(payload.categoryId) : existing.categoryId;
  if (!Number.isInteger(nextCategoryId) || nextCategoryId <= 0) {
    throw ApiError.badRequest('Укажите корректную категорию');
  }
  const nextCategory = nextCategoryId === existing.categoryId
    ? null
    : await prisma.category.findUnique({ where: { id: nextCategoryId } });
  if (nextCategoryId !== existing.categoryId && !nextCategory) {
    throw ApiError.notFound('Категория не найдена');
  }
  if (nextCategory && !nextCategory.isSystem && nextCategory.userId !== existing.userId) {
    throw ApiError.forbidden('Нельзя использовать личную категорию другого пользователя');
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
  const nextType = nextCategory?.type || existing.type;
  const newEffect = nextType === 'INCOME' ? nextAmount : -nextAmount;
  const netDelta = newEffect - oldEffect;

  const [updatedTx] = await prisma.$transaction([
    prisma.transaction.update({
      where: { id },
      data: {
        amount: nextAmount,
        description: nextDescription,
        transactionDate: nextDate,
        ...(nextCategory ? { categoryId: nextCategory.id, type: nextType } : {}),
      },
      include: TRANSACTION_INCLUDE,
    }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: netDelta } },
    }),
    ...(netDelta === 0 ? [] : [prisma.accountActivity.create({
      data: {
        userId: existing.userId,
        accountId: existing.accountId,
        accountName: existing.account.name,
        currency: existing.account.currency,
        action: 'TRANSACTION_UPDATED',
        description: `Баланс изменён после редактирования операции: ${nextDescription || nextCategory?.title || 'операция'}`,
        balanceDelta: netDelta,
        balanceAfter: existing.account.balance + netDelta,
      },
    })]),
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

  if (existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете удалить чужую операцию');
  }

  const revertDelta = existing.type === 'INCOME' ? -existing.amount : existing.amount;

  await prisma.$transaction([
    prisma.transaction.delete({ where: { id } }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: revertDelta } },
    }),
    prisma.accountActivity.create({
      data: {
        userId: existing.userId,
        accountId: existing.accountId,
        accountName: existing.account.name,
        currency: existing.account.currency,
        action: 'TRANSACTION_DELETED',
        description: `Баланс изменён после удаления операции: ${existing.description || 'операция'}`,
        balanceDelta: revertDelta,
        balanceAfter: existing.account.balance + revertDelta,
      },
    }),
  ]);
}