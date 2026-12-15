import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, Send, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../data/authApi';
import {
  assistantName,
  assistantSuggestions,
  driverSuggestions,
  wantsAssistantAnalysis,
} from '../data/fleetAssistant';
import { simulationUrl } from '../hooks/useSimulation';
import { useAccount } from './Account';

export default function FloatingAssistant({
  connected,
  defaultOpen = false,
}: {
  connected: boolean;
  defaultOpen?: boolean;
}) {
  const { user } = useAccount();
  const [open, setOpen] = useState(defaultOpen),
    [question, setQuestion] = useState(''),
    [error, setError] = useState('');
  const [messages, setMessages] = useState<
    {
      id: number;
      question: string;
      answer: string;
      at: number;
      mode?: string;
      notice?: string;
      pending?: boolean;
      analysis?: boolean;
    }[]
  >([]);
  const nextMessage = useRef(0);
  const pending = messages.some((m) => m.pending);
  const analysisPending = messages.some((m) => m.pending && m.analysis);
  const context = useRef(''),
    bottom = useRef<HTMLDivElement>(null),
    launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, pending, open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcher.current?.focus();
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  async function ask(text: string) {
    if (!connected || !text.trim()) return;
    const analysis = wantsAssistantAnalysis(text);
    if (analysis && analysisPending) {
      setError(
        'Ya hay un análisis en curso. Mientras tanto, puedes consultar SOS, flota o una unidad.',
      );
      return;
    }
    const id = ++nextMessage.current;
    const requestContext = context.current;
    const vehicleId = text.match(/tf[-\s]?(\d{3})/i);
    if (vehicleId) context.current = `TF-${vehicleId[1]}`;
    if (text === question) setQuestion('');
    setMessages((old) => [
      ...old.slice(-29),
      { id, question: text, answer: '', at: Date.now(), pending: true, analysis },
    ]);
    setError('');
    try {
      const result = await apiRequest<{
        answer: string;
        receivedAt: number;
        mode: string;
        notice?: string;
      }>(simulationUrl, '/api/assistant', 'POST', {
        question: text.trim(),
        context: requestContext,
      });
      setMessages((old) =>
        old.map((m) =>
          m.id !== id
            ? m
            : {
                ...m,
                answer: result.answer,
                at: result.receivedAt,
                mode: result.mode,
                notice: result.notice,
                pending: false,
              },
        ),
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : 'No se pudo consultar';
      setMessages((old) =>
        old.map((m) =>
          m.id !== id ? m : { ...m, answer: message, pending: false, mode: 'error' },
        ),
      );
    }
  }
  return (
    <div className="floating-assistant">
      {open && (
        <section
          className="assistant-window"
          role="dialog"
          aria-label={`${assistantName}, asistente TrackFleet`}
        >
          <header>
            <span className="assistant-symbol">
              <Bot size={24} />
            </span>
            <div>
              <strong>{assistantName}</strong>
              <small>
                <i className={connected ? 'live-dot' : 'disconnected-dot'} />
                {connected ? 'Conectado a tu operación' : 'Sin conexión'}
              </small>
            </div>
            <button
              className="icon-button"
              disabled={pending}
              aria-label="Limpiar conversación del asistente"
              onClick={() => {
                setMessages([]);
                context.current = '';
              }}
            >
              <Trash2 size={16} />
            </button>
            <button
              className="icon-button"
              aria-label="Minimizar asistente"
              onClick={() => {
                setOpen(false);
                launcher.current?.focus();
              }}
            >
              <ChevronDown size={20} />
            </button>
          </header>
          <div className="assistant-privacy">
            <ShieldCheck size={14} />
            {user.role === 'driver'
              ? 'Privado · Sólo tu unidad y tu viaje'
              : 'Consultas operativas · Acceso de administrador'}
          </div>
          <div className="copilot-messages" role="log" aria-live="polite">
            {!messages.length && (
              <div className="copilot-welcome">
                <Sparkles size={27} />
                <h3>Hola, {user.name.split(' ')[0]} 👋</h3>
                <p>
                  {user.role === 'driver'
                    ? 'Consulta tu ruta, tu conexión o cómo registrar una parada.'
                    : 'Pregunta por tu flota, revisa prioridades y encuentra una unidad.'}
                </p>
                <small>
                  Soy {assistantName}, tu pequeño copiloto. Puedes saludarme o preguntarme por
                  TrackFleet. Las consultas operativas usan los datos permitidos de tu cuenta.
                </small>
              </div>
            )}
            {messages.map((m) => (
              <div className="copilot-exchange" key={m.id}>
                <p className="copilot-question">{m.question}</p>
                {m.pending ? (
                  <p className="copilot-thinking" role="status">
                    <span className="thinking-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    {m.analysis
                      ? 'Preparando análisis de IA (máximo 30 s). Puedes seguir consultando datos rápidos.'
                      : 'Consultando datos de TrackFleet…'}
                  </p>
                ) : (
                  <>
                    <div className="copilot-answer">
                      <Bot size={17} />
                      <p>{m.answer}</p>
                    </div>
                    <time>
                      {m.mode === 'generative'
                        ? 'Datos de TrackFleet + análisis de IA · '
                        : m.mode === 'social' || m.mode === 'direct'
                          ? 'Respuesta rápida · '
                          : m.mode === 'error'
                            ? 'No se pudo consultar · '
                            : 'Datos de TrackFleet · '}
                      {new Date(m.at).toLocaleTimeString('es-BO', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'America/La_Paz',
                      })}
                    </time>
                    {m.notice && <small className="copilot-mode-notice">{m.notice}</small>}
                  </>
                )}
              </div>
            ))}
            <div ref={bottom} />
          </div>
          <div className="copilot-suggestions">
            {(user.role === 'driver' ? driverSuggestions : assistantSuggestions)
              .slice(0, 4)
              .map((s) => (
                <button disabled={!connected} key={s} onClick={() => void ask(s)}>
                  {s}
                </button>
              ))}
          </div>
          <small className="copilot-routing-hint">
            Datos al instante. Para pedir IA, escribe «Analiza…» o «Explica…».
          </small>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <input
              autoFocus
              aria-label={`Pregunta a ${assistantName}`}
              placeholder={connected ? 'Saluda o escribe tu consulta…' : 'Coordinador desconectado'}
              maxLength={500}
              disabled={!connected}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button
              className="primary-button"
              aria-label="Enviar consulta"
              disabled={
                !connected ||
                !question.trim() ||
                (analysisPending && wantsAssistantAnalysis(question))
              }
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      )}
      <button
        ref={launcher}
        className={`assistant-launcher ${open ? 'opened' : ''}`}
        aria-label={
          open ? `Cerrar ${assistantName}` : `Abrir ${assistantName}, asistente TrackFleet`
        }
        title={assistantName}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Bot size={25} />
        <span>{assistantName}</span>
        <i />
      </button>
    </div>
  );
}
