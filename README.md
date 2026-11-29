### B. Instalación Local para Desarrolladores

Si deseas trabajar sobre el código fuente en tu máquina:

1. **Obtener el código y situarse en la rama de desarrollo:**

```bash
git clone https://github.com/Juan-Leyton/AI-FOOTBALL-MANAGER.git
cd AI-FOOTBALL-MANAGER
git checkout developer
```

2. **Instalar las dependencias definidas en `package.json`:**

```bash
npm install
```

3. **Configuración de Modo Online (Sin `.env` requerido):**
   El proyecto no utiliza variables `import.meta.env.VITE_SUPABASE_*`; la conexión a Supabase está definida directamente en `src/engine/multiplayer-online.js`, por lo que el modo online funciona de inmediato sin crear un archivo `.env`. *(Nota: si decides migrar esas credenciales a variables de entorno en el futuro, recuerda añadir `.env` al `.gitignore`).*

4. **Ejecutar el servidor de desarrollo local:**

```bash
npm run dev
```

Abre `http://localhost:5173` en tu navegador.

5. **Ejecutar pruebas unitarias y compilar para producción (Verificación previa a Merge):**

```bash
npm test
npm run build
npm run preview
```

---

## 5. Tecnologías Utilizadas y Enlaces de Referencia

| Tecnología | Rol en el Proyecto | Documentación Oficial |
| :--- | :--- | :--- |
| **JavaScript (ES2022+ / ES Modules)** | Lenguaje principal de toda la lógica de simulación, gestión de estado, algoritmos económicos y control del DOM, sin sobrecarga de frameworks pesados. | [MDN Web Docs — JavaScript](https://developer.mozilla.org/es/docs/Web/JavaScript) |
| **Vite 8 & Vitest 5** | Empaquetador de módulos ultrarrápido con soporte nativo para ES Modules, compilación optimizada y runner de pruebas unitarias automatizadas. | [Vite](https://vite.dev/) / [Vitest](https://vitest.dev/) |
| **IndexedDB & LocalStorage** | Almacenamiento asíncrono de alto rendimiento para partidas completas y estados transitorios en memoria RAM durante partidos en vivo. | [MDN — IndexedDB API](https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API) |
| **HTML5 Canvas & SVG Dinámico** | Renderizado 2D en tiempo real del terreno de juego, movimiento de jugadores y balón (Canvas), además de generación procedural de escudos y camisetas (SVG). | [MDN — Canvas API](https://developer.mozilla.org/es/docs/Web/API/Canvas_API) |
| **Web Audio API** | Síntesis de efectos de sonido en tiempo real (silbato del árbitro, golpes de balón, celebraciones de gol) sin necesidad de descargar archivos `.mp3` externos. | [MDN — Web Audio API](https://developer.mozilla.org/es/docs/Web/API/Web_Audio_API) |
| **Progressive Web App (PWA)** | Configuración mediante `manifest.json` y `sw.js` (Service Worker con invalidación automática de caché) para instalación en dispositivos y juego sin conexión. | [MDN — Progressive Web Apps](https://developer.mozilla.org/es/docs/Web/Progressive_web_apps) |
| **Supabase** | Plataforma Backend-as-a-Service basada en PostgreSQL utilizada para almacenar y sincronizar el estado JSON de las salas multijugador online. | [Documentación de Supabase](https://supabase.com/docs) |
| **Vercel** | Plataforma de alojamiento en la nube y despliegue continuo (CI/CD) integrada con GitHub para servir la aplicación globalmente mediante CDN. | [Documentación de Vercel](https://vercel.com/docs) |

---

## 6. Arquitectura Detallada del Proyecto

El código fuente de World Soccer Web Manager está estructurado bajo una arquitectura modular separada por responsabilidades dentro del directorio `src/`, complementada por pruebas unitarias en `tests/` y especificaciones técnicas en `docs/`:

```text
world-soccer-web-manager/
├── docs/
│   └── specs/                      # Especificaciones funcionales y reglas de negocio (Spec-Driven Dev)
├── tests/
│   └── transfers.test.js           # Suite de pruebas unitarias de mercado y traspasos (Vitest)
├── src/
│   ├── ai/
│   │   └── director.js             # Motor narrativo: eventos post-partido, prensa, vestuario y decisiones
│   ├── core/
│   │   ├── state.js                # Store central reactivo, sistema de suscripciones y persistencia
│   │   └── storage-idb.js          # Adaptador de almacenamiento asíncrono en IndexedDB
│   ├── data/
│   │   ├── world-database.js       # Catálogo maestro de ligas, clubes, colores, estadios y plantillas
│   │   ├── database.js             # Estructuras y funciones auxiliares iniciales
│   │   └── custom-legends.js       # Base de datos de futbolistas históricos y leyendas especiales
│   ├── engine/
│   │   ├── match-live.js           # Simulación tick a tick en vivo, IA rival, tácticas y sustituciones
│   │   ├── quick-sim.js            # Resolución rápida ponderada por los 11 titulares y forma física
│   │   ├── competitions.js         # Generador de calendarios, tablas de posiciones, copas y cruces
│   │   ├── transfers.js            # Valoración dinámica exponencial, desglose, compras y ventas
│   │   ├── market-advanced.js      # Sala de negociación interactiva, contraofertas, cesiones y mercado IA
│   │   ├── economy-market.js       # Escala salarial realista, ventanas de fichajes, Deadline Day y sponsors
│   │   ├── progression.js          # Avance de jornada, balance financiero semanal y renovaciones
│   │   ├── season-transition.js    # Cierre de campaña, premios, Salón de la Fama y nueva temporada
│   │   ├── world-longevity.js      # Envejecimiento, retiros por edad y creación de promesas (regens)
│   │   ├── youth-scouting.js       # Ojeo juvenil por regiones y gestión de la Academia Sub-18
│   │   ├── player-development.js   # Pool de agentes libres, cambio de posición y enfoque individual
│   │   ├── medical.js              # Gestión de lesiones, recuperación física y sanciones por tarjetas
│   │   ├── squad-manager.js        # Algoritmo de selección automática del mejor XI disponible
│   │   ├── tactics-roles.js        # Definición de formaciones, coordenadas y penalización fuera de puesto
│   │   ├── staff.js                # Catálogo y mejoras de cuerpo técnico, ojeadores y estadio
│   │   ├── stadium.js              # Cálculo de asistencia al estadio, porcentaje de lleno y taquilla
│   │   ├── training.js             # Planes de entrenamiento semanal y su impacto en físico/progreso
│   │   ├── career-hooks.js         # Progresión del mánager (XP, niveles, perks) y objetivos de directiva
│   │   ├── multiplayer-local.js    # Gestión de turnos e intercambio de estado entre mánagers locales
│   │   ├── multiplayer-online.js   # Sincronización en la nube con Supabase (crear, buscar y unir sala)
│   │   └── audio.js                # Sintetizador de efectos de sonido del partido mediante Web Audio API
│   └── ui/
│       ├── dom-manager.js          # Controlador principal de navegación, ciclo de render y eventos globales
│       ├── views/
│       │   ├── lobby-view.js       # Pantalla inicial de selección de club y salas multijugador
│       │   ├── manager-tabs.js     # Vistas operativas: Centro, Plantilla, Táctica, Staff, Mercado y Prensa
│       │   ├── match-view.js       # Interfaz de partido en vivo, marcador y controles tácticos
│       │   └── competitions-view.js # Tablas de clasificación, copas y calendario internacional
│       ├── components/
│       │   └── ui-helpers.js     # Badges de OVR, barras de progreso, camisetas SVG y pestañas
│       ├── pitch-renderer.js       # Renderizado 2D del campo, líneas, jugadores y balón en Canvas
│       ├── match-cinematics.js     # Banners animados de gol en vivo y animación de simulación rápida
│       ├── player-modal.js         # Ficha detallada del jugador, desglose de precio y sala de negociación
│       ├── badges.js               # Generador vectorial SVG de escudos personalizados por club
│       ├── tactics-extras.js       # Controles complementarios de pizarra e instrucciones tácticas
│       ├── world-expansion-ui.js   # Componentes visuales de ligas internacionales y expansión
│       ├── career-hub.js           # Componentes visuales de trayectoria y vitrina del mánager
│       └── toast.js                # Sistema de notificaciones flotantes no intrusivas
├── index.html                      # Documento HTML5 raíz con metadatos PWA y registro del Service Worker
├── LICENSE                         # Archivo oficial de Licencia MIT
├── main.js                         # Punto de entrada que inicializa la interfaz y el ciclo de vida
├── manifest.json                   # Manifiesto de aplicación web instalable (WSWM 26)
├── package.json                    # Definición del paquete, dependencias y scripts de Vite y Vitest
├── README.md                       # Documentación técnica y funcional completa del proyecto
└── sw.js                           # Service Worker con caché offline y limpieza de versiones previas
```

---

## 7. Historial de Correcciones Técnicas (Fase 0)

Durante la auditoría técnica inicial (Fase 0) se resolvieron los siguientes problemas estructurales antes de iniciar la expansión funcional:

- **Bug en Ofertas Entrantes (`src/engine/transfers.js`):** Corregido el acceso a `draft.inbox` dentro de `store.update(["inbox"], ...)` e inicialización segura del arreglo (`if (!Array.isArray(draft.inbox)) draft.inbox = [];`), cubierto con pruebas automatizadas en `tests/transfers.test.js`.
- **Persistencia Asíncrona sin Bloqueos (`src/core/storage-idb.js` y `src/core/state.js`):** Migrado el guardado principal a IndexedDB asíncrono y mantenido el estado `liveMatch` en memoria RAM transitoria para eliminar caídas de fotogramas (*stuttering*) durante los partidos en vivo.
- **Simulación Rápida Ponderada (`src/engine/quick-sim.js`):** Actualizado el motor de resolución rápida para evaluar exactamente los 11 titulares disponibles, su estado físico, moral y penalizaciones por jugar fuera de posición.
- **Modularización de la Capa Visual (`src/ui/views/` y `src/ui/components/`):** Extraídas las vistas de portada, partido en vivo, competiciones y pestañas operativas fuera de `dom-manager.js` para facilitar el mantenimiento y la escalabilidad.

---

## 8. Guía de Colaboración y Flujo de Trabajo (Git Flow)

Las contribuciones de código, reportes de errores y propuestas de diseño son bienvenidas. Para mantener la estabilidad del despliegue continuo en Vercel, todo colaborador debe respetar las siguientes normas:

### 1. Estructura de Ramas

- **`main` (Producción):** Contiene exclusivamente código estable, probado y libre de errores bloqueantes. Esta rama está conectada directamente al dominio público en Vercel. **Están prohibidos los commits directos sobre `main`.**
- **`developer` (Integración y Pruebas):** Rama principal de desarrollo donde se integran y prueban todas las nuevas características antes de promoverlas a `main`.

### 2. Proceso para Desarrolladores

1. Crea una rama nueva partiendo siempre desde `developer` actualizada, utilizando una convención de nombres clara:
   - `feat/nombre-de-la-funcion` → Para nuevas características (ej. `feat/dynamic-market`).
   - `fix/descripcion-del-bug` → Para corrección de errores (ej. `fix/transfers-inbox-crash`).
   - `refactor/nombre-del-modulo` → Para limpieza o modularización interna (ej. `refactor/split-dom-manager`).
   - `docs/tema` → Para actualizaciones de documentación o especificaciones.
2. **Verificación Previa:** Antes de abrir un Pull Request hacia `developer`, verifica localmente que:
   - Las pruebas unitarias (`npm test`) pasen al 100%.
   - La compilación de producción (`npm run build`) finalice limpiamente sin errores de sintaxis ni importaciones rotas.

---

## 9. Preguntas Frecuentes (FAQ)

### ¿El juego utiliza Inteligencia Artificial generativa (ChatGPT, Gemini, Claude, etc.) durante las partidas?
No. Toda la simulación de partidos, decisiones de fichajes de los clubes rivales y eventos de prensa de `ai/director.js` funcionan mediante algoritmos deterministas, probabilidades ponderadas por atributos y tablas de eventos locales en el navegador. Esto garantiza que WSWM 26 sea 100% gratuito, tenga latencia cero y nunca dependa de cuotas o claves de APIs externas.

### ¿Necesito descargar o instalar algún programa para jugar?
No. Al estar hospedado en Vercel, el juego funciona directamente desde cualquier navegador web moderno. Si lo deseas, puedes instalarlo como Progressive Web App (PWA) para tener un icono en tu escritorio o pantalla de inicio y jugar sin conexión a internet.

### ¿Por qué los nombres de algunos clubes o competiciones son adaptados?
Para respetar los derechos de propiedad intelectual y marcas registradas de ligas, federaciones y clubes profesionales reales, World Soccer Web Manager utiliza nombres inspirados en ciudades reales, colores históricos y tradiciones futbolísticas sin plagiar marcas comerciales.

### ¿Dónde se guardan mis partidas y cómo evito perder mi progreso?
En IndexedDB dentro del almacenamiento local de tu navegador web. Si borras los datos del sitio o utilizas el botón *"Nueva Partida"* dentro del menú lateral, la partida local se reiniciará. En las partidas Multijugador Online, el estado del mundo se respalda en la nube asociado al código de tu sala.

### ¿Puedo jugar con amigos desde distintos celulares o computadoras?
Sí. Crea una partida en el modo *"Crear Sala Amigos (2-6)"*, asigna los clubes de cada participante y, dentro del juego, pulsa *"Publicar Sala Online"*. Comparte el código de 6 caracteres con tus amigos para que ingresen desde la opción *"Unirse a Sala Online"* en sus propios dispositivos.

---

## 10. Derechos de Autor y Licencia

Copyright © 2026 Juan Leyton y colaboradores de World Soccer Web Manager (WSWM 26).

Este proyecto es software libre y de código abierto distribuido bajo los términos de la [Licencia MIT](LICENSE).
