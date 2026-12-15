import mongoose from 'mongoose';
import { ApiError } from './ApiError';

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export function toObjectId(id: string, field = 'id'): mongoose.Types.ObjectId {
  if (!isValidObjectId(id)) {
    throw ApiError.badRequest(`Invalid ${field}`);
  }
  return new mongoose.Types.ObjectId(id);
}

export function paramId(req: import('express').Request): string {
  const raw = req.params.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!id || !isValidObjectId(id)) {
    throw ApiError.badRequest('Invalid id');
  }
  return id;
}
