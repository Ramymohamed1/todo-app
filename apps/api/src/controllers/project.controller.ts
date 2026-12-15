import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.middleware';
import * as projectService from '../services/project.service';
import { asyncHandler } from '../utils/asyncHandler';
import { paramId } from '../utils/objectId';
import type { CreateProjectInput } from '../validators/project.validators';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const projects = await projectService.listProjects(String(currentUser(req)._id));
  res.status(200).json({ projects });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const project = await projectService.createProject(
    String(currentUser(req)._id),
    req.body as CreateProjectInput,
  );
  res.status(201).json({ project });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const project = await projectService.updateProject(
    String(currentUser(req)._id),
    paramId(req),
    req.body as Partial<CreateProjectInput>,
  );
  res.status(200).json({ project });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const result = await projectService.deleteProject(
    String(currentUser(req)._id),
    paramId(req),
  );
  res.status(200).json(result);
});
