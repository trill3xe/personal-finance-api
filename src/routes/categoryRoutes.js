import { Router } from 'express';
import {
  listPublicCategories,
  listMyCategories,
  getOneCategory,
  createOneCategory,
  updateOneCategory,
  deleteOneCategory,
} from '../controllers/categoryController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', listPublicCategories);
router.get('/my', requireAuth, listMyCategories);
router.get('/:id', getOneCategory);

router.post('/', requireAuth, createOneCategory);
router.patch('/:id', requireAuth, updateOneCategory);
router.delete('/:id', requireAuth, deleteOneCategory);

export default router;