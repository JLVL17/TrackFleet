import { useCallback, useEffect, useRef, useState } from 'react';
import { communicationsRequest, newMessageId } from '../data/communicationsApi';
import type { ChatMessage, ChatRole, ChatThread } from '../data/communicationsApi';

export function useInbox(base: string, role: ChatRole, vehicleId?: string) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setThreads([]);
    async function poll() {
      try {
        const next = await communicationsRequest<ChatThread[]>(
          base,
          role,
          vehicleId,
          '/api/chat/threads',
        );
        if (active) {
          setThreads(next);
          setError('');
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Chat sin conexión');
      } finally {
        if (active) timer = setTimeout(poll, 1500);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [base, role, vehicleId]);
  return { threads, error, unread: threads.reduce((sum, t) => sum + t.unread, 0) };
}
export function useConversation(base: string, role: ChatRole, vehicleId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const retry = useRef({ vehicleId: '', text: '', id: '' });
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setMessages([]);
    setError('');
    async function poll() {
      try {
        const next = await communicationsRequest<ChatMessage[]>(
          base,
          role,
          role === 'driver' ? vehicleId : undefined,
          `/api/chat?vehicleId=${encodeURIComponent(vehicleId)}`,
        );
        if (!active) return;
        setMessages(next);
        setError('');
        const ids = next.filter((m) => m.sender !== role && !m.readAt).map((m) => m.id);
        if (ids.length && document.visibilityState === 'visible' && document.hasFocus())
          await communicationsRequest(
            base,
            role,
            role === 'driver' ? vehicleId : undefined,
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
      clearTimeout(timer);
    };
  }, [base, role, vehicleId]);
  const send = useCallback(
    async (text: string) => {
      if (sending) return false;
      setSending(true);
      setError('');
      if (retry.current.text !== text || retry.current.vehicleId !== vehicleId)
        retry.current = { text, vehicleId, id: newMessageId() };
      try {
        const message = await communicationsRequest<ChatMessage>(
          base,
          role,
          role === 'driver' ? vehicleId : undefined,
          '/api/chat',
          'POST',
          { vehicleId, text, clientId: retry.current.id },
        );
        setMessages((old) => (old.some((m) => m.id === message.id) ? old : [...old, message]));
        retry.current = { vehicleId: '', text: '', id: '' };
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo enviar');
        return false;
      } finally {
        setSending(false);
      }
    },
    [base, role, vehicleId, sending],
  );
  return { messages, error, sending, send };
}
