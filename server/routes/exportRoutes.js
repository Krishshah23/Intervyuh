import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { exportAll } from '../controllers/exportController.js';

const router = Router();
router.use(protect);

router.get('/', exportAll);

export default router;
