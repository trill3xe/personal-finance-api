import {
  getAllTransactions,
  getTransactionsSummary,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '../services/transactionService.js';

export async function listTransactions(req, res, next) {
  try {
    const data = await getAllTransactions(req.user, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getSummary(req, res, next) {
  try {
    const data = await getTransactionsSummary(req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getOneTransaction(req, res, next) {
  try {
    const data = await getTransactionById(req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createOneTransaction(req, res, next) {
  try {
    const data = await createTransaction(req.body || {}, req.user);
    res.status(201).json({ success: true, message: 'Операция добавлена', data });
  } catch (err) {
    next(err);
  }
}

export async function updateOneTransaction(req, res, next) {
  try {
    const data = await updateTransaction(req.params.id, req.body || {}, req.user);
    res.status(200).json({ success: true, message: 'Операция обновлена', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteOneTransaction(req, res, next) {
  try {
    await deleteTransaction(req.params.id, req.user);
    res.status(200).json({ success: true, message: 'Операция удалена' });
  } catch (err) {
    next(err);
  }
}