import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export const TODO_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const TODO_PRIORITIES = ['low', 'medium', 'high'] as const;

export type TodoStatus = (typeof TODO_STATUSES)[number];
export type TodoPriority = (typeof TODO_PRIORITIES)[number];

const PRIORITY_RANK: Record<TodoPriority, number> = { low: 1, medium: 2, high: 3 };

export interface ITodo extends Document<Types.ObjectId> {
  title: string;
  notes: string;
  status: TodoStatus;
  priority: TodoPriority;
  priorityRank: number;
  dueDate: Date | null;
  tags: string[];
  project: Types.ObjectId | null;
  owner: Types.ObjectId;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const todoSchema = new Schema<ITodo>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    notes: { type: String, default: '', maxlength: 4000 },
    status: { type: String, enum: TODO_STATUSES, default: 'todo', index: true },
    priority: { type: String, enum: TODO_PRIORITIES, default: 'medium' },
    priorityRank: { type: Number, default: 2 },
    dueDate: { type: Date, default: null },
    tags: {
      type: [String],
      default: [],
      set: (tags: string[]) =>
        Array.from(
          new Set(
            tags
              .map((tag) => tag.trim().toLowerCase())
              .filter(Boolean)
              .slice(0, 8),
          ),
        ),
    },
    project: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

todoSchema.pre('validate', function syncPriorityRank() {
  this.priorityRank = PRIORITY_RANK[this.priority] ?? 2;
});

todoSchema.index({ owner: 1, status: 1, dueDate: 1 });
todoSchema.index({ owner: 1, priorityRank: -1 });
todoSchema.index({ title: 'text', notes: 'text' });

export const Todo: Model<ITodo> =
  (mongoose.models.Todo as Model<ITodo>) ?? mongoose.model<ITodo>('Todo', todoSchema);
