export type TodoStatus = 'todo' | 'in_progress' | 'done';
export type TodoPriority = 'low' | 'medium' | 'high';

export interface TodoProjectRef {
  id: string;
  name: string;
  color: string;
}

export interface Todo {
  id: string;
  title: string;
  notes: string;
  status: TodoStatus;
  priority: TodoPriority;
  dueDate: string | null;
  tags: string[];
  project: TodoProjectRef | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  counts: { total: number; open: number; done: number };
  createdAt: string;
}

export interface Stats {
  total: number;
  open: number;
  completed: number;
  completionRate: number;
  byStatus: Record<TodoStatus, number>;
  byPriority: Record<TodoPriority, number>;
  overdue: number;
  dueToday: number;
  dueThisWeek: number;
  completedLast7Days: number;
  overdueTodos: Todo[];
  dueTodayTodos: Todo[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isGuest?: boolean;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface TodoListResponse {
  items: Todo[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface TodoFilters {
  status: 'all' | TodoStatus;
  priority: 'all' | TodoPriority;
  due: 'all' | 'overdue' | 'today' | 'week' | 'none';
  sort: 'createdAt' | 'dueDate' | 'priority' | 'title';
  order: 'asc' | 'desc';
  q: string;
  projectId: string | null;
}

export interface TodoInput {
  title: string;
  notes?: string;
  status?: TodoStatus;
  priority?: TodoPriority;
  dueDate?: string | null;
  tags?: string[];
  projectId?: string | null;
}
