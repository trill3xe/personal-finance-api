import { Router } from 'express';
import {
  listAccounts,
  getOneAccount,
  createOneAccount,
  updateOneAccount,
  deleteOneAccount,
} from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', listAccounts);
router.get('/:id', getOneAccount);
router.post('/', createOneAccount);
router.patch('/:id', updateOneAccount);
router.delete('/:id', deleteOneAccount);

export default router;