import prisma from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_TYPES = ['INCOME', 'EXPENSE'];

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный ID категории');
  }
  return id;
}

export async function getCategories(currentUser = null, typeFilter = null) {
  const where = {};

  if (typeFilter && ALLOWED_TYPES.includes(String(typeFilter).toUpperCase())) {
    where.type = String(typeFilter).toUpperCase();
  }

  if (!currentUser) {
    where.isSystem = true;
  } else if (currentUser.role !== 'ADMIN') {
    where.OR = [{ isSystem: true }, { userId: currentUser.id }];
  }

  return prisma.category.findMany({
    where,
    orderBy: [{ isSystem: 'desc' }, { id: 'asc' }],
  });
}

export async function getCategoryById(rawId, currentUser = null) {
  const id = parsePositiveId(rawId);
  const category = await prisma.category.findUnique({ where: { id } });

  if (!category) {
    throw ApiError.notFound('Категория не найдена');
  }

  if (!category.isSystem) {
    if (!currentUser) {
      throw ApiError.unauthorized('Требуется авторизация для просмотра личной категории');
    }
    if (currentUser.role !== 'ADMIN' && category.userId !== currentUser.id) {
      throw ApiError.forbidden('Нет доступа к чужой категории');
    }
  }

  return category;
}

export async function createCategory(payload, currentUser) {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const type = typeof payload.type === 'string' ? payload.type.trim().toUpperCase() : '';

  const errors = {};
  if (title.length < 2) errors.title = 'Название категории должно содержать минимум 2 символа';
  if (!ALLOWED_TYPES.includes(type)) {
    errors.type = 'Тип категории должен быть INCOME или EXPENSE';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации категории', errors);
  }

  const isSystem = currentUser.role === 'ADMIN' ? Boolean(payload.isSystem ?? true) : false;

  return prisma.category.create({
    data: {
      title,
      type,
      isSystem,
      userId: isSystem ? null : currentUser.id,
    },
  });
}

export async function updateCategory(rawId, payload, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.category.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Категория не найдена');
  }

  if (existing.isSystem && currentUser.role !== 'ADMIN') {
    throw ApiError.forbidden('Системную категорию может изменять только администратор');
  }
  if (!existing.isSystem && currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете изменять чужую категорию');
  }

  const data = {};
  if (payload.title !== undefined) {
    if (typeof payload.title !== 'string' || payload.title.trim().length < 2) {
      throw ApiError.badRequest('Название должно содержать минимум 2 символа');
    }
    data.title = payload.title.trim();
  }

  return prisma.category.update({ where: { id }, data });
}

export async function deleteCategory(rawId, currentUser) {
  const id = parsePositiveId(rawId);
  const existing = await prisma.category.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Категория не найдена');
  }

  if (existing.isSystem && currentUser.role !== 'ADMIN') {
    throw ApiError.forbidden('Системную категорию может удалять только администратор');
  }
  if (!existing.isSystem && currentUser.role !== 'ADMIN' && existing.userId !== currentUser.id) {
    throw ApiError.forbidden('Вы не можете удалить чужую категорию');
  }

  const txCount = await prisma.transaction.count({ where: { categoryId: id } });
  if (txCount > 0) {
    throw ApiError.conflict('Нельзя удалить категорию, в которой есть финансовые операции');
  }

  await prisma.category.delete({ where: { id } });
}