# Especificación Técnica y Arquitectura — WSWM 26

Este documento define los contratos técnicos, invariantes de estado y decisiones de diseño de **World Soccer Web Manager 26** bajo un enfoque _Spec-Driven Development_.

---

## 1. Principios de Diseño

1. **Punto de Arranque Único (`src/main.js`):** Ningún módulo de interfaz ni `index.html` ejecuta lógica de arranque por su cuenta. `src/main.js` espera `hydrationReady`, inicializa el mundo si no existe partida guardada, arranca la UI una sola vez y registra `sw.js` únicamente en producción.
2. **Estado Centralizado por Slices (`src/core/state.js`):** Toda mutación persistente pasa por `store.update(slices, updaterFn)`, notificando únicamente a los suscriptores interesados en los _slices_ modificados y persistiendo en IndexedDB con _debounce_ de 180 ms.
3. **Motor Determinista e Inyectable (`src/core/rng.js`):** Ningún módulo del motor depende exclusivamente de `Math.random()`. Todas las funciones probabilísticas aceptan una función `rng` (por defecto `Math.random`, o `createSeededRng(seed)` en pruebas y simulaciones reproducibles).
4. **Frontera Segura de Datos (XSS & Payloads Remotos):** Toda cadena dinámica proveniente de datos externos o salas multijugador se sanea mediante `escapeHtml` (`src/ui/utils/sanitize.js`) y `sanitizeRemoteWorld` (`src/engine/multiplayer-online.js`).

---

## 2. Esquema del Estado Global (`state`)

| Slice             | Tipo                     | Descripción                                                                          |
| :---------------- | :----------------------- | :----------------------------------------------------------------------------------- |
| `season`          | `number`                 | Temporada actual de la carrera (inicia en `1`).                                      |
| `userClubId`      | `string \| null`         | Identificador del club dirigido por el usuario.                                      |
| `budget`          | `number`                 | Presupuesto disponible del club en euros.                                            |
| `boardConfidence` | `number`                 | Confianza de la directiva (`0` a `100`).                                             |
| `clubs`           | `Record<string, Club>`   | Diccionario global de clubes por ID.                                                 |
| `players`         | `Record<string, Player>` | Diccionario global de futbolistas por ID.                                            |
| `competitions`    | `Record<string, Comp>`   | Liga principal (`league_1`), ligas secundarias (`otherLeagues`) y copas.             |
| `inbox`           | `InboxEvent[]`           | Bandeja de mensajes, ofertas de traspaso, ruedas de prensa y ofertas de banquillo.   |
| `clubRecords`     | `ClubRecords`            | Récords históricos del club (mayor goleada, racha invicta, traspaso récord).         |
| `liveMatch`       | `object \| undefined`    | Estado efímero del partido en curso (**excluido** de la serialización en IndexedDB). |

---

## 3. Contratos de Subsistemas

### 3.1. Evaluación de Plantilla y Simulación (`quick-sim.js` y `competitions.js`)

- `evaluateClubLineupStrength(state, clubId)` calcula ataque, mediocampo, defensa, portería y química táctica a partir de los 11 titulares reales (`starter === true`), penalizando jugadores fuera de posición, baja energía (`stamina`) o baja moral (`morale`).
- `simulateAiMatchScore(homeClub, awayClub, state, rng)` utiliza las fuerzas reales de ambos clubes IA cuando `state` está disponible, garantizando coherencia deportiva en toda la liga.

### 3.2. Mercado de Fichajes (`transfers.js`)

- `getDynamicValuationBreakdown(player, scoutLevel, state)` es una función pura que retorna `{ baseValue, finalPrice, modifiers }`.
- `evaluateBuyOffer(state, playerId, forceOverpay, rng)` evalúa viabilidad financiera y probabilidad de contraoferta sin mutar el estado global.

### 3.3. Director Narrativo (`src/ai/director.js`)

- `buildContextualEvent(state, { rng, now })` inspecciona presupuesto, confianza de directiva, racha de resultados, jugadores descontentos y lesionados para construir eventos contextuales relevantes sin repetir los últimos 3 eventos de la bandeja.

### 3.4. Estrategia Offline / PWA (`sw.js`)

- **Navegaciones (`request.mode === "navigate"`):** _Network-first_ con respaldo en caché para evitar servir `index.html` obsoleto tras despliegues.
- **Recursos estáticos del mismo origen:** _Stale-while-revalidate_ bajo la caché versionada `wswm26-v2`.
- **Peticiones externas (Supabase, APIs, métodos distintos de `GET`):** Excluidas del Service Worker.

---

## 4. Calidad y Verificación Continua

- **Pruebas Unitarias (`vitest`):** Validan valoración de mercado, reglas de plantilla mínima, determinismo con semillas Mulberry32, simulación de partidos IA y saneamiento de payloads remotos.
- **Análisis Estático (`eslint` + `prettier`):** Reglas recomendadas de ES2024 con detección de variables sin usar y asignaciones redundantes.
