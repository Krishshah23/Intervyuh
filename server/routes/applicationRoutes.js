import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { objectIdParam, schemas, validateBody } from '../utils/validators.js';
import {
  listApplications,
  getApplication,
  updateApplication,
  generatePrepQuestions,
} from '../controllers/applicationController.js';

const router = Router();
router.use(protect);
router.param('id', objectIdParam('Application not found.'));

router.get('/', listApplications);
router.get('/:id', getApplication);
router.patch('/:id', validateBody(schemas.applicationUpdate), updateApplication);
router.post('/:id/prep-questions', aiLimiter, generatePrepQuestions);

export default router;
