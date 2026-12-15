import { Router } from 'express';
import * as projectController from '../controllers/project.controller';
import { validate } from '../middleware/validate.middleware';
import { createProjectSchema, updateProjectSchema } from '../validators/project.validators';

const router = Router();

router.get('/', projectController.list);
router.post('/', validate({ body: createProjectSchema }), projectController.create);
router.patch('/:id', validate({ body: updateProjectSchema }), projectController.update);
router.delete('/:id', projectController.remove);

export default router;
