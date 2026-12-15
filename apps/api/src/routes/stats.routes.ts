import { Router } from 'express';
import * as statsController from '../controllers/stats.controller';

const router = Router();

router.get('/', statsController.summary);

export default router;
