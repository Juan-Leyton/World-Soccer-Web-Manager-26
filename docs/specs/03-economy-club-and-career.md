# Especificación 03: Economía, Expansión Mundial, Vestuario y Carrera (Fases 1, 2 y 3)

Este documento cierra al 100% las brechas detectadas en las **Fases 1, 2 y 3** de **World Soccer Web Manager 26 (WSWM 26)** bajo flujo _Spec-Driven Development_, definiendo reglas de negocio (`RN-20` en adelante), fórmulas exactas, contratos de estado en `store` y criterios de aceptación verificables.

---

## 1. Brechas Detectadas vs. Estado Actual

| Fase                                   | Ya implementado en el código                                                                                                                                                                                                                                | Brechas pendientes por especificar y construir                                                                                                                                                                                                                                                                                                                                                                                                               |
| :------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fase 1 (Economía y Mercado)**        | `legends-pool.js` (`legend_vault`, recompensas por título, subastas, regens élite); `getDynamicValuationBreakdown` con desglose en `player-modal.js`; `submitInteractiveOffer` con contraofertas; `isDeadlineDay` en J2 y J12.                              | Garantizar piso `120 M€–200 M€` para `OVR >= 90`; conectar `maybeTriggerSecretLegendAuction()` al ciclo post-partido; exponer negociación interactiva en UI; reemplazar `Math.random()` por `rng` inyectable.                                                                                                                                                                                                                                                |
| **Fase 2 (Expansión Mundial)**         | 315 clubes en `world-database.js`; `processPromotionRelegation` con playoffs 3º–6º ida/vuelta; copas continentales con fase de grupos + `cup_1`; `clubWorldCup` Final Four; `leagueCoefficients`; exportación Sub-21 SA→EU; `maybeGenerateManagerJobOffer`. | Mundial de Clubes Final Four jugable/notificado cuando participa el usuario; `leagueCoefficients` influyendo en cupos continentales; `managerHistory` al cambiar de club y regeneración de objetivos.                                                                                                                                                                                                                                                        |
| **Fase 3 (Club, Vestuario y Carrera)** | `SPONSORS_CATALOG` y `selectClubSponsor`; `getReleaseClause` y `payReleaseClause`; riesgo de lesión `< 48%` stamina; eventos genéricos en `director.js`; Balón/Bota de Oro en gala de fin de temporada; `hallOfFame` básico.                                | Selección de **3 patrocinadores** al inicio de temporada; **Fair Play Financiero (FFP)** y UI de cláusulas; **química real** (nacionalidad/liga/antigüedad) en simulación; riesgo de rotura muscular `< 65%` + **infiltración en finales**; quejas de estrellas suplentes con **promesas de minutos**; **ruedas de prensa previas a clásicos**; **ultimátums reales de directiva**; **Gala Balón de Oro** y **Museo de Récords Históricos (`clubRecords`)**. |

---

## 2. Nuevos Slices y Campos en `store` (`src/core/state.js`)

