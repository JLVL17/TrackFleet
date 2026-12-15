import { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellRing, ChevronLeft, Siren, Volume2 } from 'lucide-react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { pendingSOS } from '../../src/data/simulation';
import SimulationMap from './SimulationMap';
import { useSimulation, mapWebUrl } from './useSimulation';
import { useNotifications } from './useNotifications';
import { colors as c } from './theme';

export default function AdminApp({ onExit }: { onExit: () => void }) {
  const simulation = useSimulation();
  const notices = useNotifications('admin');
  const alerts = simulation.state.sessionId === '0' ? [] : pendingSOS(simulation.state);
  const alert = alerts[0];
  const activeAlert = useRef(alert?.id);
  activeAlert.current = alert?.id;
  const player = useAudioPlayer(require('../assets/sos.wav'));
  const [error, setError] = useState('');
  const [soundError, setSoundError] = useState('');
  const [configuring, setConfiguring] = useState(false);
  const [page, setPage] = useState('/');
  const seen = useRef<{ session: string; events: Set<string>; alerts: Set<string> } | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse) => {
      const type = response.notification.request.content.data?.type;
      setPage(type === 'chat' ? '/chat' : type === 'sos' ? '/alertas' : '/historial');
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) open(response);
      })
      .catch(() => {});
    return () => subscription.remove();
  }, []);
  async function sound() {
    const id = activeAlert.current;
    try {
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false });
      if (!id || activeAlert.current !== id) return;
      player.loop = true;
      player.volume = 1;
      player.play();
      setSoundError('');
    } catch {
      setSoundError('Toca para activar el sonido SOS');
    }
  }
  useEffect(() => {
    if (!alert) {
      player.pause();
      Vibration.cancel();
      setError('');
      return;
    }
    void sound();
    if (Platform.OS === 'android') Vibration.vibrate([0, 700, 300, 700, 600], true);
    const resume = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sound();
    });
    return () => {
      player.pause();
      Vibration.cancel();
      resume.remove();
    };
  }, [alert?.id]);
  useEffect(() => {
    const state = simulation.state;
    if (state.sessionId === '0') return;
    const previous = seen.current;
    for (const a of state.alerts.filter((a) => !a.acknowledgedAt && !previous?.alerts.has(a.id)))
      void notices.local(`SOS · ${a.vehicleId}`, `${a.driver} necesita atención.`, true);
    if (previous?.session === state.sessionId)
      for (const e of state.events
        .filter((e) => !previous.events.has(e.id) && e.type !== 'danger' && e.vehicle !== 'SIM')
        .slice(0, 3))
        void notices.local(`${e.vehicle} · ${e.title}`, e.detail);
    seen.current = {
      session: state.sessionId,
      events: new Set(state.events.map((e) => e.id)),
      alerts: new Set(state.alerts.map((a) => a.id)),
    };
  }, [simulation.state]);
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar rol"
          disabled={!!alert}
          onPress={onExit}
          style={styles.icon}
        >
          <ChevronLeft size={23} color={c.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Administrador</Text>
          <Text style={styles.caption}>
            {simulation.connected ? 'Sesión conectada' : 'Coordinador desconectado'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Activar notificaciones"
          disabled={configuring}
          style={styles.icon}
          onPress={() => {
            setConfiguring(true);
            void notices.enable().finally(() => setConfiguring(false));
          }}
        >
          <BellRing size={22} color={c.green} />
        </Pressable>
      </View>
      <Text style={styles.notice} accessibilityLiveRegion="polite">
        {notices.status}
      </Text>
      <SimulationMap uri={`${mapWebUrl}${page}?native=1`} title="Panel móvil del administrador" />
      <Modal
        visible={!!alert}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => {}}
      >
        <SafeAreaView style={styles.alarm}>
          <ScrollView contentContainerStyle={styles.alarmContent}>
            <Siren size={74} color="white" />
            <Text style={styles.kicker}>
              ATENCIÓN INMEDIATA{alerts.length > 1 ? ` · ${alerts.length} ALARMAS` : ''}
            </Text>
            <Text style={styles.alarmTitle}>SOS · {alert?.vehicleId}</Text>
            <Text style={styles.driver}>{alert?.driver}</Text>
            <Text style={styles.alarmText}>Confirma que viste esta alarma para apagarla.</Text>
            {alert?.position && (
              <Text style={styles.alarmText}>
                {alert.position.map((n) => n.toFixed(5)).join(', ')}
              </Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => void sound()} style={styles.sound}>
              <Volume2 size={21} color="white" />
              <Text style={styles.alarmText}>{soundError || 'Comprobar sonido'}</Text>
            </Pressable>
            {!!error && (
              <Text accessibilityRole="alert" style={styles.alarmText}>
                {error}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={simulation.pending}
              style={styles.confirm}
              onPress={() => {
                if (alert)
                  void simulation
                    .command({
                      type: 'acknowledge',
                      alertId: alert.id,
                      actor: 'Administrador móvil',
                    })
                    .catch((e) => setError(e.message));
              }}
            >
              <Text style={styles.confirmText}>
                {simulation.pending ? 'Confirmando…' : 'Vi la alarma · Apagar sonido'}
              </Text>
            </Pressable>
            <Text style={styles.alarmText}>
              El incidente seguirá pendiente hasta registrar su resolución.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'white',
  },
  icon: { padding: 10 },
  title: { color: c.ink, fontWeight: '700', fontSize: 16 },
  caption: { color: c.muted, fontSize: 11, marginTop: 3 },
  notice: { paddingVertical: 6, paddingHorizontal: 18, fontSize: 11, color: c.muted },
  alarm: { flex: 1, backgroundColor: '#991f28' },
  alarmContent: {
    flexGrow: 1,
    padding: 25,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  kicker: { color: 'white', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  alarmTitle: { color: 'white', fontSize: 35, fontWeight: '800', textAlign: 'center' },
  driver: { color: 'white', fontSize: 23, textAlign: 'center', fontWeight: '600' },
  alarmText: { color: 'white', textAlign: 'center', lineHeight: 22, fontSize: 14 },
  sound: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ffffff88',
    borderRadius: 9,
  },
  confirm: { padding: 20, alignSelf: 'stretch', backgroundColor: 'white', borderRadius: 10 },
  confirmText: { color: '#991f28', fontSize: 17, fontWeight: '800', textAlign: 'center' },
});
