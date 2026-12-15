import { apiRequest } from './authApi.ts';
export type ChatRole = 'admin' | 'driver';
export interface ChatMessage {
  id: string;
  clientId: string;
  vehicleId: string;
  sender: ChatRole;
  text: string;
  createdAt: number;
  readAt: number | null;
}
export interface ChatThread {
  vehicleId: string;
  unread: number;
  last: ChatMessage | null;
}
// Identity is always derived from the authenticated server session.
export function communicationsRequest<T>(
  base: string,
  _role: ChatRole,
  _vehicleId: string | undefined,
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  return apiRequest<T>(base, path, method, body);
}
export const newMessageId = () => `msg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
