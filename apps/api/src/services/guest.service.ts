/**
 * Guest accounts: the entry point for the deployed demo.
 *
 * A visitor gets a real account on the server with its own projects and todos,
 * created behind the scenes. Everything after that goes through the normal
 * authenticated routes, so the ownership checks that protect one account from
 * another are the same ones the isolation tests cover. Nothing here is a UI
 * trick: a guest holds a real access token and the routes filter by its owner id.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { Project } from '../models/project.model';
import { Todo } from '../models/todo.model';
import { User } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { addUtcDays, startOfLocalDay } from '../utils/dates';
import { issueTokens, type AuthResult } from './auth.service';
import { SAMPLE_PROJECTS, SAMPLE_TODOS } from './sampleData';

/** Days without a visit after which a guest account and its data are removed. */
export const GUEST_TTL_DAYS = 30;
/**
 * How many guest workspaces may exist at once. Expired ones are swept before this
 * is counted, so the number is live workspaces, not workspaces ever created.
 *
 * The hourly per-address ceiling in the rate limiter bounds one caller; this
 * bounds the database itself, whatever the traffic comes from. Each guest is a
 * user, three projects and a dozen todos, and the demo runs on the smallest
 * database tier there is, so "however many arrive" is not a size it can hold.
 */
export const GUEST_MAX_LIVE = 500;

/** How long a reset may hold its lock before another reset is allowed to take it. */
const RESET_LOCK_MS = 30 * 1000;
/** Guest activity is written at most this often, not on every request. */
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

async function seedFor(ownerId: Types.ObjectId): Promise<void> {
  const projectIds = new Map<string, Types.ObjectId>();

  for (const project of SAMPLE_PROJECTS) {
    const created = await Project.create({
      name: project.name,
      color: project.color,
      owner: ownerId,
    });
    projectIds.set(project.name, created._id);
  }

  const today = startOfLocalDay();

  for (const todo of SAMPLE_TODOS) {
    await Todo.create({
      owner: ownerId,
      project: todo.project ? projectIds.get(todo.project) ?? null : null,
      title: todo.title,
      notes: todo.notes,
      status: todo.status,
      priority: todo.priority,
      dueDate: todo.dueInDays === null ? null : addUtcDays(today, todo.dueInDays),
      tags: todo.tags,
      completedAt: todo.status === 'done' ? addUtcDays(today, -1) : null,
    });
  }
}

/**
 * Removes guests nobody has come back to. Runs when a new guest arrives, so the
 * cost is one query per new visitor rather than a background job.
 */
export async function sweepStaleGuests(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - GUEST_TTL_DAYS * 24 * 60 * 60 * 1000);
  const stale = await User.find({ isGuest: true, lastSeenAt: { $lt: cutoff } })
    .select('_id')
    .lean();

  if (stale.length === 0) return 0;

  const ids = stale.map((user) => user._id);
  await Todo.deleteMany({ owner: { $in: ids } });
  await Project.deleteMany({ owner: { $in: ids } });
  const removed = await User.deleteMany({ _id: { $in: ids }, isGuest: true });

  return removed.deletedCount ?? 0;
}

export async function createGuest(): Promise<AuthResult> {
  await sweepStaleGuests();

  const live = await User.countDocuments({ isGuest: true });
  if (live >= GUEST_MAX_LIVE) {
    throw ApiError.tooManyRequests('The demo is full right now. Try again in a little while.');
  }

  // The address and password exist only so the account fits the normal auth
  // model; nobody is ever told them and nobody signs in with them.
  const email = `guest-${crypto.randomUUID()}@guest.todoapp.dev`;
  const password = crypto.randomBytes(24).toString('hex');

  const user = await User.create({
    name: 'Guest',
    email,
    passwordHash: await bcrypt.hash(password, 10),
    isGuest: true,
    lastSeenAt: new Date(),
  });

  await seedFor(user._id);

  return issueTokens(user);
}

/**
 * Rebuilds one guest's own data and nothing else.
 *
 * Two tabs pressing Reset at the same moment both pass an "is it locked" read,
 * so the lock is taken with one conditional update: only the request whose
 * filter still matches gets the document back, and the other is told a reset is
 * already running instead of seeding a second copy of the sample data.
 */
export async function resetGuest(userId: string, now = new Date()): Promise<void> {
  const owner = new Types.ObjectId(userId);
  const staleLock = new Date(now.getTime() - RESET_LOCK_MS);

  const locked = await User.findOneAndUpdate(
    {
      _id: owner,
      isGuest: true,
      $or: [{ dataResetLockedAt: null }, { dataResetLockedAt: { $lt: staleLock } }],
    },
    { $set: { dataResetLockedAt: now } },
    { new: true },
  );

  if (!locked) {
    const guest = await User.findOne({ _id: owner, isGuest: true });
    if (!guest) {
      throw ApiError.forbidden('Only a guest account can be reset');
    }
    throw ApiError.conflict('A reset is already running for this account');
  }

  try {
    await Todo.deleteMany({ owner });
    await Project.deleteMany({ owner });
    await seedFor(owner);
  } finally {
    await User.updateOne({ _id: owner }, { $set: { dataResetLockedAt: null } });
  }
}

/** Records that a guest is still around, without a write on every request. */
export async function touchGuest(userId: string, lastSeenAt: Date | null | undefined): Promise<void> {
  const now = new Date();
  if (lastSeenAt && now.getTime() - new Date(lastSeenAt).getTime() < TOUCH_INTERVAL_MS) return;
  await User.updateOne({ _id: userId, isGuest: true }, { $set: { lastSeenAt: now } });
}
