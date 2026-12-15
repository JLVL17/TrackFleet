import { s } from './src/styles';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ComponentRef, ReactNode } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Flag,
  History,
  IdCard,
  MapPin,
  Map as MapIcon,
  Navigation,
  Package,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Signal,
  Siren,
  Truck,
  UserRound,
  WifiOff,
  X,
  MessageCircle,
  BellRing,
  Bot,
  ChevronLeft,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { defaultSettings, driverDetails } from './src/data/mockData';
import { useSimulation, mapWebUrl } from './src/useSimulation';
import SimulationMap from './src/SimulationMap';
import type { Network, SimulationCommand } from '../src/data/simulation';
import { colors as c } from './src/theme';
import AdminApp from './src/AdminApp';
import DriverChat from './src/DriverChat';
import { useNotifications } from './src/useNotifications';
import { apiRequest, login, logout, onSessionExpired } from '../src/data/authApi';
import type { Account } from '../src/data/authApi';
import { createSimulation } from '../src/data/simulation';
import { simulationUrl } from './src/useSimulation';

type Tab = 'trip' | 'activity' | 'profile' | 'map' | 'chat';
type Dialog = 'stop' | 'arrival' | 'sos' | 'reset' | 'help' | null;
type DriverAction =
  | { type: 'stop'; reason: string }
  | { type: 'resume' | 'arrive' | 'sos' }
  | { type: 'network'; network: Network };
const reasons = [
  'Descanso programado',
  'Carga de combustible',
  'Revisión mecánica',
  'Condiciones del camino',
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Entry />
    </SafeAreaProvider>
  );
}

