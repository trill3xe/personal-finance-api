import { registerUser, loginUser, updateUserProfile } from '../services/authService.js';

export async function register(req, res, next) {
  try {
    const data = await registerUser(req.body || {});
    res.status(201).json({
      success: true,
      message: 'Регистрация прошла успешно',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = await loginUser(req.body || {});
    res.status(200).json({
      success: true,
      message: 'Вход выполнен успешно',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export function getProfile(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const data = await updateUserProfile(req.user, req.body || {});
    res.status(200).json({
      success: true,
      message: 'Профиль обновлён',
      data,
    });
  } catch (err) {
    next(err);
  }
}