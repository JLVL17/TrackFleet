import { createElement, useEffect, useRef } from 'react';
import { expireSession, getSessionToken } from '../../src/data/authApi';
import { View } from 'react-native';

export default function SimulationMap({
  uri,
  title = 'Mapa de simulación TrackFleet',
}: {
  uri: string;
  title?: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const origin = new URL(uri).origin;
  const sendSession = () =>
    frame.current?.contentWindow?.postMessage(
      { type: 'trackfleet:session', token: getSessionToken() },
      origin,
    );
  useEffect(() => {
    const ready = (event: MessageEvent) => {
      if (
        event.source === frame.current?.contentWindow &&
        event.origin === origin &&
        event.data?.type === 'trackfleet:ready'
      )
        sendSession();
      if (
        event.source === frame.current?.contentWindow &&
        event.origin === origin &&
        event.data?.type === 'trackfleet:session-expired'
      )
        expireSession();
    };
    window.addEventListener('message', ready);
    return () => window.removeEventListener('message', ready);
  }, [uri]);
  return (
    <View style={{ flex: 1, minHeight: 230 }}>
      {createElement('iframe', {
        src: uri,
        ref: frame,
        onLoad: sendSession,
        title,
        style: { border: 0, height: '100%', width: '100%', flex: 1, minHeight: 230 },
      })}
    </View>
  );
}
