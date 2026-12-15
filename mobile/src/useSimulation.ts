import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { createSimulation } from '../../src/data/simulation';
import type { SimulationCommand } from '../../src/data/simulation';
import { readSimulation, sendSimulation } from '../../src/data/simulationApi';

function host() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.hostname;
  const uri = Constants.expoConfig?.hostUri;
  if (!uri) return 'localhost';
  try {
    return new URL(`http://${uri}`).hostname;
  } catch {
    return 'localhost';
  }
}
export const mapWebUrl = process.env.EXPO_PUBLIC_WEB_URL || `http://${host()}:5173`;
// Use the same API proxy as the embedded panel; the phone only needs Vite's
// port, and both layers always authenticate against the same coordinator.
export const simulationUrl = process.env.EXPO_PUBLIC_SIM_URL || mapWebUrl;
export function useSimulation() {
  const [state, setState] = useState(
    () =>
      ({
        ...createSimulation(),
        vehicles: [],
        events: [],
        alerts: [],
        sessionId: '0',
      }) as ReturnType<typeof createSimulation>,
  );
  const [connected, setConnected] = useState(false),
    [pending, setPending] = useState(false);
  const busy = useRef(false);
  const accept = useCallback(
    (next: typeof state) =>
      setState((previous) =>
        Number(next.sessionId) > Number(previous.sessionId) ||
        (next.sessionId === previous.sessionId && next.revision >= previous.revision)
          ? next
          : previous,
      ),
    [],
  );
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;
    async function poll() {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const next = await readSimulation(simulationUrl, controller.signal);
        if (active) {
          accept(next);
          setConnected(true);
        }
      } catch {
        if (active) setConnected(false);
      } finally {
        clearTimeout(timeout);
        if (active) timer = setTimeout(poll, 1000);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [accept]);
  const command = useCallback(
    async (action: SimulationCommand) => {
      if (busy.current) throw new Error('Espera a que termine la acción anterior');
      busy.current = true;
      setPending(true);
      try {
        const next = await sendSimulation(simulationUrl, action);
        accept(next);
        setConnected(true);
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [accept],
  );
  return { state, connected, pending, command };
}
