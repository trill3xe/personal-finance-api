import {
  getAllAccounts,
  getAccountHistory,
  getAccountById,
  createAccount,
  updateAccount,
  deleteAccount,
} from '../services/accountService.js';

export async function listAccounts(req, res, next) {
  try {
    const data = await getAllAccounts(req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAccountHistory(req, res, next) {
  try {
    const data = await getAccountHistory(req.user, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getOneAccount(req, res, next) {
  try {
    const data = await getAccountById(req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createOneAccount(req, res, next) {
  try {
    const data = await createAccount(req.body || {}, req.user);
    res.status(201).json({ success: true, message: 'Счёт создан', data });
  } catch (err) {
    next(err);
  }
}

export async function updateOneAccount(req, res, next) {
  try {
    const data = await updateAccount(req.params.id, req.body || {}, req.user);
    res.status(200).json({ success: true, message: 'Счёт обновлён', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteOneAccount(req, res, next) {
  try {
    await deleteAccount(req.params.id, req.user);
    res.status(200).json({ success: true, message: 'Счёт удалён' });
  } catch (err) {
    next(err);
  }
}