import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.middleware';
import * as guestService from '../services/guest.service';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (_req: Request, res: Response) => {
  const result = await guestService.createGuest();
  res.status(201).json(result);
});

export const reset = asyncHandler(async (req: Request, res: Response) => {
  await guestService.resetGuest(String(currentUser(req)._id));
  res.status(200).json({ reset: true });
});
