import type { AuthResponse, User } from '../types';
import { request } from './client';

export function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export function register(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: { name, email, password },
    auth: false,
  });
}

/**
 * The deployed demo has no sign-in wall: a visitor gets a real account on the
 * server, with its own seeded projects and todos, without typing anything.
 */
export function createGuest(): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/guest', { method: 'POST', auth: false });
}

export function resetGuest(): Promise<{ reset: boolean }> {
  return request<{ reset: boolean }>('/auth/guest/reset', { method: 'POST' });
}

export function me(): Promise<{ user: User }> {
  return request<{ user: User }>('/auth/me');
}

export function logout(refreshToken: string): Promise<null> {
  return request<null>('/auth/logout', {
    method: 'POST',
    body: { refreshToken },
    auth: false,
  });
}
