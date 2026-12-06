import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
}

export async function registerUser({ email, password, name }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const trimmedName = typeof name === 'string' ? name.trim() : '';

  const errors = {};
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Укажите корректный email';
  }
  if (typeof password !== 'string' || password.length < 8) {
    errors.password = 'Пароль должен содержать минимум 8 символов';
  }
  if (!trimmedName) {
    errors.name = 'Укажите имя';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Ошибка валидации данных регистрации', errors);
  }

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existing) {
    throw ApiError.conflict('Пользователь с таким email уже зарегистрирован');
  }

  const passwordHash = await argon2.hash(password);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name: trimmedName,
      passwordHash,
      role: 'USER',
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  const token = signToken(user);
  return { user, token };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!normalizedEmail || typeof password !== 'string' || !password) {
    throw ApiError.badRequest('Необходимо указать email и пароль');
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw ApiError.unauthorized('Неверный email или пароль');
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    throw ApiError.unauthorized('Неверный email или пароль');
  }

  const safeUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };

  const token = signToken(safeUser);
  return { user: safeUser, token };
}

export async function updateUserProfile(currentUser, payload = {}) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const newPassword = payload.newPassword;
  const errors = {};

  if (!name) errors.name = 'Укажите имя';
  if (!email || !EMAIL_REGEX.test(email)) errors.email = 'Укажите корректный email';
  if (newPassword !== undefined && newPassword !== '' && (typeof newPassword !== 'string' || newPassword.length < 8)) {
    errors.newPassword = 'Пароль должен содержать минимум 8 символов';
  }

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Проверьте данные профиля', errors);
  }

  const user = await prisma.user.findUnique({
    where: { id: currentUser.id },
  });
  if (!user) {
    throw ApiError.notFound('Пользователь не найден');
  }

  const changingPassword = typeof newPassword === 'string' && newPassword.length > 0;
  let passwordHash;
  if (changingPassword) {
    if (typeof payload.currentPassword !== 'string' || !payload.currentPassword) {
      throw ApiError.badRequest('Введите текущий пароль', { currentPassword: 'Обязательное поле' });
    }
    if (!await argon2.verify(user.passwordHash, payload.currentPassword)) {
      throw ApiError.badRequest('Текущий пароль указан неверно', { currentPassword: 'Проверьте пароль' });
    }
    passwordHash = await argon2.hash(newPassword);
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing && existing.id !== user.id) {
    throw ApiError.conflict('Пользователь с таким email уже зарегистрирован', {
      email: 'Этот email уже используется',
    });
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      name,
      email,
      ...(passwordHash ? { passwordHash } : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  return { user: updatedUser, token: signToken(updatedUser) };
}