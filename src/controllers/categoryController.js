import {
  getCategories,
  searchAdminCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../services/categoryService.js';

export async function listPublicCategories(req, res, next) {
  try {
    const data = await getCategories(null, req.query.type);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listMyCategories(req, res, next) {
  try {
    const data = await getCategories(req.user, req.query.type);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminCategories(req, res, next) {
  try {
    const data = await searchAdminCategories(req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getOneCategory(req, res, next) {
  try {
    const data = await getCategoryById(req.params.id, req.user || null);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createOneCategory(req, res, next) {
  try {
    const data = await createCategory(req.body || {}, req.user);
    res.status(201).json({ success: true, message: 'Категория создана', data });
  } catch (err) {
    next(err);
  }
}

export async function updateOneCategory(req, res, next) {
  try {
    const data = await updateCategory(req.params.id, req.body || {}, req.user);
    res.status(200).json({ success: true, message: 'Категория обновлена', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteOneCategory(req, res, next) {
  try {
    await deleteCategory(req.params.id, req.user);
    res.status(200).json({ success: true, message: 'Категория удалена' });
  } catch (err) {
    next(err);
  }
}