import prisma from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

function parseClientId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный ID клиента');
  }
  return id;
}

export async function listClients(query = {}) {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const pageSize = Math.min(Math.max(Number.parseInt(query.pageSize, 10) || 20, 1), 50);
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 120) : '';
  const where = { role: 'USER' };

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        _count: { select: { accounts: true, categories: true, transactions: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total, page, pageSize, pageCount: Math.ceil(total / pageSize) };
}

export async function getClientDetails(rawId) {
  const id = parseClientId(rawId);
  const user = await prisma.user.findFirst({
    where: { id, role: 'USER' },
    select: { id: true, name: true, email: true, createdAt: true },
  });

  if (!user) {
    throw ApiError.notFound('Клиент не найден');
  }

  const [accounts, categories, transactions, transactionCount, accountActivities] = await Promise.all([
    prisma.account.findMany({
      where: { userId: id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, currency: true, balance: true, createdAt: true },
    }),
    prisma.category.findMany({
      where: { OR: [{ isSystem: true }, { userId: id }] },
      orderBy: [{ isSystem: 'desc' }, { title: 'asc' }],
      select: { id: true, title: true, type: true, isSystem: true },
    }),
    prisma.transaction.findMany({
      where: { userId: id },
      orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
      take: 10,
      select: {
        id: true,
        amount: true,
        type: true,
        description: true,
        transactionDate: true,
        account: { select: { id: true, name: true, currency: true } },
        category: { select: { id: true, title: true, type: true } },
      },
    }),
    prisma.transaction.count({ where: { userId: id } }),
    prisma.accountActivity.findMany({
      where: { userId: id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10,
      select: {
        id: true,
        accountName: true,
        currency: true,
        action: true,
        description: true,
        balanceDelta: true,
        balanceAfter: true,
        createdAt: true,
      },
    }),
  ]);

  return { user, accounts, categories, transactions, transactionCount, accountActivities };
}
