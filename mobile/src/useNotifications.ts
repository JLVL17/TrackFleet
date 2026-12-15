import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { communicationsRequest } from '../../src/data/communicationsApi';
import type { ChatRole } from '../../src/data/communicationsApi';
import type { ChatThread } from '../../src/data/communicationsApi';
import { simulationUrl } from './useSimulation';

if (Platform.OS !== 'web')
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
export function useNotifications(role: ChatRole, vehicleId?: string) {
  const [status, setStatus] = useState('Activar notificaciones');
  const [enabled, setEnabled] = useState(false);
  const [unread, setUnread] = useState(0);
  const token = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (token.current)
        void communicationsRequest(simulationUrl, role, vehicleId, '/api/push', 'DELETE', {
          token: token.current,
        }).catch(() => {});
    };
  }, [role, vehicleId]);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    let previous: Set<string> | null = null;
    async function poll() {
      try {
        const threads = await communicationsRequest<ChatThread[]>(
          simulationUrl,
          role,
          vehicleId,
          '/api/chat/threads',
        );
        if (!active) return;
        setUnread(threads.reduce((sum, t) => sum + t.unread, 0));
        if (previous)
          for (const t of threads.filter((t) => t.unread && t.last && !previous!.has(t.last.id)))
            void local(`Chat · ${t.vehicleId}`, 'Tienes un nuevo mensaje.');
        previous = new Set(threads.flatMap((t) => (t.last ? [t.last.id] : [])));
      } catch {
        /* La conexión principal muestra su estado; conserva los contadores. */
      } finally {
        if (active) timer = setTimeout(poll, 2000);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [role, vehicleId, enabled]);
  useEffect(() => {
    const reRegister = () => {
      if (token.current)
        void communicationsRequest(simulationUrl, role, vehicleId, '/api/push', 'POST', {
          token: token.current,
        }).catch(() => {
          if (mounted.current) setStatus('No se pudo renovar el registro push');
        });
    };
    // Renueva la inscripción si el coordinador se reinició con la app en segundo plano.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reRegister();
    });
    const timer = setInterval(reRegister, 60000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [role, vehicleId]);
  async function enable() {
    if (Platform.OS === 'web') {
      setStatus('Activa los avisos desde el panel web');
      return;
    }
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('sos', {
          name: 'Alarmas SOS',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'sos.wav',
          vibrationPattern: [0, 500, 200, 500],
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
        await Notifications.setNotificationChannelAsync('operations', {
          name: 'Operaciones y chat',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }
      const permission = await Notifications.requestPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setStatus('Notificaciones sin permiso del sistema');
        return;
      }
      setEnabled(true);
      const projectId =
        process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
        Constants.expoConfig?.extra?.eas?.projectId ||
        Constants.easConfig?.projectId;
      if (Constants.appOwnership === 'expo' || !projectId) {
        setStatus('Avisos locales activos. Push requiere un build propio y EAS Project ID.');
        return;
      }
      const result = await Notifications.getExpoPushTokenAsync({ projectId });
      if (!mounted.current) return;
      await communicationsRequest(simulationUrl, role, vehicleId, '/api/push', 'POST', {
        token: result.data,
      });
      if (!mounted.current) {
        await communicationsRequest(simulationUrl, role, vehicleId, '/api/push', 'DELETE', {
          token: result.data,
        });
        return;
      }
      token.current = result.data;
      setStatus('Notificaciones push activadas');
    } catch (e) {
      if (mounted.current) setStatus(e instanceof Error ? e.message : 'No se pudo activar push');
    }
  }
  async function local(title: string, body: string, sos = false) {
    // Con push registrado, el servidor ya entrega el aviso; evita duplicarlo.
    if (!enabled || token.current || Platform.OS === 'web') return;
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: sos && Constants.appOwnership !== 'expo' ? 'sos.wav' : 'default',
        },
        trigger: Platform.OS === 'android' ? { channelId: sos ? 'sos' : 'operations' } : null,
      });
    } catch (e) {
      if (mounted.current) setStatus(e instanceof Error ? e.message : 'Error en el aviso local');
    }
  }
  return { enable, status, local, unread };
}
