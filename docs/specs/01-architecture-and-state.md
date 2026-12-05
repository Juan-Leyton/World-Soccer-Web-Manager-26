# Especificación 01: Arquitectura, Persistencia y Estado Global

## 1. Arquitectura del Sistema

**World Soccer Web Manager (WSWM 26)** es una Progressive Web App (PWA) client-side (Vanilla JS ES Modules + Vite 8 + Vitest 5) con sincronización opcional en tiempo real mediante **Supabase** para salas multijugador en línea.

```text
src/
├── core/            # Store central reactivo en RAM y persistencia asíncrona IndexedDB (state.js, storage-idb.js)
├── data/            # Catálogo mundial (~280 clubes, ligas internacionales y leyendas personalizadas)
├── engine/          # Motores de simulación, mercado, cantera, competiciones, finanzas y multijugador
├── ai/              # Director narrativo y eventos dinámicos de bandeja de entrada (director.js)
└── ui/
    ├── components/  # Componentes visuales sin estado global (ui-helpers.js)
    ├── views/       # Vistas modulares (lobby-view.js, match-view.js, competitions-view.js, manager-tabs.js)
    └── dom-manager.js # Orquestador central de navegación, suscripciones y eventos del DOM
```

---

## 2. Reglas de Negocio e Invariantes

### RN-01: Separación de Responsabilidades (UI vs. Engine vs. Core)

- **Regla:** Los módulos bajo `src/ui/` nunca mutan directamente el árbol de estado ni ejecutan lógica de negocio; toda mutación pasa por funciones de `src/engine/` o acciones explícitas de `store.update()` en `src/core/state.js`.

### RN-02: Persistencia Asíncrona y Estado Transitorio en Vivo

- **Regla:** El estado persistente de la carrera se guarda de forma asíncrona en IndexedDB (`storage-idb.js`), mientras que `liveMatch` reside exclusivamente en memoria RAM transitoria para evitar bloqueos de fotogramas durante partidos en vivo.

### RN-03: Integridad del Presupuesto y Estructuras Críticas

- **Regla:** El presupuesto del club (`budget`) debe ser siempre un número finito válido (`typeof budget === "number" && !Number.isNaN(budget)`), nunca `null` ni `undefined`. La bandeja de entrada (`inbox`) debe inicializarse siempre como arreglo (`Array.isArray(inbox) === true`).

### RN-04: Sincronización de Competiciones

- **Regla:** Al avanzar una jornada en el mundo del juego, el calendario de la liga principal del usuario (`league_1`) y las ligas secundarias (`otherLeagues`) deben mantenerse sincronizados sin desfase de fechas.

### RN-05: Ofertas Entrantes de Traspaso

- **Regla:** Tras cada partido disputado, si la plantilla del usuario tiene más de 13 jugadores disponibles, existe una probabilidad del 28% de recibir una oferta por un futbolista aleatorio elegible por un monto equivalente a su valor de mercado multiplicado por `1.12`.

---

## 3. Criterios de Aceptación (Dado / Cuando / Entonces)

### Escenario 1.1: Inicialización segura de bandeja de entrada y presupuesto

- **Dado** un estado de partida recién creado o cargado con `inbox` indefinido
- **Cuando** se ejecuta una actualización sobre la bandeja de entrada o el balance financiero
- **Entonces** `state.inbox` es un arreglo válido y `club.budget` permanece como un valor numérico finito

### Escenario 1.2: Generación de oferta entrante tras partido

- **Dado** una plantilla del usuario con 18 jugadores y un jugador elegible con valor de mercado `V`
- **Cuando** finaliza un partido y la tirada aleatoria entra en el umbral del 28%
- **Entonces** se agrega un elemento de tipo `"transfer_offer"` en `state.inbox` con un monto igual a `Math.round(V * 1.12)`

### Escenario 1.3: Partida en vivo no dispara escrituras en IndexedDB por tick

- **Dado** un partido en curso que actualiza `liveMatch` cada 35 ms
- **Cuando** transcurren múltiples ticks de simulación en vivo
- **Entonces** el estado en RAM refleja el minuto y marcador actual sin ejecutar operaciones de escritura en IndexedDB hasta el cierre del encuentro