| Ruta en `state`           | Tipo                      | Descripción                                                                                                                                                        |
| :------------------------ | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clubRecords`             | `ClubRecords`             | Récords históricos del club del usuario (`biggestWin`, `unbeatenStreak`, `currentUnbeaten`, `recordSigning`, `recordSale`, `topSeasonScorer`, `ballonDorWinners`). |
| `ffpStatus`               | `FFPStatus`               | Balance de Fair Play Financiero de la temporada (`seasonTransferSpend`, `seasonTransferIncome`, `wageRatio`, `status`, `sanctionApplied`).                         |
| `sponsorOffers`           | `SponsorOffer[]`          | Terna de 3 contratos de patrocinio generada al inicio de cada temporada (`fixed`, `balanced`, `bonus`) pendiente de elección.                                      |
| `playerPromises`          | `Record<string, Promise>` | Promesas activas de minutos a estrellas suplentes (`{ playerId, targetStarts, remainingMatches, currentStarts }`).                                                 |
| `boardUltimatum`          | `Ultimatum \| null`       | Ultimátum activo de la directiva (`{ matchesLeft, requiredPoints, earnedPoints, active }`).                                                                        |
| `managerHistory`          | `ManagerStint[]`          | Historial de clubes dirigidos por el mánager (`{ clubId, clubName, seasonFrom, seasonTo, trophies }`).                                                             |
| `players[id].clubTenure`  | `number`                  | Temporadas consecutivas del futbolista en su club actual (para química).                                                                                           |
| `players[id].benchStreak` | `number`                  | Partidos consecutivos sin ser titular estando disponible (`!isPlayerUnavailable`).                                                                                 |
| `players[id].infiltrated` | `boolean`                 | Marca si el jugador fue infiltrado para disputar una final pese a lesión leve o fatiga crítica.                                                                    |

---

## 3. Reglas de Negocio — Fase 1 (Economía, Leyendas y Mercado)

### RN-20: Escala Exponencial 120M€–200M€ para Élite (90+ OVR) y Determinismo

- **Regla:** En `getDynamicValuationBreakdown(player, scoutLevel, state)`, todo futbolista con `ovr >= 90` debe tener un `baseValue` en el rango `[120_000_000, 200_000_000]` antes de modificadores contextuales, calculado mediante:

```text
eliteBase(ovr) = 120_000_000 + Math.min(80_000_000, (ovr - 90) * 16_000_000)
```

- Además, `legends-pool.js` y `market-advanced.js` deben aceptar un parámetro `rng = Math.random` (sin llamadas directas a `Math.random()`), y `maybeTriggerSecretLegendAuction({ rng })` debe evaluarse automáticamente al finalizar cada jornada en `processRoundProgression()`.

### RN-21: Negociación Interactiva y Deadline Day

- **Regla:** El usuario puede enviar ofertas personalizadas (`submitInteractiveOffer`) desde el mercado:
  - Si `offer / targetPrice >= acceptThreshold` (donde `acceptThreshold = Math.max(0.88, 0.98 - (scoutLvl - 1) * 0.02)`), el fichaje se cierra inmediatamente.
  - Si `0.76 <= ratio < acceptThreshold`, el club vendedor envía una `negotiation_counter` a `state.inbox` por `roundTo100k((offer + targetPrice * 1.04) / 2)`.
  - Durante **Deadline Day** (jornadas `2` y `12` de `league_1`), el multiplicador de mercado es `1.12` y la probabilidad de actividad IA (`simulateAiMarketActivity`) sube de `0.38` a `0.82` con `2` traspasos por jornada.

---

## 4. Reglas de Negocio — Fase 2 (Expansión Mundial y Carrera)

### RN-22: Coeficientes de Ligas con Impacto en Cupos Continentales

- **Regla:** Al cierre de cada temporada (`runEndOfSeasonTransition`), `leagueCoefficients` suma `+4.5` puntos a la liga del campeón de `cont_1`/`cont_2` y `+2.5` a la liga del campeón de `cont_challenge`/`cont_2_challenge`.
- Para la temporada siguiente, las **2 ligas con mayor coeficiente** de cada confederación (UEFA y CONMEBOL) reciben **3 cupos directos** a la Copa Continental Élite (en lugar de 2), mientras que las ligas ubicadas fuera del Top 4 ceden 1 cupo hacia la Copa Challenge, manteniendo exactamente **16 equipos** en fase de grupos (4 grupos de 4).

### RN-23: Mundial de Clubes Final Four (Participación del Usuario)

- **Regla:** Cuando concluyen `cont_1` y `cont_2`, si `userClubId` es uno de los campeones clasificados al **Mundial de Clubes FIFA (Final Four)**, `competitions.clubWorldCup` se inicializa en fase `"semis"` sin auto-resolverse, permitiendo al usuario disputar su semifinal y eventual final (con premio de `+12.0 M€` al campeón y trofeo oficial). Si el usuario no está clasificado, la IA simula el Final Four completo y publica el resultado en `inbox`.

### RN-24: Movilidad de Mánager y Continuidad de Carrera

- **Regla:** Cuando el usuario acepta una `manager_job_offer` (`switchManagerClub`), el sistema debe:
  1. Cerrar la etapa anterior en `state.managerHistory` registrando `seasonTo` y los títulos logrados en ese club.
  2. Transferir al usuario al nuevo club, intercambiar `league_1` y `otherLeagues` si cambia de país, fijar `boardConfidence = 85` y limpiar `boardUltimatum` y `playerPromises`.
  3. Regenerar `seasonObjectives` acorde al `ovr` del nuevo club.

---

## 5. Reglas de Negocio — Fase 3 (Finanzas, Vestuario, Médica, Prensa y Récords)

### RN-25: Elección de 3 Patrocinadores al Inicio de Temporada

- **Regla:** Al iniciar la Temporada 1 (tras elegir club) y al comenzar cada nueva temporada en `runEndOfSeasonTransition`, se generan **3 ofertas de patrocinio** en `state.sponsorOffers` y un evento obligatorio en `inbox`:
  1. **Contrato Seguro (Fijo alto):** `weekly` = `1.20x` base según `club.ovr`, `winBonus` = `0.40x` base.
  2. **Contrato Equilibrado:** `weekly` = `1.00x` base, `winBonus` = `1.00x` base.
  3. **Contrato por Objetivos (Bonos):** `weekly` = `0.65x` base, `winBonus` = `1.85x` base.
- Mientras el usuario no elija uno, percibe el contrato Seguro por defecto hasta resolver el evento.

### RN-26: Fair Play Financiero (FFP) y Cláusulas de Rescisión

- **Regla:** El motor calcula el indicador FFP en `evaluateFFPStatus(state)`:
  - **Masa salarial permitida:** `weeklyWages <= weeklyRevenueEstimate * 1.15`.
  - **Déficit neto de mercado por temporada:** `seasonTransferSpend - seasonTransferIncome <= Math.max(35_000_000, club.ovr * 650_000)`.
  - Si se supera cualquiera de los dos límites, `ffpStatus.status = "warning"` y se emite alerta en `inbox`. Si al cierre de temporada persiste el incumplimiento (`deficit > límite * 1.25`), se aplica sanción FFP: multa del `15%` sobre el exceso, `-10` en `boardConfidence` y bloqueo de fichajes superiores a `15 M€` durante las primeras 4 jornadas de la temporada siguiente.
- Las **cláusulas de rescisión** (`payReleaseClause`) deben estar disponibles directamente desde la ficha del jugador y la vista de mercado, respetando la verificación de presupuesto, FFP y límite de 28 jugadores.

### RN-27: Química de Vestuario Real (Nacionalidad, Liga y Antigüedad)

- **Regla:** `evaluateClubLineupStrength(state, clubId)` calcula un índice de química `chemistryScore` (`0` a `100`) sobre los 11 titulares:
  - **Coincidencia de nacionalidad (`natCode`/`nationality`):** `+3` pts por cada pareja de titulares de la misma nacionalidad (tope `+24`).
  - **Coincidencia de liga de origen / club actual (`clubTenure >= 2`):** `+2.5` pts por titular con `2+` temporadas en el club (tope `+25`).
  - **Base táctica de vestuario:** `51` pts base + moral media ajustada `(avgMorale - 75) * 0.25`.
- El modificador efectivo aplicado sobre `atkOvr` y `defOvr` es:

```text
chemistryMod = (chemistryScore - 65) * 0.08
```

- Este modificador (`-2.8` a `+2.8` OVR efectivo) debe mostrarse en la vista de Tácticas/Vestuario.

### RN-28: Riesgo de Rotura Muscular (< 65% Físico) e Infiltración en Finales

- **Regla:** Al finalizar un partido (`applyPostMatchMedicalAndCards`), todo titular que termine o inicie por debajo de **`65%` de stamina** entra en zona de riesgo de **rotura muscular**:
  - Probabilidad base: `risk = ((65 - stamina) / 65) * 0.34 * Math.max(0.35, 1 - (fitnessLvl - 1) * 0.14)`.
  - Si ocurre la lesión, `injuredMatches` será de `2` a `4` jornadas.
- **Infiltración en Finales:** En partidos decisivos (`cup_1` etapa `"Gran Final"`, `cont_1`/`cont_challenge` etapa `"Gran Final"`, o `clubWorldCup`), el usuario puede **infiltrar** a un jugador con lesión leve (`injuredMatches <= 2`) o fatiga crítica (`stamina < 65`). El jugador queda habilitado para esa final con `-3 OVR` efectivo, pero al terminar el encuentro sufre agravamiento automático (`injuredMatches = (injuredMatches || 0) + 3` y `stamina = 25`).

### RN-29: Quejas de Estrellas Suplentes y Promesas de Minutos

- **Regla:** Se considera **estrella** a todo futbolista del usuario cuyo `ovr >= clubAverageOvr + 2` (o Top 3 de la plantilla).
- Si una estrella sana acumula `benchStreak >= 3` partidos consecutivos sin ser titular, se dispara un evento `player_minutes_complaint` en `inbox` con dos opciones:
  1. **Prometer titularidad:** Crea una promesa en `playerPromises[player.id]` de ser titular en al menos `3` de los próximos `4` partidos (`+6` moral inmediata).
  2. **Mantener criterio técnico:** `-10` moral al jugador.
- Si el plazo expira sin cumplir la promesa, el jugador cae `-18` en moral, queda transferible con `-20%` en su valoración de mercado y solicita salir del club.

### RN-30: Ruedas de Prensa Previas a Clásicos

- **Regla:** Antes de disputar un partido de liga o copa frente a un rival de la misma ciudad/país con diferencia de `|clubA.ovr - clubB.ovr| <= 3` y ambos en Top 6 (o rivalidad histórica definida), se genera un evento `derby_press_conference` en `inbox` previo al encuentro con 3 posturas:
  - **Ofensiva / Ambiciosa:** `+5` moral del XI si se gana, `-5` en `boardConfidence` si se pierde.
  - **Respetuosa / Táctica:** `+3` `boardConfidence` estable, `+2` moral.
  - **Provocadora (Mind Games):** `+4` moral propia, pero aumenta `+5%` la agresividad/tarjetas del partido.

### RN-31: Ultimátums Reales de Directiva

- **Regla:** Si `boardConfidence <= 35` y no hay un ultimátum activo, la directiva activa `state.boardUltimatum = { active: true, matchesLeft: 3, requiredPoints: 5, earnedPoints: 0 }` y lo notifica en `inbox`.
- Al agotarse las 3 jornadas:
  - Si `earnedPoints >= requiredPoints`, el ultimátum se supera (`boardConfidence = Math.min(100, boardConfidence + 18)`).
  - Si `earnedPoints < requiredPoints`, el mánager es **destituido** (`boardConfidence` cae a `0`) y debe aceptar una oferta de rescate de un club de menor `tier`/OVR para continuar su carrera sin perder el historial.

### RN-32: Gala del Balón de Oro y Museo de Récords Históricos (`clubRecords`)

- **Regla:** En `runEndOfSeasonTransition`, se celebra la **Gala del Balón de Oro** calculando el podio Top 3 mundial mediante `score = ovr + goals * 0.45 + (wonContinental ? 4.5 : wonLeague ? 2.5 : 0)`, registrando al ganador en `clubRecords.ballonDorWinners`.
- Además, tras cada partido y cada traspaso, se actualizan de forma pura los registros de `state.clubRecords`:
  - `biggestWin`: mayor diferencia de goles a favor del usuario.
  - `unbeatenStreak` y `currentUnbeaten`: racha invicta máxima y actual.
  - `recordSigning` y `recordSale`: mayor compra y mayor venta en euros.
  - `topSeasonScorer`: jugador del club con más goles en una misma temporada.
- Toda esta información se renderiza en la pestaña **Museo y Salón de la Fama** dentro de `competitions-view.js` (escapando cadenas con `escapeHtml()` exclusivamente en `src/ui/`).

---

## 6. Criterios de Aceptación (Dado / Cuando / Entonces)

### Escenario 3.1: Valoración de jugador 90+ OVR y determinismo

- **Dado** un jugador con `92 OVR`, `24` años y `3` años de contrato
- **Cuando** se invoca `getDynamicValuationBreakdown(player, 1, state)`
- **Entonces** su `baseValue` es `152_000_000` (dentro del rango `120 M€–200 M€`) y llamadas repetidas con el mismo `rng` sembrado producen exactamente el mismo resultado en `evaluateBuyOffer` y `submitInteractiveOffer`.

### Escenario 3.2: Química real en el XI titular

- **Dado** un XI titular del usuario donde 8 jugadores comparten nacionalidad y 6 tienen `clubTenure >= 2`
- **Cuando** se ejecuta `evaluateClubLineupStrength(state, userClubId)`
- **Entonces** `chemistryScore` supera `65` y aplica un bono positivo `(chemistryScore - 65) * 0.08` tanto a `atkOvr` como a `defOvr`.

### Escenario 3.3: Rotura muscular por debajo del 65% e infiltración en final

- **Dado** un jugador titular que finaliza un partido con `stamina = 54` y un `rng` determinista dentro del umbral de riesgo
- **Cuando** se ejecuta `applyPostMatchMedicalAndCards(liveMatch, { rng })`
- **Entonces** sufre una rotura muscular de `2` a `4` jornadas; y si está en una `"Gran Final"` con `injuredMatches = 2` y el usuario lo infiltra, juega con `-3 OVR` y pasa a `injuredMatches = 5` al terminar la final.

### Escenario 3.4: Promesa de minutos incumplida a estrella suplente

- **Dado** una estrella del club con `benchStreak = 3` que recibió una promesa de `3` titularidades en `4` partidos
- **Cuando** transcurren `4` partidos y solo fue titular en `1`
- **Entonces** la promesa falla, su moral baja `18` puntos, su valor de mercado se reduce `20%` y se genera una solicitud de traspaso en `inbox`.

### Escenario 3.5: Ultimátum de directiva y destitución

- **Dado** `boardConfidence = 30` y un ultimátum activo de `5` puntos en `3` partidos
- **Cuando** el equipo suma solo `2` puntos tras las `3` jornadas
- **Entonces** el ultimátum fracasa y el sistema dispara el flujo de destitución y reubicación de mánager conservando `managerHistory`.

### Escenario 3.6: Actualización de Museo de Récords e integridad XSS

- **Dado** un club del usuario llamado `"Borussia M'gladbach"` que gana `6 - 0` y ficha a un jugador por `135 M€`
- **Cuando** se actualizan `clubRecords` y se renderiza el Museo en `src/ui/`
- **Entonces** `state.clubRecords` almacena el nombre en texto crudo sin entidades HTML y `src/ui/` aplica `escapeHtml()` únicamente al construir la plantilla HTML.