function Entry() {
  const [user, setUser] = useState<Account | null>(null);
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [nextPassword, setNextPassword] = useState(''),
    [repeat, setRepeat] = useState('');
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [portal, setPortal] = useState('');
  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        setPortal('');
        setError('Tu sesión terminó. Inicia sesión nuevamente.');
      }),
    [],
  );
  async function exit() {
    try {
      await logout(simulationUrl);
    } catch {}
    setPortal('');
    setUser(null);
    setPassword('');
  }
  if (user && !user.mustChangePassword)
    return (
      <View style={{ flex: 1 }}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: 'white' }}>
          <View
            style={{
              paddingHorizontal: 18,
              paddingVertical: 9,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <Text style={{ flex: 1, fontSize: 12, color: c.ink }}>{user.name}</Text>
            <Pressable onPress={() => setPortal('/perfil')} accessibilityRole="button">
              <Text style={{ color: c.green, fontWeight: '600' }}>Mi cuenta</Text>
            </Pressable>
            <Pressable onPress={() => void exit()} accessibilityRole="button">
              <Text style={{ color: c.muted }}>Salir</Text>
            </Pressable>
          </View>
        </SafeAreaView>
        {user.role === 'admin' ? (
          <AdminApp onExit={() => void exit()} />
        ) : user.vehicleId ? (
          <DriverApp
            key={user.id + user.vehicleId}
            driverId={user.vehicleId}
            account={user}
            onUpdate={setUser}
            onExit={() => void exit()}
          />
        ) : (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              padding: 30,
              gap: 12,
            }}
          >
            <Truck size={40} color={c.green} />
            <Text style={s.screenTitle}>Sin unidad asignada</Text>
            <Text style={s.subtitle}>Solicita tu asignación a administración.</Text>
          </View>
        )}
        {user.role === 'driver' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir copiloto TrackFleet"
            onPress={() => setPortal('/copiloto')}
            style={{
              position: 'absolute',
              right: 18,
              bottom: 180,
              backgroundColor: c.green,
              padding: 16,
              borderRadius: 40,
              elevation: 8,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowRadius: 10,
            }}
          >
            <Bot size={25} color="white" />
          </Pressable>
        )}
        <Modal visible={!!portal} animationType="slide" onRequestClose={() => setPortal('')}>
          <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            <Pressable
              onPress={() => {
                setPortal('');
                void apiRequest<{ user: Account }>(simulationUrl, '/api/auth/me')
                  .then((r) => setUser(r.user))
                  .catch(() => setUser(null));
              }}
              style={{ padding: 18 }}
            >
              <Text style={{ color: c.green, fontWeight: '700' }}>Cerrar</Text>
            </Pressable>
            {!!portal && <SimulationMap uri={mapWebUrl + portal + '?native=1'} />}
          </SafeAreaView>
        </Modal>
      </View>
    );
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 28,
          flexGrow: 1,
          justifyContent: 'center',
          gap: 18,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        <Navigation size={42} color={c.green} />
        <Text style={s.screenTitle}>{user ? 'Protege tu cuenta' : 'Bienvenido a TrackFleet'}</Text>
        <Text style={s.subtitle}>
          {user
            ? 'Cambia tu contraseña temporal. Usa al menos 10 caracteres.'
            : 'Ingresa con tu cuenta de la organización.'}
        </Text>
        {!user && (
          <TextInput
            accessibilityLabel="Correo electrónico"
            placeholder="Correo electrónico"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            style={{ borderWidth: 1, borderColor: c.border, padding: 15, borderRadius: 9 }}
          />
        )}
        <TextInput
          accessibilityLabel={user ? 'Contraseña actual' : 'Contraseña'}
          placeholder={user ? 'Contraseña actual' : 'Contraseña'}
          secureTextEntry
          autoCapitalize="none"
          maxLength={128}
          value={password}
          onChangeText={setPassword}
          style={{ borderWidth: 1, borderColor: c.border, padding: 15, borderRadius: 9 }}
        />
        {user && (
          <>
            <TextInput
              accessibilityLabel="Nueva contraseña"
              placeholder="Nueva contraseña"
              secureTextEntry
              maxLength={128}
              value={nextPassword}
              onChangeText={setNextPassword}
              style={{ borderWidth: 1, borderColor: c.border, padding: 15, borderRadius: 9 }}
            />
            <TextInput
              accessibilityLabel="Repetir contraseña"
              placeholder="Repetir contraseña"
              secureTextEntry
              maxLength={128}
              value={repeat}
              onChangeText={setRepeat}
              style={{ borderWidth: 1, borderColor: c.border, padding: 15, borderRadius: 9 }}
            />
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: '#b34040' }}>
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={pending || !password || (!user && !email)}
          style={[s.confirmButton, { padding: 18, opacity: pending ? 0.6 : 1 }]}
          onPress={() => {
            setPending(true);
            setError('');
            void (async () => {
              if (!user) setUser(await login(simulationUrl, email, password));
              else {
                if (nextPassword.length < 10 || nextPassword !== repeat)
                  throw new Error('Revisa la nueva contraseña y su confirmación');
                await apiRequest(simulationUrl, '/api/auth/profile', 'PATCH', {
                  ...user,
                  currentPassword: password,
                  newPassword: nextPassword,
                });
                await exit();
                setNextPassword('');
                setRepeat('');
                setError('Contraseña actualizada. Vuelve a iniciar sesión.');
              }
            })()
              .catch((e) => setError(e.message))
              .finally(() => setPending(false));
          }}
        >
          <Text style={s.confirmText}>
            {pending ? 'Verificando…' : user ? 'Guardar contraseña' : 'Iniciar sesión'}
          </Text>
        </Pressable>
        {user && (
          <Pressable onPress={() => void exit()}>
            <Text style={{ color: c.muted, textAlign: 'center' }}>Volver al acceso</Text>
          </Pressable>
        )}
        <Text style={{ fontSize: 11, color: c.muted, textAlign: 'center' }}>
          Acceso por rol · Privacidad por conductor
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function DriverApp({
  driverId,
  account,
  onUpdate,
  onExit,
}: {
  driverId: string;
  account: Account;
  onUpdate: (user: Account) => void;
  onExit: () => void;
}) {
  const simulation = useSimulation();
  const vehicle = simulation.state.vehicles.find((v) => v.id === driverId) || {
    ...createSimulation(Date.now(), 'clean').vehicles[0],
    id: driverId,
    driver: account.name,
  };
  const notices = useNotifications('driver', driverId);
  const { phase, network, sos } = vehicle;
  const events = [
    ...vehicle.outbox,
    ...simulation.state.events.filter((event) => event.vehicle === vehicle.id),
  ].sort((a, b) => b.timestamp - a.timestamp);
  const [tab, setTab] = useState<Tab>('trip');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState(reasons[0]);
  const [justification, setJustification] = useState('');
  const [showTools, setShowTools] = useState(false);
  const [toast, setToast] = useState('');
  const [phone, setPhone] = useState(account.phone);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const mounted = useRef(true);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    mounted.current = true;
    setPhone(account.phone);
    setProfileLoading(false);
    return () => {
      mounted.current = false;
    };
  }, [account.phone]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  function changeTab(next: Tab) {
    setTab(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function event(action: DriverAction) {
    const command: SimulationCommand =
      action.type === 'network'
        ? { type: 'network', vehicleId: vehicle.id, mode: action.network }
        : { ...action, vehicleId: vehicle.id };
    try {
      await simulation.command(command);
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo contactar al coordinador');
      return false;
    }
  }
  async function confirm() {
    if (
      dialog === 'stop' &&
      !(await event({ type: 'stop', reason: `${reason}: ${justification.trim()}` }))
    )
      return;
    if (dialog === 'stop') setJustification('');
    if (dialog === 'arrival' && !(await event({ type: 'arrive' }))) return;
    if (dialog === 'sos' && !(await event({ type: 'sos' }))) return;
    if (dialog === 'reset') {
      try {
        await simulation.command({ type: 'reset', scenario: 'clean' });
        setTab('trip');
        scroll.current?.scrollTo({ y: 0, animated: false });
      } catch (error) {
        setToast(error instanceof Error ? error.message : 'No se pudo reiniciar');
        return;
      }
    }
    setToast(
      dialog === 'sos'
        ? network === 'offline'
          ? 'SOS guardado en cola. Se entregará al reconectar.'
          : 'SOS simulado compartido con el gerente.'
        : dialog === 'arrival'
          ? 'Llegada registrada en la sesión compartida.'
          : dialog === 'reset'
            ? 'Sesión compartida reiniciada.'
            : 'Parada registrada.',
    );
    setDialog(null);
  }
  async function savePhone(next: string) {
    setProfileSaving(true);
    try {
      const result = await apiRequest<{ user: Account }>(
        simulationUrl,
        '/api/auth/profile',
        'PATCH',
        { ...account, phone: next },
      );
      onUpdate(result.user);
      if (mounted.current) {
        setPhone(next);
        setToast('Perfil sincronizado con tu cuenta.');
      }
    } catch {
      if (mounted.current) setToast('No se pudo guardar el perfil. Intenta nuevamente.');
    } finally {
      if (mounted.current) setProfileSaving(false);
    }
  }
  const networkText =
    network === 'lte' ? 'LTE Conectado' : network === 'lora' ? 'Modo LoRa' : 'Sin conexión';
  const NetworkIcon = network === 'lte' ? Signal : network === 'lora' ? Radio : WifiOff;
  const statusText = sos
    ? 'SOS activo'
    : phase === 'arrived'
      ? 'Completado'
      : phase === 'stopped'
        ? 'En parada'
        : 'En viaje';

  if (
    simulation.state.sessionId === '0' ||
    !simulation.state.vehicles.some((v) => v.id === driverId)
  )
    return (
      <SafeAreaView style={s.safe}>
        <View
          style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 25, gap: 15 }}
        >
          <ActivityIndicator color={c.green} />
          <Text>
            {simulation.connected
              ? 'Tu asignación ha cambiado. Vuelve a iniciar sesión.'
              : 'Conectando con tu unidad…'}
          </Text>
          <Pressable onPress={onExit}>
            <Text style={{ color: c.green }}>Volver al acceso</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={s.app}>
        <View style={s.header}>
          <View style={s.brand}>
            <View style={s.brandMark}>
              <Navigation size={24} color="white" fill="white" />
            </View>
            <Text style={s.brandText}>
              track<Text style={{ fontWeight: '400' }}>fleet</Text>
              <Text style={{ color: c.orange }}>.</Text>
            </Text>
          </View>
          <View style={s.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              onPress={onExit}
              style={s.iconButton}
            >
              <ChevronLeft size={21} color={c.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Activar notificaciones"
              onPress={() => void notices.enable()}
              style={s.iconButton}
            >
              <BellRing size={20} color={c.green} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ayuda"
              onPress={() => setDialog('help')}
              style={s.iconButton}
            >
              <CircleHelp size={21} color={c.muted} />
            </Pressable>
          </View>
        </View>
        <View style={[s.network, network !== 'lte' && { backgroundColor: c.amberLight }]}>
          <NetworkIcon size={21} color={network === 'lte' ? c.green : c.amber} />
          <View style={{ flex: 1 }}>
            <Text style={[s.networkTitle, network !== 'lte' && { color: c.amber }]}>
              {networkText}
            </Text>
          </View>
          <View style={[s.dot, { backgroundColor: network === 'lte' ? '#5b9567' : '#d9a34e' }]} />
        </View>
        {notices.status !== 'Activar notificaciones' && (
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: c.muted, padding: 10, fontSize: 11 }}
          >
            {notices.status}
          </Text>
        )}
        {!simulation.connected && (
          <Text style={{ color: c.red, padding: 10, fontSize: 12 }}>Coordinador desconectado</Text>
        )}
        {showTools && (
          <View style={s.coordinatorBanner}>
            <View style={{ flex: 1 }}>
              <Text style={s.coordinatorText}>
                {simulation.connected
                  ? simulation.state.playing
                    ? 'Simulación compartida en curso'
                    : 'Simulación compartida pausada'
                  : 'Coordinador desconectado · inicia npm run demo'}
              </Text>
              <Text style={s.coordinatorCaption}>
                {simulation.state.speed}× · {vehicle.outbox.length} eventos pendientes
              </Text>
            </View>
          </View>
        )}
        <KeyboardAvoidingView
          style={s.body}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={{ flex: 1, display: tab === 'map' ? 'flex' : 'none' }}>
            <SimulationMap uri={mapWebUrl + '/mapa?vehicle=' + vehicle.id} />
          </View>
          {tab === 'chat' && <DriverChat key={vehicle.id} vehicleId={vehicle.id} />}
          {tab !== 'map' && tab !== 'chat' && (
            <ScrollView
              ref={scroll}
              contentContainerStyle={s.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {tab === 'trip' && (
                <>
                  <Image
                    accessibilityLabel={`Imagen de ${vehicle.id}`}
                    source={{
                      uri: vehicle.image?.startsWith('data:')
                        ? vehicle.image
                        : mapWebUrl + (vehicle.image || '/images/andes-truck.png'),
                    }}
                    style={{ height: 145, width: '100%', borderRadius: 14, marginBottom: 16 }}
                    resizeMode="cover"
                  />
                  <View style={s.greeting}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.eyebrow}>Conductor · {vehicle.driver}</Text>
                      <Text style={s.screenTitle}>
                        {sos
                          ? 'Estamos contigo.'
                          : phase === 'arrived'
                            ? 'Llegaste a destino.'
                            : phase === 'stopped'
                              ? 'Una pausa en el camino.'
                              : 'Viaje asignado'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Abrir mi perfil"
                      onPress={() => changeTab('profile')}
                      style={s.avatar}
                    >
                      <Text style={s.avatarText}>{vehicle.initials}</Text>
                    </Pressable>
                  </View>
                  {sos && (
                    <View style={s.sosNotice}>
                      <Siren size={20} color={c.red} />
                      <Text style={s.sosNoticeText}>
                        SOS de demostración registrado. No se contactó a emergencias.
                      </Text>
                    </View>
                  )}
                  <View style={s.card}>
                    <View style={s.tripTop}>
                      <View style={s.row}>
                        <Truck size={17} color={c.green} />
                        <Text style={s.vehicleId}>{vehicle.id}</Text>
                        <Text style={s.plate}>· {vehicle.plate}</Text>
                      </View>
                      <View
                        style={[
                          s.badge,
                          sos && { backgroundColor: c.redLight },
                          phase === 'stopped' && !sos && { backgroundColor: c.amberLight },
                        ]}
                      >
                        <View
                          style={[
                            s.dot,
                            {
                              width: 4,
                              height: 4,
                              backgroundColor: sos
                                ? c.red
                                : phase === 'stopped'
                                  ? c.amber
                                  : c.green,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            s.badgeText,
                            { color: sos ? c.red : phase === 'stopped' ? c.amber : c.green },
                          ]}
                        >
                          {statusText}
                        </Text>
                      </View>
                    </View>
                    <View style={s.journey}>
                      <View style={s.journeyLine} />
                      <View style={s.stop}>
                        <View style={s.originDot} />
                        <View>
                          <Text style={s.label}>ORIGEN</Text>
                          <Text style={s.city}>{vehicle.origin}</Text>
                        </View>
                      </View>
                      <View style={s.stop}>
                        <MapPin size={21} color="#8da57c" />
                        <View>
                          <Text style={s.label}>DESTINO</Text>
                          <Text style={s.city}>{vehicle.destination}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={s.cargo}>
                      <Package size={21} color="#849871" />
                      <View style={{ flex: 1 }}>
                        <Text style={s.caption}>Carga asignada</Text>
                        <Text style={s.cargoText}>{vehicle.cargo}</Text>
                      </View>
                    </View>
                    <View style={s.progressSection}>
                      <View style={s.spaceBetween}>
                        <Text style={s.progressTitle}>Progreso del viaje</Text>
                        <Text style={s.progressValue}>{Math.round(vehicle.progress)}%</Text>
                      </View>
                      <View style={s.progressTrack}>
                        <View style={[s.progressFill, { width: `${vehicle.progress}%` }]} />
                      </View>
                      <View style={s.spaceBetween}>
                        <Text style={s.caption}>
                          {Math.round((vehicle.distance * vehicle.progress) / 100)} de{' '}
                          {vehicle.distance} km
                        </Text>
                        <Text style={s.caption}>
                          {phase === 'arrived'
                            ? 'Llegada registrada'
                            : `Llegada est. ${vehicle.eta}`}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Text style={s.sectionLabel}>CONTROLES DEL VIAJE</Text>
                  <ActionButton
                    title={phase === 'stopped' ? 'Reanudar viaje' : 'Reportar parada'}
                    icon={phase === 'stopped' ? Play : Pause}
                    disabled={
                      !simulation.connected || simulation.pending || phase === 'arrived' || sos
                    }
                    onPress={() => {
                      if (phase === 'stopped') {
                        void event({ type: 'resume' }).then((ok) => {
                          if (ok) setToast('Viaje reanudado.');
                        });
                      } else setDialog('stop');
                    }}
                  />
                  <ActionButton
                    title={phase === 'arrived' ? 'Llegada registrada' : 'Llegada a destino'}
                    icon={phase === 'arrived' ? CheckCheck : Flag}
                    filled
                    disabled={
                      !simulation.connected || simulation.pending || phase === 'arrived' || sos
                    }
                    onPress={() => setDialog('arrival')}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showTools }}
                    onPress={() => setShowTools(!showTools)}
                    style={{ padding: 12, marginTop: 12 }}
                  >
                    <Text style={{ color: c.muted, fontSize: 12 }}>
                      {showTools ? 'Ocultar herramientas de demo' : 'Herramientas de demo'}
                    </Text>
                  </Pressable>
                  {showTools && (
                    <View style={s.demoCard}>
                      <View style={s.spaceBetween}>
                        <Text style={s.demoTitle}>Simular conectividad</Text>
                        <Text style={s.demoTag}>DEMO</Text>
                      </View>
                      <View style={s.networkOptions}>
                        {(
                          [
                            { key: 'lte', title: 'LTE', icon: Signal },
                            { key: 'lora', title: 'LoRa', icon: Radio },
                            { key: 'offline', title: 'Offline', icon: WifiOff },
                          ] as const
                        ).map((option) => (
                          <Pressable
                            key={option.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: network === option.key }}
                            accessibilityLabel={`Simular ${option.title}`}
                            disabled={!simulation.connected || simulation.pending}
                            onPress={() => {
                              void event({ type: 'network', network: option.key });
                            }}
                            style={[
                              s.networkOption,
                              network === option.key && s.networkOptionActive,
                            ]}
                          >
                            <option.icon
                              size={16}
                              color={network === option.key ? c.green : c.muted}
                            />
                            <Text
                              style={[
                                s.networkOptionText,
                                network === option.key && { color: c.green },
                              ]}
                            >
                              {option.title}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  )}
                  <View style={s.security}>
                    <ShieldCheck size={14} color={c.muted} />
                    <Text style={s.securityText}>Unidad {vehicle.id} · Centro de operaciones</Text>
                  </View>
                </>
              )}
              {tab === 'activity' && (
                <>
                  <Text style={s.eyebrow}>REGISTRO DEL VIAJE</Text>
                  <Text style={s.screenTitle}>Mi actividad</Text>
                  <Text style={s.subtitle}>Paradas, conectividad y alertas reportadas.</Text>
                  <View style={[s.card, { paddingHorizontal: 17 }]}>
                    {events.map((item, index) => {
                      const Icon =
                        item.type === 'danger' ? Siren : item.type === 'warning' ? Radio : Check;
                      const color =
                        item.type === 'danger'
                          ? c.red
                          : item.type === 'warning'
                            ? c.amber
                            : c.green;
                      return (
                        <View
                          key={item.id}
                          style={[
                            s.eventRow,
                            index === events.length - 1 && { borderBottomWidth: 0 },
                          ]}
                        >
                          <View
                            style={[
                              s.eventIcon,
                              {
                                backgroundColor:
                                  item.type === 'danger'
                                    ? c.redLight
                                    : item.type === 'warning'
                                      ? c.amberLight
                                      : c.greenLight,
                              },
                            ]}
                          >
                            <Icon size={19} color={color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.eventTitle}>{item.title}</Text>
                            <Text style={s.eventDetail}>{item.detail}</Text>
                            <Text style={s.eventTime}>
                              {item.time} · {item.vehicle}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <Text style={s.localNote}>
                    Actividad compartida con el gerente. Los eventos emitidos sin señal se entregan
                    al reconectar. Las redes y las alertas son simuladas.
                  </Text>
                </>
              )}
              {tab === 'profile' && (
                <>
                  <View style={s.profileHeading}>
                    <View style={[s.avatar, s.profileAvatar]}>
                      <Text style={[s.avatarText, { fontSize: 23 }]}>{vehicle.initials}</Text>
                    </View>
                    <Text style={s.screenTitle}>{vehicle.driver}</Text>
                    <Text style={s.subtitle}>Conductor · {defaultSettings.name}</Text>
                    <Text style={s.employeeId}>
                      {driverId === 'TF-001' ? driverDetails.employeeId : driverId}
                    </Text>
                  </View>
                  <ProfileCard title="Licencia de conducir" icon={IdCard}>
                    <Detail
                      label="Número"
                      value={driverId === 'TF-001' ? driverDetails.license : 'Sin registrar'}
                    />
                    <Detail
                      label="Categoría"
                      value={driverId === 'TF-001' ? driverDetails.category : 'Sin registrar'}
                    />
                    <Detail
                      label="Vigente hasta"
                      value={driverId === 'TF-001' ? driverDetails.validUntil : 'Sin registrar'}
                    />
                  </ProfileCard>
                  <ProfileCard title="Vehículo asignado" icon={Truck}>
                    <Text style={s.profileStrong}>
                      {vehicle.id} · {vehicle.plate}
                    </Text>
                    <Text style={s.subtitle}>{vehicle.model}</Text>
                  </ProfileCard>
                  <ProfileCard title="Datos de contacto" icon={UserRound}>
                    {profileLoading ? (
                      <ActivityIndicator color={c.green} accessibilityLabel="Cargando perfil" />
                    ) : (
                      <PhoneForm phone={phone} saving={profileSaving} onSave={savePhone} />
                    )}
                  </ProfileCard>
                </>
              )}
            </ScrollView>
          )}
        </KeyboardAvoidingView>
        <View style={s.dock}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={sos ? 'SOS de demostración registrado' : 'SOS necesito ayuda'}
            accessibilityState={{ disabled: sos }}
            disabled={!simulation.connected || simulation.pending || sos}
            onPress={() => setDialog('sos')}
            style={({ pressed }) => [
              s.sosButton,
              pressed && { opacity: 0.85 },
              sos && { backgroundColor: '#b8594e' },
            ]}
          >
            <Siren size={25} color="white" />
            <View style={{ flex: 1 }}>
              <Text style={s.sosTitle}>
                {sos ? 'SOS de demostración registrado' : 'SOS · Necesito ayuda'}
              </Text>
              <Text style={s.sosDetail}>
                {sos ? 'Revisa el registro en Mi actividad' : 'Registrar una alerta simulada'}
              </Text>
            </View>
            {sos ? <Check size={21} color="white" /> : <ArrowRight size={21} color="white" />}
          </Pressable>
        </View>
        <View style={s.tabBar}>
          {(
            [
              { key: 'trip', title: 'Mi viaje', icon: Navigation },
              { key: 'map', title: 'Mapa', icon: MapIcon },
              { key: 'activity', title: 'Actividad', icon: History },
              { key: 'chat', title: 'Chat', icon: MessageCircle },
              { key: 'profile', title: 'Mi perfil', icon: UserRound },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={item.title}
              accessibilityState={{ selected: tab === item.key }}
              onPress={() => changeTab(item.key)}
              style={[s.tab, tab === item.key && s.activeTab]}
            >
              <item.icon size={21} color={tab === item.key ? c.green : '#a0aa99'} />
              <Text style={[s.tabText, tab === item.key && { color: c.green, fontWeight: '700' }]}>
                {item.title}
                {item.key === 'chat' && notices.unread ? ` (${notices.unread})` : ''}
              </Text>
            </Pressable>
          ))}
        </View>
        {!!toast && (
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            onPress={() => setToast('')}
            style={s.toast}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.toastText}>{toast}</Text>
            </View>
            <X size={16} color={c.muted} />
          </Pressable>
        )}
        <Modal
          visible={dialog !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setDialog(null)}
        >
          <View style={s.modalBackdrop}>
            <View accessibilityViewIsModal style={s.modal}>
              <View style={s.spaceBetween}>
                <Text accessibilityRole="header" style={s.modalTitle}>
                  {dialog === 'sos'
                    ? '¿Necesitas ayuda?'
                    : dialog === 'arrival'
                      ? 'Confirmar llegada'
                      : dialog === 'reset'
                        ? 'Reiniciar demostración'
                        : dialog === 'help'
                          ? 'Tu ruta, acompañada.'
                          : 'Reportar parada'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar diálogo"
                  onPress={() => setDialog(null)}
                  style={s.iconButton}
                >
                  <X size={21} color={c.muted} />
                </Pressable>
              </View>
              <Text style={s.modalDescription}>
                {dialog === 'sos'
                  ? 'Se registrará un SOS simulado para este vehículo en la sesión compartida. Si está Offline, quedará pendiente hasta reconectarse. No contacta a servicios de emergencia.'
                  : dialog === 'arrival'
                    ? `Se completará el viaje a ${vehicle.destination} y se registrará la llegada en tu actividad.`
                    : dialog === 'reset'
                      ? 'Se reiniciarán los viajes y eventos de los seis vehículos para todos los dispositivos conectados. Tu teléfono guardado se conserva.'
                      : dialog === 'help'
                        ? 'Reporta tus paradas, confirma la llegada y consulta tus datos en Mi perfil. Prueba LTE, LoRa u Offline desde el viaje. Todos los recorridos y avisos son simulados.'
                        : 'Selecciona el motivo de la parada para registrarlo en tu actividad.'}
              </Text>
              {dialog === 'stop' && (
                <View style={s.reasons}>
                  {reasons.map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: reason === item }}
                      onPress={() => setReason(item)}
                      style={[s.reason, reason === item && s.reasonActive]}
                    >
                      <Text style={s.reasonText}>{item}</Text>
                      {reason === item && <Check size={18} color={c.green} />}
                    </Pressable>
                  ))}
                  <Text style={s.inputLabel}>Justificación</Text>
                  <TextInput
                    accessibilityLabel="Justificación de la parada"
                    placeholder="Explica brevemente la parada"
                    multiline
                    maxLength={400}
                    value={justification}
                    onChangeText={setJustification}
                    style={[s.input, { minHeight: 75, textAlignVertical: 'top' }]}
                  />
                </View>
              )}
              <View style={s.modalActions}>
                {dialog !== 'help' && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDialog(null)}
                    style={s.cancelButton}
                  >
                    <Text style={s.cancelText}>Cancelar</Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={dialog === 'help' ? () => setDialog(null) : confirm}
                  disabled={
                    simulation.pending || (dialog === 'stop' && justification.trim().length < 5)
                  }
                  style={[s.confirmButton, dialog === 'sos' && { backgroundColor: c.red }]}
                >
                  <Text style={s.confirmText}>
                    {dialog === 'help'
                      ? 'Entendido'
                      : dialog === 'sos'
                        ? 'Registrar SOS'
                        : dialog === 'reset'
                          ? 'Reiniciar'
                          : 'Confirmar'}
                  </Text>
                  <ChevronRight size={17} color="white" />
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

function PhoneForm({
  phone,
  saving,
  onSave,
}: {
  phone: string;
  saving: boolean;
  onSave: (phone: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(phone);
  const [error, setError] = useState('');
  useEffect(() => {
    setDraft(phone);
  }, [phone]);
  const dirty = draft.trim() !== phone;
  function save() {
    if (!/^[+0-9 ()-]{7,25}$/.test(draft.trim()) || draft.replace(/\D/g, '').length < 7) {
      setError('Ingresa un teléfono válido de al menos 7 dígitos.');
      return;
    }
    setError('');
    void onSave(draft.trim());
  }
  return (
    <>
      <Text style={s.inputLabel}>Mi teléfono</Text>
      <TextInput
        accessibilityLabel="Mi teléfono"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={25}
        editable={!saving}
        value={draft}
        onChangeText={(value) => {
          setDraft(value);
          setError('');
        }}
        style={[s.input, !!error && { borderColor: c.red }]}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={s.inputError}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !dirty || saving }}
        disabled={!dirty || saving}
        onPress={save}
        style={[s.saveButton, (!dirty || saving) && { opacity: 0.45 }]}
      >
        {saving ? (
          <ActivityIndicator color="white" size="small" />
        ) : (
          <Check size={18} color="white" />
        )}
        <Text style={s.confirmText}>{saving ? 'Guardando...' : 'Guardar perfil'}</Text>
      </Pressable>
    </>
  );
}
function ActionButton({
  title,
  icon: Icon,
  onPress,
  filled,
  disabled,
}: {
  title: string;
  icon: LucideIcon;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        filled && { backgroundColor: '#e9f0e2', borderColor: '#dce6d3' },
        disabled && { opacity: 0.45 },
        pressed && { backgroundColor: '#e0ead7' },
      ]}
    >
      <Icon size={22} color={c.green} />
      <Text style={s.actionText}>{title}</Text>
      <ArrowRight size={18} color="#8da17d" />
    </Pressable>
  );
}
function ProfileCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <View style={s.profileCard}>
      <View style={s.profileCardTitle}>
        <Icon size={19} color="#839a71" />
        <Text style={s.profileCardText}>{title}</Text>
      </View>
      {children}
    </View>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.spaceBetween, { marginTop: 14, gap: 12 }]}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue}>{value}</Text>
    </View>
  );
}
