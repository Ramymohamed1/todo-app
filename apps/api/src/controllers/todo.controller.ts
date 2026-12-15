import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.middleware';
import * as todoService from '../services/todo.service';
import { asyncHandler } from '../utils/asyncHandler';
import { paramId } from '../utils/objectId';
import type { CreateTodoInput, ListTodoQuery, UpdateTodoInput } from '../validators/todo.validators';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = res.locals.query as ListTodoQuery;
  const result = await todoService.listTodos(String(currentUser(req)._id), query);
  res.status(200).json(result);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  const todo = await todoService.getTodo(String(currentUser(req)._id), paramId(req));
  res.status(200).json({ todo });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const todo = await todoService.createTodo(
    String(currentUser(req)._id),
    req.body as CreateTodoInput,
  );
  res.status(201).json({ todo });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const todo = await todoService.updateTodo(
    String(currentUser(req)._id),
    paramId(req),
    req.body as UpdateTodoInput,
  );
  res.status(200).json({ todo });
});

export const toggle = asyncHandler(async (req: Request, res: Response) => {
  const todo = await todoService.toggleTodo(String(currentUser(req)._id), paramId(req));
  res.status(200).json({ todo });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const result = await todoService.deleteTodo(String(currentUser(req)._id), paramId(req));
  res.status(200).json(result);
});
