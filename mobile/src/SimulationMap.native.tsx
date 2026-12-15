import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { expireSession, getSessionToken } from '../../src/data/authApi';
import { nativeSessionScript } from '../../src/data/embeddedSession';

export default function SimulationMap({ uri }: { uri: string; title?: string }) {
  const [failed, setFailed] = useState(false),
    [key, setKey] = useState(0);
  const exporting = useRef(false);
  const webView = useRef<WebView<object>>(null);
  const sendSession = () =>
    webView.current?.injectJavaScript(nativeSessionScript(getSessionToken()));
  return (
    <View style={styles.container}>
      {failed ? (
        <View style={styles.error}>
          <Text style={styles.title}>Contenido no disponible</Text>
          <Text style={styles.description}>
            Mantén abierto npm run demo en la computadora y conecta el celular a la misma red Wi-Fi.
          </Text>
          <Pressable
            onPress={() => {
              setFailed(false);
              setKey(key + 1);
            }}
            style={styles.button}
          >
            <Text style={{ color: 'white' }}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <WebView<object>
          ref={webView}
          key={key}
          source={{ uri }}
          onLoadEnd={sendSession}
          onShouldStartLoadWithRequest={(request) =>
            request.url === 'about:blank' || new URL(request.url).origin === new URL(uri).origin
          }
          style={{ flex: 1 }}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator color="#39664b" style={StyleSheet.absoluteFill} />
          )}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
          allowsBackForwardNavigationGestures={false}
          javaScriptEnabled
          domStorageEnabled
          onMessage={(event) => {
            const { data, url } = event.nativeEvent;
            try {
              if (new URL(url).origin !== new URL(uri).origin || data.length > 1000000) return;
              const payload: unknown = JSON.parse(data);
              if (payload && typeof payload === 'object' && 'type' in payload) {
                if (payload.type === 'trackfleet:ready') {
                  sendSession();
                  return;
                }
                if (payload.type === 'trackfleet:session-expired') {
                  expireSession();
                  return;
                }
              }
              if (exporting.current) return;
              if (
                !payload ||
                typeof payload !== 'object' ||
                !('type' in payload) ||
                payload.type !== 'export-csv' ||
                !('content' in payload) ||
                typeof payload.content !== 'string'
              )
                return;
              const content = payload.content;
              exporting.current = true;
              void (async () => {
                if (!(await Sharing.isAvailableAsync()))
                  throw new Error('No hay opciones para compartir archivos en este dispositivo');
                const file = new File(Paths.cache, 'trackfleet-historial.csv');
                file.create({ overwrite: true });
                await file.write(content);
                await Sharing.shareAsync(file.uri, {
                  mimeType: 'text/csv',
                  UTI: 'public.comma-separated-values-text',
                  dialogTitle: 'Exportar historial',
                });
              })()
                .catch((error) => Alert.alert('No se pudo exportar', error.message))
                .finally(() => {
                  exporting.current = false;
                });
            } catch {
              /* Ignora mensajes ajenos al protocolo de exportación. */
            }
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 230 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25, gap: 13 },
  title: { color: '#39664b', fontSize: 17, fontWeight: '600' },
  description: { textAlign: 'center', lineHeight: 21, color: '#829476', fontSize: 12 },
  button: { backgroundColor: '#39664b', borderRadius: 7, padding: 13 },
});
