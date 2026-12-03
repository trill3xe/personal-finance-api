import { Router } from 'express';
import {
  listTransactions,
  getSummary,
  getOneTransaction,
  createOneTransaction,
  updateOneTransaction,
  deleteOneTransaction,
} from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', listTransactions);
router.get('/summary', getSummary);
router.get('/:id', getOneTransaction);
router.post('/', createOneTransaction);
router.patch('/:id', updateOneTransaction);
router.delete('/:id', deleteOneTransaction);

export default router;