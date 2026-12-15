import { todayIso } from '../lib/dates';
import type { Stats } from '../types';
import { request } from './client';

export function getStats(): Promise<{ stats: Stats }> {
  return request<{ stats: Stats }>(`/stats?today=${todayIso()}`);
}
