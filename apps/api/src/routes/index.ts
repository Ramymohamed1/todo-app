import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import authRoutes from './auth.routes';
import projectRoutes from './project.routes';
import statsRoutes from './stats.routes';
import todoRoutes from './todo.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/projects', requireAuth, projectRoutes);
router.use('/todos', requireAuth, todoRoutes);
router.use('/stats', requireAuth, statsRoutes);

export default router;
