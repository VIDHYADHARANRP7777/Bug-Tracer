import { Router } from 'express';
import { getCommentsByBug, addComment } from '../controllers/commentController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.route('/:bugId').get(getCommentsByBug).post(addComment);

export default router;
