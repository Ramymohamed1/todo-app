import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.middleware';
import { getStats } from '../services/stats.service';
import { asyncHandler } from '../utils/asyncHandler';

export const summary = asyncHandler(async (req: Request, res: Response) => {
  const raw = req.query.today;
  const today = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
  const stats = await getStats(String(currentUser(req)._id), today);
  res.status(200).json({ stats });
});
