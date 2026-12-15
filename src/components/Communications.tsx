import { useEffect, useRef, useState } from 'react';
import { Bot, CheckCheck, MessageCircle, Send } from 'lucide-react';
import type { SimVehicle } from '../data/simulation';
import type { ChatRole } from '../data/communicationsApi';
import { communicationsRequest } from '../data/communicationsApi';
import { assistantName, assistantSuggestions } from '../data/fleetAssistant';
import { useConversation, useInbox } from '../hooks/useCommunications';
import { simulationUrl } from '../hooks/useSimulation';

const time = (value: number) =>
  new Intl.DateTimeFormat('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/La_Paz',
  }).format(value);
export function ChatPage({
  vehicles,
  role = 'admin',
  vehicleId,
}: {
  vehicles: SimVehicle[];
  role?: ChatRole;
  vehicleId?: string;
}) {
  const [selected, setSelected] = useState(vehicleId ?? vehicles[0]?.id ?? '');
  const inbox = useInbox(simulationUrl, role, vehicleId);
  const [query, setQuery] = useState('');
  const contacts = vehicles.filter((v) =>
    `${v.driver} ${v.id} ${v.plate}`.toLowerCase().includes(query.toLowerCase()),
  );
  const vehicle = vehicles.find((v) => v.id === selected) ?? vehicles[0];
  useEffect(() => {
    if (vehicle && vehicle.id !== selected) setSelected(vehicle.id);
  }, [vehicle, selected]);
  if (!vehicle)
    return <div className="empty-state">No hay unidades disponibles para conversar.</div>;
  return (
    <section className="communications-page">
      <div className="page-heading">
        <div>
          <h1>
            <MessageCircle size={24} /> Chat interno
          </h1>
          <p>Una conversación por conductor.</p>
        </div>
      </div>
      {inbox.error && (
        <p className="inline-error" role="alert">
          {inbox.error}
        </p>
      )}
      <div className={`chat-layout ${role === 'driver' ? 'single-chat' : ''}`}>
        {role === 'admin' && (
          <aside className="chat-contacts" aria-label="Conductores">
            <label className="chat-contact-search">
              <input
                aria-label="Buscar conversación"
                placeholder="Buscar conductor o unidad…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="chat-mobile-select">
              Conductor
              <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                {contacts.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.driver} · {v.id}
                    {inbox.threads.find((t) => t.vehicleId === v.id)?.unread
                      ? ' · Nuevo mensaje'
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="chat-contact-list">
              {contacts.map((v) => {
                const thread = inbox.threads.find((t) => t.vehicleId === v.id);
                return (
                  <button
                    key={v.id}
                    className={selected === v.id ? 'active' : ''}
                    onClick={() => setSelected(v.id)}
                  >
                    <span className="avatar">{v.initials}</span>
                    <span>
                      <strong>{v.driver}</strong>
                      <small>
                        {v.id} · {thread?.last?.text.slice(0, 45) || 'Sin mensajes'}
                      </small>
                    </span>
                    {!!thread?.unread && <b className="unread-count">{thread.unread}</b>}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
        <Conversation
          key={`${role}:${selected}`}
          role={role}
          vehicleId={vehicle.id}
          title={role === 'admin' ? `${vehicle.driver} · ${vehicle.id}` : 'Centro de operaciones'}
        />
      </div>
    </section>
  );
}
function Conversation({
  role,
  vehicleId,
  title,
}: {
  role: ChatRole;
  vehicleId: string;
  title: string;
}) {
  const chat = useConversation(simulationUrl, role, vehicleId);
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [chat.messages.length]);
  return (
    <div className="conversation">
      <header>
        <strong>{title}</strong>
        <small>Conversación privada con la cuenta asignada</small>
      </header>
      <div className="message-list" role="log" aria-label="Mensajes" aria-live="polite">
        {!chat.messages.length && (
          <div className="chat-empty">
            <MessageCircle size={30} />
            <p>Inicia la conversación</p>
          </div>
        )}
        {chat.messages.map((m) => (
          <article key={m.id} className={`message ${m.sender === role ? 'own' : ''}`}>
            <p>{m.text}</p>
            <small>
              {time(m.createdAt)}{' '}
              {m.sender === role && (
                <>
                  <CheckCheck size={13} />
                  {m.readAt ? 'Leído' : 'Enviado'}
                </>
              )}
            </small>
          </article>
        ))}
        <div ref={end} />
      </div>
      {chat.error && (
        <p className="inline-error" role="alert">
          {chat.error}
        </p>
      )}
      <form
        className="message-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void chat.send(draft).then((ok) => {
            if (ok) setDraft('');
          });
        }}
      >
        <textarea
          aria-label="Escribir mensaje"
          placeholder="Escribe un mensaje…"
          maxLength={2000}
          rows={2}
          value={draft}
          disabled={chat.sending}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          className="primary-button"
          disabled={chat.sending || !draft.trim()}
          aria-label="Enviar mensaje"
        >
          <Send size={18} />
          <span>{chat.sending ? 'Enviando' : 'Enviar'}</span>
        </button>
      </form>
    </div>
  );
}
export function AssistantPage({ connected }: { connected: boolean }) {
  const [history, setHistory] = useState<
    { question: string; answer: string; at: number; revision: number }[]
  >([]);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function ask(text: string) {
    if (pending || !text.trim()) return;
    setPending(true);
    setError('');
    try {
      const result = await communicationsRequest<{
        answer: string;
        revision: number;
        receivedAt: number;
      }>(simulationUrl, 'admin', undefined, '/api/assistant', 'POST', { question: text });
      setHistory((old) => [
        ...old,
        { question: text, answer: result.answer, at: result.receivedAt, revision: result.revision },
      ]);
      setQuestion('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo consultar');
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="communications-page assistant-page">
      <div className="page-heading">
        <div>
          <h1>
            <Bot size={25} /> {assistantName} · Asistente de flota
          </h1>
          <p>Consulta la última información recibida.</p>
        </div>
      </div>
      <div className="assistant-suggestions">
        {assistantSuggestions.map((s) => (
          <button
            className="secondary-button"
            key={s}
            disabled={pending || !connected}
            onClick={() => void ask(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="assistant-history" role="log" aria-live="polite">
        {!history.length && (
          <div className="chat-empty">
            <Bot size={36} />
            <p>Consulta por unidad, conductor o matrícula.</p>
            <small>Resumen, SOS, paradas, rutas y conectividad.</small>
          </div>
        )}
        {history.map((item, i) => (
          <article className="assistant-answer" key={i}>
            <strong>{item.question}</strong>
            <p>{item.answer}</p>
            <small>
              Consultado a las {time(item.at)} · Revisión {item.revision}
            </small>
          </article>
        ))}
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {!connected && (
        <p className="inline-error">Conecta el coordinador para consultar datos actualizados.</p>
      )}
      <form
        className="message-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <input
          aria-label="Consulta al asistente"
          placeholder="¿Dónde está TF-001?"
          value={question}
          maxLength={500}
          disabled={pending}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button className="primary-button" disabled={!connected || pending || !question.trim()}>
          <Send size={18} />
          {pending ? 'Consultando…' : 'Consultar'}
        </button>
      </form>
    </section>
  );
}
