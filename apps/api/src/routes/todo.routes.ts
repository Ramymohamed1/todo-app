import { Router } from 'express';
import * as todoController from '../controllers/todo.controller';
import { validate } from '../middleware/validate.middleware';
import {
  createTodoSchema,
  listTodoQuerySchema,
  updateTodoSchema,
} from '../validators/todo.validators';

const router = Router();

router.get('/', validate({ query: listTodoQuerySchema }), todoController.list);
router.post('/', validate({ body: createTodoSchema }), todoController.create);
router.get('/:id', todoController.getOne);
router.patch('/:id', validate({ body: updateTodoSchema }), todoController.update);
router.post('/:id/toggle', todoController.toggle);
router.delete('/:id', todoController.remove);

export default router;
