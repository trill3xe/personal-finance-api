import { Router } from 'express';
import { getAdminClientDetails, listAdminClients } from '../controllers/adminClientController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));
router.get('/clients', listAdminClients);
router.get('/clients/:id', getAdminClientDetails);

export default router;
