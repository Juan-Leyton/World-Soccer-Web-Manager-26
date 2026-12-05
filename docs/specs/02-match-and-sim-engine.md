### 2. Archivo: `docs/specs/02-match-and-sim-engine.md`

```markdown
# Especificación 02: Motores de Simulación (En Vivo 2D y Simulación Rápida)

## 1. Reglas de Negocio — Simulación Rápida (`src/engine/quick-sim.js`)

### RN-06: Validación del XI Titular del Usuario

- **Regla:** Antes de ejecutar `simulateQuickMatch()`, el club del usuario debe contar exactamente con **11 titulares válidos** que no estén lesionados ni sancionados (`isPlayerUnavailable() === false`). Si no cumple este requisito, la simulación debe rechazarse o exigir alineación válida.

### RN-07: Penalización por Demarcación Fuera de Puesto

- **Regla:** Al asignar los 11 titulares a los puestos de la formación elegida (`4-3-3`, `4-4-2`, `3-5-2`, `4-2-3-1`) mediante `assignPlayersToSlots()`, cualquier futbolista alineado fuera de su posición natural recibe una penalización fija de **-8 OVR** en su rendimiento efectivo.

### RN-08: Impacto de Fatiga Física y Moral

- **Regla:**
  - **Fatiga:** Si `stamina < 75`, el rendimiento efectivo del jugador se reduce en `(75 - stamina) * 0.14` puntos. Si `stamina >= 75`, la penalización por fatiga es `0`.
  - **Moral:** Se aplica un modificador lineal centrado en `75` equivalente a `(morale - 75) * 0.05`.

### RN-09: Cálculo de Fuerza Ofensiva y Defensiva por Roles

- **Regla:** `evaluateClubLineupStrength()` pondera los bonificadores `atkBonus` y `defBonus` de cada rol táctico (`tactics-roles.js`) para producir métricas independientes de ataque (`atkOvr`) y defensa (`defOvr`), las cuales alimentan el muestreo de goles mediante distribución de Poisson (`samplePoissonGoals`), ajustado por ventaja de localía y mentalidad táctica.

---

## 2. Reglas de Negocio — Motor Táctico en Vivo 2D (`src/engine/match-live.js`)

### RN-10: Cadencia de Simulación y Física de Agentes

- **Regla:** El bucle en vivo avanza a intervalos de **35 ms por tick** (~30 FPS, equivalente a ~1.12 segundos reales por minuto de partido) y ejecuta `separateOverlappingPlayers()` en cada tick para impedir que los 22 jugadores se superpongan en el terreno de juego.

### RN-11: Intervenciones Tácticas y Límite de Sustituciones

- **Regla:** Durante el partido en vivo, el usuario puede cambiar la mentalidad táctica (`Defensivo`, `Equilibrado`, `Ofensivo`) sin detener el reloj y realizar hasta un máximo de **5 sustituciones** por encuentro; al alcanzar 5 cambios, cualquier intento adicional debe bloquearse.

### RN-12: Resolución de Empates en Fases Eliminatorias

- **Regla:** En competiciones de eliminación directa (`cup_1`, `cont_1`), si el marcador al cumplirse los 90 minutos reglamentarios termina empatado, el motor debe ejecutar automáticamente una **tanda de penales** hasta determinar un ganador único.

---

## 3. Criterios de Aceptación (Dado / Cuando / Entonces)

### Escenario 2.1: Rechazo de simulación rápida con alineación incompleta

- **Dado** que el club del usuario tiene menos de 11 titulares disponibles (por lesión o expulsión sin reemplazo)
- **Cuando** se invoca `simulateQuickMatch()`
- **Entonces** la simulación no se ejecuta y devuelve un error o estado de validación fallida

### Escenario 2.2: Penalización de -8 OVR por jugar fuera de posición

- **Dado** un delantero (`DEL`) con media base `84 OVR`, `stamina = 100` y `morale = 75`
- **Cuando** es alineado como defensa central (`DEF`) en `evaluateClubLineupStrength()`
- **Entonces** su media efectiva evaluada para el partido disminuye en 8 puntos (`76 OVR` antes de bonificadores de rol)

### Escenario 2.3: Cálculo exacto de penalización por fatiga y moral

- **Dado** un jugador en su posición natural con `80 OVR`, `stamina = 55` y `morale = 95`
- **Cuando** se calcula su rendimiento individual en el XI titular
- **Entonces** pierde `(75 - 55) * 0.14 = 2.8` puntos por fatiga y gana `(95 - 75) * 0.05 = 1.0` punto por moral (`78.2 OVR` efectivo)

### Escenario 2.4: Límite máximo de 5 sustituciones en partido en vivo

- **Dado** un partido en vivo donde el usuario ya ha realizado 5 sustituciones
- **Cuando** intenta ejecutar una sexta sustitución desde el banquillo
- **Entonces** el motor rechaza el cambio y mantiene intactos los 11 jugadores en cancha

### Escenario 2.5: Desempate obligatorio por penales en copa

- **Dado** un partido correspondiente a `cup_1` o `cont_1` que llega al minuto 90 con marcador `1 - 1`
- **Cuando** finaliza el tiempo reglamentario
- **Entonces** se resuelve una tanda de penales y el partido finaliza con un ganador definido (sin empate final)
```
