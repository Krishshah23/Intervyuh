import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { objectIdParam, schemas, validateBody, validateQuery } from '../utils/validators.js';
import {
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reviewQuestion,
  generateModelAnswer,
} from '../controllers/questionController.js';

const router = Router();
router.use(protect);
router.param('id', objectIdParam('Question not found.'));

router.get('/', validateQuery(schemas.questionQuery), listQuestions);
router.post('/', validateBody(schemas.questionCreate), createQuestion);
router.patch('/:id', validateBody(schemas.questionUpdate), updateQuestion);
router.delete('/:id', deleteQuestion);
router.post('/:id/review', validateBody(schemas.review), reviewQuestion);
router.post('/:id/model-answer', aiLimiter, generateModelAnswer);

export default router;
