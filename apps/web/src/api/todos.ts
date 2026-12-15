import type { Todo, TodoFilters, TodoInput, TodoListResponse } from '../types';
import { todayIso } from '../lib/dates';
import { buildQuery, request } from './client';

export function listTodos(filters: TodoFilters): Promise<TodoListResponse> {
  const query = buildQuery({
    status: filters.status === 'all' ? undefined : filters.status,
    priority: filters.priority === 'all' ? undefined : filters.priority,
    due: filters.due === 'all' ? undefined : filters.due,
    sort: filters.sort,
    order: filters.order,
    q: filters.q.trim() || undefined,
    projectId: filters.projectId ?? undefined,
    today: todayIso(),
  });

  return request<TodoListResponse>(`/todos${query}`);
}

export function createTodo(input: TodoInput): Promise<{ todo: Todo }> {
  return request<{ todo: Todo }>('/todos', { method: 'POST', body: input });
}

export function updateTodo(id: string, input: Partial<TodoInput>): Promise<{ todo: Todo }> {
  return request<{ todo: Todo }>(`/todos/${id}`, { method: 'PATCH', body: input });
}

export function toggleTodo(id: string): Promise<{ todo: Todo }> {
  return request<{ todo: Todo }>(`/todos/${id}/toggle`, { method: 'POST' });
}

export function deleteTodo(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/todos/${id}`, { method: 'DELETE' });
}
