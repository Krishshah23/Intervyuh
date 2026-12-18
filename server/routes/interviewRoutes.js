import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { objectIdParam, schemas, validateBody, validateQuery } from '../utils/validators.js';
import {
  listInterviews,
  getInterview,
  createInterview,
  updateInterview,
  deleteInterview,
  updateChecklist,
  reanalyzeInterview,
} from '../controllers/interviewController.js';

const router = Router();
router.use(protect);
router.param('id', objectIdParam('Interview not found.'));

router.get('/', validateQuery(schemas.interviewQuery), listInterviews);
// Body is validated inside create/update, since updates are validated merged with the stored record.
router.post('/', createInterview);
router.get('/:id', getInterview);
router.put('/:id', updateInterview);
router.delete('/:id', deleteInterview);
router.put('/:id/checklist', validateBody(schemas.checklistUpdate), updateChecklist);
router.post('/:id/analyze', aiLimiter, reanalyzeInterview);

export default router;
