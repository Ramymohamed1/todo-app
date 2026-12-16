import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import * as guestController from '../controllers/guest.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { loginSchema, refreshSchema, registerSchema } from '../validators/auth.validators';

const router = Router();

// The deployed demo has no sign-in wall: a visitor gets a guest account here.
router.post('/guest', guestController.create);
router.post('/guest/reset', requireAuth, guestController.reset);

router.post('/register', validate({ body: registerSchema }), authController.register);
router.post('/login', validate({ body: loginSchema }), authController.login);
router.post('/refresh', validate({ body: refreshSchema }), authController.refresh);
router.post('/logout', validate({ body: refreshSchema }), authController.logout);
router.get('/me', requireAuth, authController.me);

export default router;
