$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$src = (Resolve-Path '..\TRACKFLEET-INFORME INTEGRADOR II.docx').Path
$dst = Join-Path (Get-Location) 'TRACKFLEET_INFORME_INTEGRADOR_II_ACTUALIZADO.docx'
Copy-Item -LiteralPath $src -Destination $dst -Force
$zip = [IO.Compression.ZipFile]::Open($dst,[IO.Compression.ZipArchiveMode]::Update)
$entry = $zip.GetEntry('word/document.xml')
$reader = [IO.StreamReader]::new($entry.Open())
$xml = [xml]$reader.ReadToEnd()
$reader.Dispose()
$ns = [Xml.XmlNamespaceManager]::new($xml.NameTable)
$w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
$ns.AddNamespace('w',$w)
$p = $xml.SelectNodes('/w:document/w:body/w:p',$ns)
function Set-Para($node,[string]$value) {
  $texts = @($node.SelectNodes('.//w:t',$ns))
  if (!$texts.Count) { throw 'Empty paragraph' }
  $old = ($texts | ForEach-Object InnerText) -join ''
  # Keep label formatting when the first run carries a bold enumerated term.
  $label = $old.IndexOf(':')
  $newLabel = $value.IndexOf(':')
  if ($label -gt 0 -and $newLabel -gt 0 -and $old.StartsWith('- ') -and $value.StartsWith('- ') -and $texts.Count -gt 1) {
    $remaining = $label + 1
    $boundary = 0
    for($j=0; $j -lt $texts.Count; $j++) {
      $boundary += $texts[$j].InnerText.Length
      if($boundary -ge $remaining){break}
    }
    if($j+1 -lt $texts.Count -and $boundary -eq $remaining) {
      $texts[0].InnerText=$value.Substring(0,$newLabel+1)
      for($k=1;$k -le $j;$k++){$texts[$k].InnerText=''}
      $texts[$j+1].InnerText=$value.Substring($newLabel+1)
      for($k=$j+2;$k -lt $texts.Count;$k++){$texts[$k].InnerText=''}
      return
    }
  }
  $texts[0].InnerText=$value
  for($k=1;$k -lt $texts.Count;$k++){$texts[$k].InnerText=''}
}
$changes = @{
37='Esta dispersión tecnológica es el punto de partida del presente trabajo. Los administradores suelen recurrir a plataformas de rastreo, aplicaciones de mensajería y hojas de cálculo sin un flujo de información integrado. TrackFleet propone centralizar el seguimiento de vehículos, la gestión de viajes y la coordinación entre administradores y conductores. La versión beta cuenta con un panel web, una aplicación móvil y un módulo de consulta de surtidores cercanos a la ruta.'
44='A esta limitación se suma la necesidad de un rutaje especializado. Las aplicaciones para vehículos livianos pueden sugerir vías inadecuadas para el tonelaje o las dimensiones de un camión. Los protocolos de comunicación persistente, como WebSocket (Fette y Melnikov, 2011), y las redes LPWAN, como LoRaWAN, ofrecen alternativas para una futura integración de telemetría. En la beta se utilizan rutas cartográficas de referencia, sin validación específica para carga pesada.'
52='La falta de un control unificado sobre las flotas de transporte pesado genera tres deficiencias operativas. La primera es la pérdida de tiempo y recursos por rutas inadecuadas, demoras e información limitada sobre puntos de abastecimiento. La segunda es la dificultad para responder oportunamente a contingencias en carretera, especialmente en zonas sin cobertura. La tercera es la falta de trazabilidad de los viajes, que dificulta conocer el estado de la flota, sus paradas y su capacidad logística disponible.'
60='Desarrollar un sistema de información para la gestión de transporte pesado que integre el seguimiento de vehículos, la visualización de rutas, la consulta de puntos de abastecimiento y la coordinación operativa entre administradores y conductores.'
63='- Diseñar una arquitectura modular y un modelo de datos que permitan centralizar progresivamente la información de vehículos, conductores, rutas y eventos de viaje.'
64='- Desarrollar un panel administrativo que permita consultar la flota, los viajes, sus estados y los eventos registrados, con filtros y exportación del historial.'
65='- Implementar la visualización geográfica de vehículos y diseñar la integración futura de hardware GPS y conectividad híbrida LTE/LoRa.'
66='- Construir una aplicación móvil para el conductor que permita consultar el recorrido, registrar paradas y llegadas, emitir alertas SOS y gestionar su perfil.'
67='- Integrar la coordinación operativa entre el panel y la aplicación móvil mediante estados del viaje y alertas, y desarrollar una consulta de surtidores cercanos con filtros por distancia y combustible.'
68='- Evaluar la integración de las interfaces, el manejo de eventos ante pérdida de cobertura y la consulta de surtidores, mediante pruebas controladas y una demostración académica.'
73='El panel web se desarrolló con React, TypeScript y Vite, mientras que la aplicación móvil emplea React Native mediante Expo. La organización por componentes facilita la reutilización de interfaces, y el tipado estático ayuda a detectar errores durante el desarrollo. La cartografía utiliza Leaflet y OpenStreetMap, con trazados de referencia obtenidos mediante OSRM.'
74='El módulo de surtidores utiliza Laravel 12 y MySQL, aplicando una arquitectura por capas para la consulta y el almacenamiento del catálogo. El backend filtra estaciones próximas a la geometría de la ruta y devuelve sus distancias; el cliente permite consultar sus datos y previsualizar un desvío. La persistencia integral de flota, usuarios y viajes, así como el despliegue en producción, quedan como etapas posteriores.'
75='Para la coordinación de los clientes, la beta consulta periódicamente un estado compartido mediante HTTP. WebSocket es una alternativa para una futura comunicación persistente y bidireccional (Fette y Melnikov, 2011); el chat individual y global no forman parte de la implementación actual.'
76='La arquitectura propuesta contempla integrar dispositivos GPS, conectividad celular LTE y radiofrecuencia LoRa para transmitir datos esenciales cuando exista infraestructura de recepción disponible. Ante una pérdida total de señal se prevé almacenar eventos y sincronizarlos al reconectar. Estos comportamientos se representan actualmente mediante escenarios controlados de demostración, sin afirmar que exista hardware instalado en vehículos reales.'
79='La planificación de recorridos y el acceso a información de surtidores pueden contribuir a reducir tiempos improductivos y desplazamientos innecesarios. El seguimiento de la flota también facilita identificar paradas y viajes de retorno sin carga. Estos beneficios económicos son esperados; su cuantificación requiere datos de operaciones reales.'
82='TrackFleet busca mejorar la coordinación y seguridad de los conductores que recorren tramos prolongados o aislados. La alerta SOS permite representar el aviso al responsable de flota y su posterior atención. La beta no contacta servicios de emergencia; el beneficio real dependerá de la cobertura, el hardware y los protocolos de respuesta.'
85='El proyecto se justifica institucionalmente porque ofrece una base para centralizar la supervisión de flotas, el seguimiento de viajes y el registro de incidencias. La adopción de una versión operativa con persistencia, autenticación y procedimientos definidos podría mejorar la trazabilidad y la coordinación de las empresas de transporte.'
91='- Panel Administrativo (Dashboard Web): Visualización de vehículos, conductores, rutas, estados de viaje, indicadores, actividad e historial filtrable con exportación CSV. La gestión CRUD completa se contempla en una etapa posterior.'
92='- Interfaz del Conductor (WebApp/App Móvil): Consulta del viaje, mapa, actividad y perfil con teléfono editable; registro de paradas, reanudación, llegada y alertas SOS. La aplicación móvil se desarrolló con Expo.'
93='- Módulo de Rutaje y Surtidores: Visualización de recorridos mediante Leaflet, OpenStreetMap y OSRM; consulta de estaciones próximas, filtro por radio y diésel, ficha informativa y vista previa de desvío hacia una estación.'
94='- Módulo de Geolocalización: Representación de posición, progreso y última ubicación reportada en un mapa interactivo. Se contempla integrar GPS y conectividad física en una etapa posterior.'
95='- Coordinación Operativa: Actualización compartida de estados y eventos entre el administrador y el conductor, incluido el reporte y atención de SOS. La mensajería individual y global queda prevista para futuras versiones.'
96='- Almacenamiento Temporal (Modo Offline): Conservación de la última ubicación reportada y recuperación de eventos pendientes al reconectar, demostradas con datos controlados. El catálogo de surtidores consultado previamente se conserva en el cliente cuando se pierde conectividad.'
99='- Dependencia de Cobertura de Red: LTE, LoRa y pérdida total de conexión se representan en la beta sin infraestructura de radio real. La comunicación física requerirá equipos, cobertura y validación de campo; un SOS sin señal no se entrega hasta recuperar conectividad.'
100='- Desarrollo de Hardware: La integración física de GPS, módulos celulares y LoRa permanece prevista. No se contempla fabricar placas electrónicas propias ni afirmar que el prototipo disponga de cobertura real en carretera.'
102='- Cartografía y Persistencia: OpenStreetMap requiere conectividad para cargar el mapa base y OSRM utiliza un perfil de automóvil, sin validar restricciones HGV. El catálogo de surtidores se almacena en MySQL; los viajes y eventos de la beta mantienen un estado temporal y no constituyen un historial permanente de producción.'
108='- Sistema de información: Conjunto de procedimientos, datos y recursos que permiten recopilar, procesar y presentar información. TrackFleet centraliza la consulta de flota, viajes, rutas y eventos de la beta.'
110='- Frontend y Backend: El frontend presenta las interfaces web y móvil mediante React, TypeScript y Expo. El backend de surtidores emplea Laravel y MySQL para consultar y conservar estaciones cercanas a un recorrido.'
111='- Patrón Modelo-Vista-Controlador (MVC): Modelo de organización que separa datos, presentación y procesamiento de solicitudes. Laravel aplica este principio en el módulo de surtidores, mientras las interfaces React consumen sus servicios.'
112='- Base de datos relacional: Organiza información en tablas relacionadas mediante claves y restricciones. MySQL conserva el catálogo de surtidores y su caché; la persistencia de los datos de toda la flota corresponde a una etapa posterior.'
113='- Operaciones CRUD: Crear, leer, actualizar y eliminar registros de una entidad. Constituyen una referencia para la futura administración completa de vehículos y conductores; la beta prioriza su consulta.'
115='- Software como Servicio (SaaS): Modelo de distribución en el que una aplicación se ofrece a través de internet. Es una alternativa de comercialización futura, no un servicio por suscripción desplegado actualmente.'
116='- Protocolo WebSocket: Permite comunicación persistente y bidireccional sobre una conexión. Constituye una alternativa para futuras notificaciones y mensajería; la beta utiliza consultas HTTP periódicas.'
117='- Trazabilidad logística: Capacidad de reconstruir el historial de un viaje a partir de posiciones, estados, paradas y eventos. El prototipo presenta los eventos de la sesión y permite exportarlos.'
118='- Capacidad ociosa: Recursos logísticos disponibles que no se aprovechan, como los retornos sin carga. Su análisis puede apoyar una futura asignación de cargas y vehículos.'
120='- Tecnología LoRa (Long Range): Modulación de radiofrecuencia para enlaces de bajo consumo y largo alcance. Puede transportar pequeños paquetes de telemetría hacia un receptor disponible. Su funcionamiento en TrackFleet se representa con escenarios demostrativos.'
121='- Sistema embebido (Hardware Híbrido): Dispositivo específico que podría integrar GPS, red celular y radio LoRa en la cabina. Su implementación física y validación permanecen pendientes.'
122='- Almacenamiento Offline: Conservación temporal de información durante la pérdida de conexión. En la beta se representa la retención de eventos y se conserva el catálogo de estaciones previamente consultado.'
123='- Telemetría: Medición y transmisión remota de datos como posición, velocidad y alertas. En la versión beta se visualizan datos de referencia representativos de un viaje.'
124='- API (Interfaz de Programación de Aplicaciones): Interfaz que permite intercambiar información entre sistemas. TrackFleet utiliza servicios HTTP para consultar surtidores y OSRM para obtener geometrías de referencia y vistas previas de desvíos.'
125='- Rutaje especializado: Cálculo de recorridos considerando restricciones de peso, altura, dimensiones y circulación. Las rutas de la beta utilizan un perfil de automóvil, por lo que requieren validación antes de su uso operativo en transporte pesado.'
126='- Comunicación bidireccional: Intercambio de información entre administrador y conductor. En la beta se refleja mediante estados de viaje y alertas; los canales de chat son una ampliación prevista.'
127='- Metodología Ágil (Extreme Programming - XP): Enfoque de desarrollo iterativo que promueve entregas pequeñas, simplificación, integración y pruebas frecuentes para adaptar la solución a los requerimientos.'
130='- Metodologías Ágiles en la Ingeniería de Software Híbrido: TrackFleet se apoya en Extreme Programming (XP), propuesto por Beck y Andres (2004), para organizar el desarrollo en iteraciones cortas, integrar interfaces y probar funcionalidades de forma incremental. La retroalimentación de usuarios del transporte se plantea como una etapa de validación complementaria.'
131='- Fundamentos de Arquitectura de Software y Patrones de Diseño: Pressman (2010) y Sommerville (2011) destacan la modularidad y separación de responsabilidades. TrackFleet aplica estos principios mediante componentes de interfaz web y móvil, servicios HTTP y un backend Laravel para el catálogo de surtidores. Esta separación permite extender la gestión de datos de la flota en etapas posteriores.'
132='- Teoría de Bases de Datos Relacionales y Normalización: Las bases relacionales organizan entidades mediante claves primarias, claves foráneas y restricciones de integridad. MySQL se utiliza actualmente para el catálogo de estaciones y su caché. La normalización y las propiedades ACID constituyen la base para incorporar persistencia de vehículos, conductores, viajes e incidencias.'
133='- Protocolos de Telecomunicaciones para Tiempo Real: HTTP utiliza un modelo de petición y respuesta, mientras WebSocket establece una conexión persistente y bidireccional (Fette y Melnikov, 2011). La beta obtiene actualizaciones mediante consultas HTTP periódicas; WebSocket permanece como referencia para futuras mejoras de comunicación y notificación.'
134='- Redes de Área Amplia y Bajo Consumo para Telemetría: Las redes LPWAN facilitan el envío de paquetes pequeños con consumo reducido. LoRa es una modulación de radiofrecuencia documentada por Semtech Corporation (2019), y LoRaWAN define un protocolo de red. Para una futura red de contingencia, se requiere evaluar cobertura, receptores, infraestructura y confiabilidad en los recorridos previstos.'
135='- Sistemas Embebidos e Integración Física (IoT): La futura integración con GPS y módulos de comunicación permitirá obtener telemetría desde el vehículo. El procesamiento en el borde puede conservar eventos cuando no exista conexión. La beta permite examinar el comportamiento de estos escenarios sin desplegar aún el hardware.'
136='- Paradigmas Modernos de Desarrollo de Interfaces de Usuario (Frontend): La interfaz web utiliza React y TypeScript, con Vite como herramienta de desarrollo. La app móvil utiliza React Native y Expo, e incorpora el mapa mediante una WebView. La arquitectura basada en componentes facilita mantener las interfaces y reutilizar funcionalidades cartográficas.'
137='- Sistemas de Información Geográfica (GIS) y Algoritmia de Rutaje: TrackFleet utiliza Leaflet para presentar mapas de OpenStreetMap y OSRM para obtener trazados. La consulta de surtidores calcula la distancia entre una estación y los segmentos del recorrido, filtra por radio y facilita una vista previa de desvío. La ruta de automóvil no incorpora las restricciones específicas de un vehículo pesado.'
166='Los hallazgos de entrevistas se organizarán temáticamente cuando se complete el trabajo de campo. En cuanto al desarrollo, la beta dispone de un panel de flota, mapa, rutas, historial exportable, aplicación móvil del conductor y consulta de surtidores con filtro por radio y diésel. El catálogo puede conservarse temporalmente sin conexión. Las pruebas del repositorio cubren geometrías, estados de viaje, reconexión, SOS, validación de consultas y caché.'
168='La versión beta permite comprobar la integración de las interfaces y la consulta geográfica de surtidores mediante escenarios controlados. Para la exposición se desarrolló un laboratorio de simulación independiente del alcance funcional del producto, que representa seis vehículos, cambios de cobertura, pausas, reconexiones y alertas SOS. Su finalidad es mostrar el comportamiento previsto, no sustituir las pruebas de campo. La validación con transportistas, el GPS físico, la persistencia integral y las restricciones de rutas para carga pesada siguen pendientes.'
}
foreach($key in $changes.Keys){Set-Para $p[$key] $changes[$key]}
function Insert-Before($template,$anchor,[string]$value){
  $new=$template.CloneNode($true)
  foreach($e in @($new.SelectNodes('.//w:bookmarkStart|.//w:bookmarkEnd|.//w:lastRenderedPageBreak',$ns))){[void]$e.ParentNode.RemoveChild($e)}
  Set-Para $new $value
  [void]$anchor.ParentNode.InsertBefore($new,$anchor)
}
Insert-Before $p[167] $p[170] '3.10 Metodología de Desarrollo de Software (Extreme Programming - XP)'
Insert-Before $p[168] $p[170] 'El desarrollo se organiza en entregas incrementales, con revisión de funcionalidades, diseño modular, integración y pruebas. XP permite priorizar el control de la flota, incorporar la interfaz móvil y extender la cartografía con el módulo de surtidores de acuerdo con los avances del prototipo.'
Insert-Before $p[159] $p[170] '3.10.1 Fases de la Metodología'
Insert-Before $p[168] $p[170] 'Planificación: identificación de requerimientos, actores y prioridades del sistema. Diseño: definición de componentes web, aplicación móvil, cartografía, datos y servicios. Codificación: implementación incremental de las interfaces y la consulta de surtidores. Pruebas: verificación de recorridos, estados, eventos, reconexión, consultas y caché. El laboratorio se utiliza solamente como apoyo para la demostración académica y no como una funcionalidad comercial.'
Insert-Before $p[171] $p[178] '- TrackFleet. (2026). Documentación técnica del proyecto: README, MAPAS, SURTIDORES y SIMULACION. Repositorio del proyecto.'
# Ask Word to refresh the pre-existing index when the file opens.
$entry.Delete()
$newEntry=$zip.CreateEntry('word/document.xml',[IO.Compression.CompressionLevel]::Optimal)
$writer=[IO.StreamWriter]::new($newEntry.Open(),[Text.UTF8Encoding]::new($false))
$xml.Save($writer); $writer.Dispose()
$zip.Dispose()
Write-Output "Documento actualizado: $dst"
