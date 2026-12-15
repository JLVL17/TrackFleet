import { useCallback, useEffect, useRef, useState } from 'react';
import { createSimulation } from '../data/simulation';
import type { SimulationCommand } from '../data/simulation';
import { readSimulation, sendSimulation } from '../data/simulationApi';

export const simulationUrl = import.meta.env.VITE_SIM_URL || window.location.origin;
const base = simulationUrl;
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
  const [connected, setConnected] = useState(false);
  const [pending, setPending] = useState(false);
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
        const next = await readSimulation(base, controller.signal);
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
        const next = await sendSimulation(base, action);
        accept(next);
        setConnected(true);
      } catch (error) {
        throw error instanceof Error ? error : new Error('No se pudo ejecutar el comando');
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [accept],
  );
  return { state, connected, pending, command };
}
