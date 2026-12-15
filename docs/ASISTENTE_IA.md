# Camioncito · Copiloto generativo y preferencias de interfaz

El bot se llama **Camioncito**. Los saludos, SOS pendientes, resumen de flota, unidades sin señal, paradas, ubicación, viaje, velocidad, cantidades y ayuda de uso responden directamente desde el servidor, sin invocar Ollama. Se identifican como «Respuesta rápida». No se cachean datos operativos: cada consulta usa la sesión actual y los permisos de la cuenta.

Sólo se solicita IA al pedir expresamente «Analiza…», «Explica…», «Interpreta…», «Recomienda…» o una explicación «por qué…» dentro de TrackFleet. Por ejemplo, «Analiza las prioridades de mi flota». La respuesta conserva los datos verificados del sistema y añade una sección separada «Análisis de IA». Los permisos y el alcance se validan antes de llamar al modelo; un saludo mezclado con una consulta conserva esas validaciones.

El chat muestra la pregunta inmediatamente. Las respuestas llegan a su propia burbuja y conservan el orden de envío. Mientras espera un análisis, se pueden enviar consultas rápidas y usar los botones de sugerencias; sólo se admite un análisis simultáneo. La fecha de cada respuesta corresponde a los datos consultados.

Las respuestas generativas se solicitan en un máximo de 60 palabras y tres frases, empezando por los datos pedidos. Si Ollama indica que alcanzó el límite de tokens, se muestra el resumen completo por reglas con una explicación en lugar de entregar una respuesta cortada.

El copiloto original utiliza expresiones regulares e intenciones con respuestas predefinidas (`fleetAnswer`): es un chatbot por reglas, no IA generativa. Ahora el coordinador integra Ollama mediante POST `/api/chat`, con `stream: false` y lectura de `message.content`, conforme a la [API oficial](https://docs.ollama.com/api/chat).

## Ejecución local

En este equipo ya existe Ollama y el modelo `llama3.2:latest`. Mantener Ollama abierto y reiniciar `npm run demo` permite usarlo. En otro equipo, instalar [Ollama](https://ollama.com/) y ejecutar `ollama pull llama3.2` una vez.

Los parámetros se configuran como variables de entorno del proceso Node. Ejemplo en PowerShell antes de iniciar la demo:

```powershell
$env:TRACKFLEET_AI_MODEL = 'llama3.2:latest'
$env:TRACKFLEET_AI_TEMPERATURE = '0.2'
$env:TRACKFLEET_AI_MAX_TOKENS = '192'
$env:TRACKFLEET_AI_TIMEOUT_MS = '25000'
npm run demo
```

El servidor Node no carga `.env` automáticamente. Las opciones completas están en `.env.example`. `TRACKFLEET_AI_ENABLED=false` desactiva la generación. La URL predeterminada es `http://127.0.0.1:11434`. Usar una URL remota envía a ese destino los datos autorizados de la consulta.

El modelo local había tardado entre 42 y 150 segundos en pruebas anteriores; por eso las consultas puntuales ya no lo utilizan. El análisis opcional tiene un límite predeterminado de 25 segundos y un máximo configurable de 30 segundos. Si se agota, se entregan los datos del sistema y se informa que el análisis tardó demasiado. Se usan dos hilos de CPU y un contexto de 2048 tokens. No se necesita una clave API para Ollama local.

## Alcance y límites

El servidor autentica la cuenta y filtra los datos antes de enviarlos al modelo. El conductor recibe exclusivamente su unidad, eventos y SOS permitidos; nunca se envían credenciales, conversaciones privadas, posiciones internas no reportadas ni eventos pendientes de sincronización. El contexto conversacional sólo acepta una unidad autorizada. Las instrucciones limitan las respuestas al proyecto y a consultas de lectura. La temperatura está limitada a 0–1 y la salida a 64–1000 tokens. Sólo se procesa una generación simultánea para evitar saturar el equipo.

Si Ollama falla, tarda demasiado o está ocupado, se responde con los datos del sistema y se informa en la conversación. Las respuestas distinguen «Respuesta rápida», «Datos de TrackFleet + análisis de IA» y el respaldo con su motivo. Las restricciones del prompt orientan al modelo, pero no garantizan exactitud: el análisis generado puede equivocarse. Los datos directos no son reescritos por el modelo. Los permisos y la ausencia de herramientas de escritura se aplican en el servidor.

No se transmite historial libre al modelo: las preguntas de seguimiento conservan únicamente la última unidad mencionada. Los datos operativos siguen siendo simulados. No hay entrenamiento ni ajuste de pesos; el modelo recibe instrucciones y contexto del proyecto en cada consulta.

## Interfaz web

El botón de sol/luna en la barra superior alterna entre claro y oscuro. La preferencia se guarda en el navegador; en la primera visita se usa el tema del sistema. El menú de escritorio muestra una columna de iconos y se amplía al pasar el puntero o darle foco con teclado. El botón de pin permite mantenerlo abierto. En móvil se conserva el menú con botón y fondo de cierre. El copiloto saluda por nombre, presenta sugerencias y anima el estado de consulta; respeta la preferencia de reducir movimiento.
