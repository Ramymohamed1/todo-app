import { Types } from 'mongoose';
import { Project, type IProject } from '../models/project.model';
import { Todo } from '../models/todo.model';
import { ApiError } from '../utils/ApiError';
import type { CreateProjectInput } from '../validators/project.validators';

export interface ProjectView {
  id: string;
  name: string;
  color: string;
  counts: { total: number; open: number; done: number };
  createdAt: string;
}

interface StatusCount {
  _id: { project: Types.ObjectId; status: string };
  count: number;
}

export async function listProjects(ownerId: string): Promise<ProjectView[]> {
  const owner = new Types.ObjectId(ownerId);
  const projects = await Project.find({ owner }).sort({ name: 1 }).lean();

  const counts = await Todo.aggregate<StatusCount>([
    { $match: { owner, project: { $ne: null } } },
    { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
  ]);

  const byProject = new Map<string, { total: number; open: number; done: number }>();
  for (const row of counts) {
    const key = String(row._id.project);
    const entry = byProject.get(key) ?? { total: 0, open: 0, done: 0 };
    entry.total += row.count;
    if (row._id.status === 'done') entry.done += row.count;
    else entry.open += row.count;
    byProject.set(key, entry);
  }

  return projects.map((project) => ({
    id: String(project._id),
    name: project.name,
    color: project.color,
    counts: byProject.get(String(project._id)) ?? { total: 0, open: 0, done: 0 },
    createdAt: project.createdAt.toISOString(),
  }));
}

export async function createProject(
  ownerId: string,
  input: CreateProjectInput,
): Promise<ProjectView> {
  const project = await Project.create({
    name: input.name,
    color: input.color ?? '#4f6bed',
    owner: new Types.ObjectId(ownerId),
  });

  return {
    id: String(project._id),
    name: project.name,
    color: project.color,
    counts: { total: 0, open: 0, done: 0 },
    createdAt: project.createdAt.toISOString(),
  };
}

export async function updateProject(
  ownerId: string,
  projectId: string,
  input: Partial<CreateProjectInput>,
): Promise<ProjectView> {
  const project = await Project.findOne({ _id: projectId, owner: ownerId });
  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  if (input.name !== undefined) project.name = input.name;
  if (input.color !== undefined) project.color = input.color;
  await project.save();

  const [view] = await listProjects(ownerId).then((all) =>
    all.filter((item) => item.id === String(project._id)),
  );

  return (
    view ?? {
      id: String(project._id),
      name: project.name,
      color: project.color,
      counts: { total: 0, open: 0, done: 0 },
      createdAt: project.createdAt.toISOString(),
    }
  );
}

export async function deleteProject(
  ownerId: string,
  projectId: string,
): Promise<{ id: string; deletedTodos: number }> {
  const project = await Project.findOne({ _id: projectId, owner: ownerId });
  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  // Remove the project first, then its todos. In the other order a todo created
  // while the sweep runs lands after it and survives with a dangling project;
  // this way the create path's post-insert check (see createTodo) sees the
  // project already gone and removes its own row.
  await project.deleteOne();
  const result = await Todo.deleteMany({ project: project._id, owner: ownerId });

  return { id: String(project._id), deletedTodos: result.deletedCount ?? 0 };
}

export async function findOwnedProject(ownerId: string, projectId: string): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, owner: ownerId });
  if (!project) {
    throw ApiError.notFound('Project not found');
  }
  return project;
}
