# Reglas Maestras del Proyecto — World Soccer Web Manager 26 (WSWM 26)

## 1. Stack, Entorno y Arquitectura

- **Stack:** Vite 8, Vanilla JS (ES Modules), Vitest 5, ESLint 10, Prettier, Supabase, PWA.
- **Entorno:** Node.js `>=22.12.0`.
- **Fronteras estrictas de arquitectura:**
  - `src/core/`: Estado global (`store`), persistencia (IndexedDB) y generador pseudoaleatorio determinista (`rng.js`).
  - `src/engine/`: Lógica pura de simulación, competiciones, traspasos y multijugador. **Prohibido importar o manipular `document`/`window` (DOM) aquí.**
  - `src/ai/`: Lógica de decisiones de clubes controlados por la máquina.
  - `src/ui/`: Vistas, modales y plantillas HTML. **Único lugar permitido para escapar HTML.**
  - `public/`: Recursos estáticos servidos en la raíz de `dist/` (incluyendo `public/sw.js`).

## 2. Protocolo de Contexto (Gentleman / SDD)

- Antes de modificar código, lee `docs/ARCHITECTURE.md` y únicamente la especificación relevante en `docs/specs/`. No escanees todo el repositorio innecesariamente.
- Toda nueva funcionalidad o corrección de regla de negocio debe partir de su especificación `RN-xx` en `docs/specs/` y contar con su prueba unitaria en `tests/`.
- Prohibido dejar módulos muertos o archivos sin importar en `src/`.

## 3. Reglas Técnicas Innegociables

1. **Seguridad XSS y Cero Doble Escape:**
   - **NUNCA** uses `escapeHtml()` al recibir datos de Supabase, ni dentro de `sanitizeRemoteWorld`, ni antes de guardar en estado o base de datos.
   - Los datos en memoria y Supabase deben almacenarse siempre en texto crudo (ej. `"Borussia M'gladbach"`, `"Newell's"`).
   - Al recibir estado remoto (`multiplayer-online.js`), valida estructura, tipos de datos y rangos numéricos válidos sin mutar strings ni claves de objetos.
   - Aplica `escapeHtml()` **exclusivamente en `src/ui/`** al interpolar variables dinámicas dentro de HTML.
2. **Determinismo y PRNG:**
   - Prohibido usar `Math.random()` en `src/engine/` y `src/ai/`. Usa siempre el PRNG determinista de `src/core/rng.js`.
   - Los tests de determinismo deben usar las firmas reales de producción, comprobar reproducibilidad con la misma semilla y verificar que semillas distintas generen resultados distintos.
3. **PWA y Offline:**
   - El Service Worker debe vivir en `public/sw.js` para que Vite lo empaquete en `dist/sw.js`.
   - `SHELL_ASSETS` no debe incluir rutas sin hash que produzcan 404 en producción (como `./manifest.json`).
4. **Calidad de Documentación Markdown:**
   - Todo bloque de código (` ``` `) en `README.md` y `docs/specs/*.md` debe abrirse y cerrarse correctamente, sin texto ni tablas colapsadas en una sola línea.

## 4. Definition of Done (Verificación Obligatoria antes de Cerrar)

Antes de reportar cualquier tarea o bloque como resuelto, **DEBES ejecutar en terminal y verificar en verde**:

1. `npm test` (100% de tests unitarios, SDD y de determinismo pasando).
2. `npm run lint` (0 errores, 0 advertencias con ESLint 10).
3. `npx prettier --check .` (0 archivos sin formatear).
4. `npm run build` (build exitoso y verificación de que `dist/sw.js` exista).
5. Revisión visual/línea por línea de cualquier `.md` editado para confirmar que su formato esté intacto.
