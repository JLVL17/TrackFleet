import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Send } from 'lucide-react-native';
import type { ChatMessage } from '../../src/data/communicationsApi';
import { communicationsRequest, newMessageId } from '../../src/data/communicationsApi';
import { simulationUrl } from './useSimulation';
import { colors as c } from './theme';

export default function DriverChat({ vehicleId }: { vehicleId: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const retry = useRef({ text: '', id: '' });
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const data = await communicationsRequest<ChatMessage[]>(
          simulationUrl,
          'driver',
          vehicleId,
          `/api/chat?vehicleId=${encodeURIComponent(vehicleId)}`,
        );
        if (!active) return;
        setMessages(data);
        setError('');
        const ids = data.filter((m) => m.sender === 'admin' && !m.readAt).map((m) => m.id);
        if (ids.length && AppState.currentState === 'active')
          await communicationsRequest(
            simulationUrl,
            'driver',
            vehicleId,
            '/api/chat/read',
            'POST',
            { vehicleId, ids },
          );
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Chat sin conexión');
      } finally {
        if (active) timer = setTimeout(poll, 1200);
      }
    }
    void poll();
    return () => {
      active = false;
      alive.current = false;
      clearTimeout(timer);
    };
  }, [vehicleId]);
  async function send() {
    if (sending || !draft.trim()) return;
    setSending(true);
    setError('');
    if (retry.current.text !== draft) retry.current = { text: draft, id: newMessageId() };
    try {
      const message = await communicationsRequest<ChatMessage>(
        simulationUrl,
        'driver',
        vehicleId,
        '/api/chat',
        'POST',
        { vehicleId, text: draft, clientId: retry.current.id },
      );
      if (!alive.current) return;
      setMessages((old) => (old.some((m) => m.id === message.id) ? old : [...old, message]));
      setDraft('');
      retry.current = { text: '', id: '' };
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'No se pudo enviar');
    } finally {
      if (alive.current) setSending(false);
    }
  }
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Centro de operaciones</Text>
        <Text style={styles.caption}>Chat · {vehicleId}</Text>
      </View>
      <ScrollView
        ref={list}
        style={{ flex: 1 }}
        contentContainerStyle={styles.list}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
      >
        {!messages.length && (
          <Text style={styles.empty}>Inicia la conversación con administración.</Text>
        )}
        {messages.map((m) => (
          <View key={m.id} style={[styles.message, m.sender === 'driver' && styles.own]}>
            <Text style={styles.text}>{m.text}</Text>
            <Text style={styles.time}>
              {new Date(m.createdAt).toLocaleTimeString('es-BO', {
                timeZone: 'America/La_Paz',
                hour: '2-digit',
                minute: '2-digit',
              })}
              {m.sender === 'driver' ? (m.readAt ? ' · Leído' : ' · Enviado') : ''}
            </Text>
          </View>
        ))}
      </ScrollView>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <View style={styles.composer}>
        <TextInput
          accessibilityLabel="Escribir mensaje"
          placeholder="Escribe un mensaje…"
          multiline
          maxLength={2000}
          editable={!sending}
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar mensaje"
          disabled={sending || !draft.trim()}
          style={[styles.send, (sending || !draft.trim()) && { opacity: 0.4 }]}
          onPress={() => void send()}
        >
          <Send size={21} color="white" />
        </Pressable>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 300 },
  header: { padding: 18, borderBottomWidth: 1, borderColor: c.border, backgroundColor: 'white' },
  title: { color: c.ink, fontSize: 18, fontWeight: '700' },
  caption: { color: c.muted, marginTop: 5, fontSize: 12 },
  list: { padding: 16, gap: 12, flexGrow: 1 },
  message: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    padding: 13,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
  },
  own: { alignSelf: 'flex-end', backgroundColor: c.greenLight },
  text: { color: c.ink, fontSize: 15, lineHeight: 22 },
  time: { color: c.muted, fontSize: 10, textAlign: 'right', marginTop: 5 },
  empty: { color: c.muted, textAlign: 'center', padding: 25 },
  composer: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    backgroundColor: 'white',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 9,
    padding: 12,
    maxHeight: 110,
    color: c.ink,
  },
  send: { padding: 14, backgroundColor: c.green, borderRadius: 9 },
  error: { color: c.red, padding: 12, fontSize: 12 },
});
