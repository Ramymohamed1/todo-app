import type { Project } from '../types';
import { request } from './client';

export function listProjects(): Promise<{ projects: Project[] }> {
  return request<{ projects: Project[] }>('/projects');
}

export function createProject(name: string, color?: string): Promise<{ project: Project }> {
  return request<{ project: Project }>('/projects', {
    method: 'POST',
    body: { name, color },
  });
}

export function deleteProject(id: string): Promise<{ id: string; deletedTodos: number }> {
  return request<{ id: string; deletedTodos: number }>(`/projects/${id}`, { method: 'DELETE' });
}
