import type { SimulationCommand, SimulationState } from './simulation.ts';
import { communicationsRequest } from './communicationsApi.ts';
import { authHeaders, expireSession } from './authApi.ts';

export async function readSimulation(base: string, signal?: AbortSignal): Promise<SimulationState> {
  const response = await fetch(`${base}/api/state`, { signal, headers: authHeaders() });
  if (!response.ok) {
    if (response.status === 401) expireSession();
    throw new Error('Coordinador de simulación no disponible');
  }
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('revision' in result) ||
    !('vehicles' in result) ||
    !Array.isArray(result.vehicles) ||
    !('alerts' in result) ||
    !Array.isArray(result.alerts)
  )
    throw new Error('Respuesta de simulación inválida');
  return result as SimulationState;
}
export async function sendSimulation(
  base: string,
  command: SimulationCommand,
): Promise<SimulationState> {
  if (
    command.type === 'acknowledge' ||
    command.type === 'resolve' ||
    command.type === 'resolve-alert'
  )
    return communicationsRequest(base, 'admin', undefined, '/api/command', 'POST', command);
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${base}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401) expireSession();
      throw new Error(result.error || 'No se pudo aplicar la acción');
    }
    return result as SimulationState;
  } finally {
    clearTimeout(timeout);
  }
}
