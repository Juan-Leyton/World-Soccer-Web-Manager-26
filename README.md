# ⚽ World Soccer Web Manager (WSWM 26)

Simulador web de gestión futbolística, dirección deportiva, economía de clubes y táctica en tiempo real, diseñado bajo estándares Progressive Web App (PWA) y desplegado en producción mediante Vercel.

![Captura de pantalla de World Soccer Web Manager (WSWM 26)](docs/screenshot.png)
<!-- Nota: Guarda una captura de pantalla del juego en docs/screenshot.png o actualiza esta ruta -->

## Tabla de Contenidos

1. [Descripción General del Sistema](#1-descripción-general-del-sistema)
2. [Estado del Proyecto y Dirección de Desarrollo](#2-estado-del-proyecto-y-dirección-de-desarrollo)
3. [Requisitos del Entorno de Desarrollo e Integración](#3-requisitos-del-entorno-de-desarrollo-e-integración)
4. [Guía de Instalación, Despliegue y Funcionamiento](#4-guía-de-instalación-despliegue-y-funcionamiento)
5. [Tecnologías Utilizadas y Enlaces de Referencia](#5-tecnologías-utilizadas-y-enlaces-de-referencia)
6. [Arquitectura Detallada del Proyecto](#6-arquitectura-detallada-del-proyecto)
7. [Historial de Auditoría y Correcciones Técnicas](#7-historial-de-auditoría-y-correcciones-técnicas)
8. [Guía de Colaboración y Flujo de Trabajo (Git Flow)](#8-guía-de-colaboración-y-flujo-de-trabajo-git-flow)
9. [Preguntas Frecuentes (FAQ)](#9-preguntas-frecuentes-faq)
10. [Derechos de Autor y Licencia](#10-derechos-de-autor-y-licencia)

---

## 1. Descripción General del Sistema

### ¿Qué es World Soccer Web Manager (WSWM 26)?

**World Soccer Web Manager (WSWM 26)** es una aplicación web progresiva (PWA) de simulación deportiva, estrategia y dirección técnica de clubes de fútbol que se ejecuta íntegramente en el navegador web. A diferencia de los simuladores comerciales de escritorio que requieren descargas de decenas de gigabytes, instaladores complejos, licencias costosas o hardware de gama alta, **WSWM 26** está construido sobre tecnologías web estándar (JavaScript ES2024 Modules, HTML5 Canvas, SVG dinámico, IndexedDB y Service Workers) para abrirse al instante desde cualquier computadora, laptop, tablet o teléfono móvil.

### ¿Cuál es su función principal?

El sistema recrea un ecosistema futbolístico internacional vivo, persistente e interconectado temporada tras temporada. El usuario asume simultáneamente los roles de **Entrenador (Director Técnico)** y **Director Deportivo**, tomando todas las decisiones tácticas, financieras, contractuales e institucionales que determinan el éxito o el fracaso de su institución:

1. **Gestión Integral de Plantilla, Estado Físico y Contratos (`squad-manager.js`, `medical.js`, `progression.js`):**
   - Administración completa de convocatorias (11 titulares y banquillo de suplentes), con opción de alineación automática inteligente (_Mejor XI Disponible_) que respeta lesiones, sanciones y posiciones naturales.
   - Monitoreo continuo de atributos base (`RIT` Ritmo, `TIR` Tiro, `PAS` Pase, `DEF` Defensa), media global (`OVR`), moral individual, desgaste físico acumulado (`stamina`) y edad.
   - Gestión disciplinaria y médica: bajas por lesión con tiempos de recuperación jornada a jornada, acumulación de tarjetas amarillas (suspensión automática al llegar a 5 amarillas en liga) y tarjetas rojas directas.
   - Negociación de renovaciones contractuales antes de que los futbolistas queden libres al cierre de cada temporada.

2. **Pizarra Táctica y Dirección de Partido en Vivo (`match-live.js`, `tactics-roles.js`, `pitch-renderer.js`):**
   - Configuración visual de sistemas tácticos (`4-3-3`, `4-4-2`, `3-5-2`, `4-2-3-1`, etc.) con visualización de camisetas personalizadas en primera y segunda equipación, dorsales y alertas visuales cuando un futbolista juega fuera de su demarcación natural (aplicando penalización táctica realista).
   - Ajuste fino mediante controles deslizantes (_sliders_) de **Mentalidad** (bloque defensivo ultra-cerrado hasta vocación ofensiva total), **Ritmo de Circulación** (posesión pausada hasta transiciones vertiginosas) e **Intensidad de Presión** (repliegue en campo propio hasta presión alta tras pérdida).
   - **Simulación en Vivo Tick a Tick:** Visualización cenital 2D en HTML5 Canvas con el movimiento continuo de los 22 futbolistas y el balón, marcador en tiempo real, barra dinámica de posesión, conteo de remates y faltas, banners animados de gol, efectos de sonido sintetizados mediante Web Audio API y crónica minuto a minuto.
   - **Intervención en Tiempo Real y Simulación Rápida:** Posibilidad de cambiar la mentalidad del equipo sin detener el reloj o pausar el encuentro para realizar hasta 5 sustituciones tácticas. Para avanzar rápido entre jornadas, incluye **Simulación Rápida** (`quick-sim.js`) y simulación de ligas IA (`competitions.js`) ponderadas por los 11 titulares reales, su forma física, moral y penalizaciones fuera de puesto.

3. **Mercado Global, Valoración Dinámica y Economía (`transfers.js`, `market-advanced.js`, `economy-market.js`, `stadium.js`):**
   - Buscador mundial interactivo con filtros combinables por liga o país, demarcación (`POR`, `DEF`, `MED`, `DEL`), rango de edad (`Sub-21`, `Plenitud 22-28`, `Veteranos 29+`), media mínima (`OVR`) y búsqueda textual por nombre de jugador o club.
   - **Motor de Valoración Dinámica con Desglose Transparente:** Escala exponencial calibrada al fútbol moderno (`120 M€ – 200 M€` para superestrellas `90–95 OVR`) con etiquetas visuales que explican cada rebaja o sobrecoste en tiempo real (contrato por expirar, jugador descontento, lesión, promesa Sub-21, descuento del ojeador y efecto _Deadline Day_).
   - **Negociación Interactiva y Mercado Vivo de IA:**
     - _Sala de Negociación:_ Deslizador de oferta personalizada con cálculo de comisión de agente y contraofertas negociables por parte de los clubes vendedores.
     - _Compra directa, Oferta rápida a la baja (-18%) y Cesión por 1 temporada (25%)._
     - _Agentes Libres y Bóveda de Leyendas:_ Contratación directa de agentes libres abonando prima de firma, manteniendo las leyendas históricas protegidas (`legend_vault`) para recompensas especiales y regens élite.
     - _Traspasos Autónomos de IA:_ Los clubes rivales fichan y se refuerzan activamente cada jornada, publicando boletines de mercado en **Despacho y Prensa**.
   - **Balance Financiero por Jornada:** Cálculo automático de ingresos por taquilla (basado en la capacidad del estadio, nivel de infraestructura, confianza de la afición e importancia de la competición) y patrocinadores frente al pago semanal de salarios escalados.

4. **Red de Ojeadores Juveniles, Academia Sub-18 e Infraestructura (`youth-scouting.js`, `staff.js`, `training.js`):**
   - Envío de ojeadores internacionales a distintas regiones del mundo para descubrir prospectos menores de 18 años con rangos estimados de **Potencial (POT)**.
   - Incorporación de promesas mediante beca formativa a la **Academia Sub-18** (cupo de hasta 8 canteranos) y posterior ascenso al primer equipo cuando estén listos para debutar.
   - Asignación de **Planes de Entrenamiento Semanal** (equilibrado, físico, técnico, táctico o recuperación) y **Enfoque Individual** por futbolista (mejora específica de atributos o reentrenamiento hacia una nueva posición en el campo).
   - Inversión en infraestructura del club: ampliación de estadio, mejora del cuerpo médico (acelera recuperación de lesiones y fatiga), red de ojeadores (reduce costos de traspaso) y academia juvenil.

5. **Director Narrativo Contextual, Vestuario y Carrera (`director.js`, `world-longevity.js`, `career-hooks.js`):**
   - **Sistema de Nivel y Perks del Mánager:** El entrenador acumula experiencia (`XP`) por victorias, empates, ascensos de canteranos y mejoras institucionales, subiendo de nivel y obteniendo puntos de habilidad para desbloquear ventajas pasivas (_perks_).
   - **Objetivos de Directiva y Confianza:** Metas deportivas y financieras asignadas al inicio de cada campaña cuya consecución otorga bonificaciones económicas y mantiene alta la confianza de la junta directiva.
   - **Director Narrativo Contextual (`src/ai/director.js`):** Analiza en tiempo real las finanzas del club, moral del vestuario, rachas de resultados, lesiones y prestigio del entrenador para generar eventos dinámicos relevantes (críticas de prensa, conflictos internos, ofertas de otros banquillos y respaldos institucionales) con consecuencias directas en el estado.
   - **Ciclo Generacional Infinito:** Al finalizar cada temporada se celebra la gala de premios, se registran los logros en el **Salón de la Fama**, se retiran los futbolistas veteranos y nacen nuevos jóvenes talentosos (_regens_) para que las partidas puedan extenderse indefinidamente.

6. **Modos de Juego Versátiles (`multiplayer-local.js`, `multiplayer-online.js`):**
   - **Carrera Individual:** Experiencia clásica contra clubes dirigidos por la lógica del juego.
   - **Multijugador Local por Turnos (2 a 6 Mánagers):** Permite que varios amigos jueguen en una misma computadora o dispositivo, alternando turnos jornada a jornada dentro de la misma liga o en ligas distintas, con tabla comparativa de mánagers y duelos directos PvP.
   - **Multijugador Online en la Nube:** Cualquier partida multijugador puede publicarse en la nube generando un **código único de sala de 6 caracteres**. Los demás participantes ingresan ese código desde sus propios navegadores o teléfonos móviles para sincronizar el mundo (con validación estructural y saneamiento anti-XSS), realizar fichajes y disputar la temporada de forma coordinada.

### ¿Cuál es la meta del proyecto?

La meta a mediano y largo plazo de **World Soccer Web Manager** es consolidarse como un simulador de gestión futbolística web gratuito, abierto y técnicamente robusto, evolucionando mediante un plan estructurado por dependencias hacia:

1. **Un universo futbolístico masivo (~280 a 320 clubes):** Escalar a ligas de 16 equipos (30 jornadas por campaña), incorporar Segundas Divisiones en los países principales, clubes invitados del Resto del Mundo, sistema de ascensos y descensos con promociones (_playoffs_) y Copas Continentales con fase de grupos y eliminatorias a ida y vuelta, utilizando siempre **nomenclatura realista libre de infracciones de propiedad intelectual**.
2. **Un motor lógico de simulación táctica por zonas:** Reemplazar la simulación básica por una máquina de estados dividida en zonas del terreno de juego (_Salida, Creación, Tres Cuartos y Área_), duelos individuales de atributos (`1v1`), cálculo estadístico de Goles Esperados (`xG`), ventajas tácticas cruzadas entre estilos de juego y gritos de banda en vivo.
3. **Renderizado gráfico 2.5D fluido a 60 FPS:** Desacoplar por completo el cálculo lógico del motor visual integrando **PixiJS (WebGL)** con interpolación de fotogramas, sombras dinámicas, estelas de balón y controles tácticos interactivos sobre el césped.
4. **Ecosistema multijugador competitivo en tiempo real:** Sincronización delta de bajo consumo de ancho de banda, subastas PvP a ciegas por jugadores estrella, duelos tácticos simultáneos en vivo y clasificación global ELO.

---

## 2. Estado del Proyecto y Dirección de Desarrollo

### Estado Actual

- **Versión actual:** `v0.1.0-alpha`
- **Fase:** `En desarrollo activo — Auditoría Técnica Completada (Seguridad, Determinismo PRNG, Calidad de Código y Economía)`
- **¿El proyecto está terminado?** **No.** El núcleo del juego es completamente jugable de principio a fin a lo largo de múltiples temporadas (10 ligas europeas y sudamericanas, 280 clubes iniciales, copas nacionales, copa continental, copa intercontinental, mercado dinámico, cantera y multijugador local/online). Se han completado con éxito el saneamiento técnico de **Fase 0**, el motor económico/de mercado de **Fase 1** y la **Auditoría de Seguridad, Determinismo y Calidad de Código**, preparando la base para la expansión internacional y el motor táctico.

### Dirección de Desarrollo (Hoja de Ruta por Fases)

| Fase          | Nombre                                           | Estado         | Objetivos Principales                                                                                                                                                                                                                                                                           |
| :------------ | :----------------------------------------------- | :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fase 0**    | **Saneamiento Técnico y Arquitectura Base**      | **Completado** | Unificación de marca a **WSWM 26**, establecimiento de Git Flow (`main` / `developer`), corrección de `transfers.js`, pruebas unitarias con **Vitest**, persistencia asíncrona en **IndexedDB**, ponderación real de titulares en `quick-sim.js` y modularización de vistas en `src/ui/views/`. |
| **Fase 1**    | **Economía, Valoración Dinámica y Mercado Vivo** | **Completado** | Protección de leyendas históricas (`legend_vault`), escala exponencial realista (`120M€–200M€` para OVR 90+), salarios coherentes, motor de valoración dinámica con desglose transparente, sala de negociación interactiva y fichajes autónomos entre clubes de IA.                             |
| **Auditoría** | **Seguridad XSS, PRNG Determinista y Calidad**   | **Completado** | Saneamiento anti-XSS en vistas DOM, migración de credenciales Supabase a variables de entorno (`VITE_SUPABASE_*`), validación remota estricta, PRNG inyectable **Mulberry32**, simulación IA con plantillas reales, PWA _network-first_, director narrativo contextual y **ESLint + Prettier**. |
| **Fase 2**    | **Expansión Mundial, Divisiones y Copas**        | **Siguiente**  | Escalado a ~280-320 clubes con nomenclatura realista sin plagio, ligas de 16 equipos, Segundas Divisiones, ascensos/descensos, Copas Nacionales y torneos continentales con fase de grupos.                                                                                                     |
| **Fase 3**    | **Finanzas del Club, Vestuario y Narrativa**     | Pendiente      | Elección de patrocinadores, Fair Play Financiero, química de plantilla, lesiones musculares por fatiga, gestión de egos y gala del Balón de Oro.                                                                                                                                                |
| **Fase 4**    | **Motor Lógico Táctico (`match-engine.js`)**     | Pendiente      | Simulación por zonas del campo, duelos 1v1 basados en atributos, cálculo de `xG`, sistema táctico piedra-papel-tijera y gritos desde la banda en vivo.                                                                                                                                          |
| **Fase 5**    | **Renderizado 2.5D a 60 FPS con PixiJS**         | Pendiente      | Desacoplamiento total entre lógica y vista, renderizado WebGL en perspectiva 2.5D, interpolación suave, animaciones de disparo y HUD flotante.                                                                                                                                                  |
| **Fase 6**    | **Multijugador Online Competitivo**              | Pendiente      | Sincronización delta eficiente, subastas a ciegas entre mánagers humanos, duelos tácticos simultáneos en vivo y ranking global ELO.                                                                                                                                                             |

---

## 3. Requisitos del Entorno de Desarrollo e Integración

Para clonar, modificar, depurar o integrar nuevas funcionalidades en el código fuente antes de su despliegue en Vercel, se requieren las siguientes herramientas:

### Requisitos de Software Local (Obligatorios)

- **Sistema Operativo:** Windows 10/11, macOS (12+) o distribuciones Linux modernas (Ubuntu 22.04+, Debian, Fedora).
- **Node.js:** Versión `22.12` o superior (recomendado Node.js `22 LTS`). [Descargar Node.js](https://nodejs.org/).
- **Gestor de Paquetes:** `npm` v10.0.0 o superior (incluido automáticamente en la instalación de Node.js).
- **Control de Versiones:** `Git` v2.40+ y/o **GitHub Desktop** configurado con el correo electrónico vinculado a la cuenta de GitHub.
- **Navegador Web Moderno:** Google Chrome, Microsoft Edge, Mozilla Firefox o Brave con soporte nativo para ES Modules, HTML5 Canvas, IndexedDB y Service Workers, además de DevTools (`F12`) para depuración.
- **Editor de Código:** Visual Studio Code (recomendado) con extensiones para JavaScript (ES2024), ESLint, Prettier y vista previa Markdown.

### Requisitos de Servicios en la Nube (Opcionales / Producción)

- **Supabase (Backend Multijugador Online):** Necesario únicamente si deseas levantar tu propia base de datos para salas multijugador online. Requiere crear un proyecto gratuito en [Supabase](https://supabase.com/) con una tabla `wfm_rooms` (campos `room_code`, `season`, `round`, `state_json`, `updated_at`) y configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- **Vercel (Alojamiento y CI/CD):** El repositorio está vinculado a [Vercel](https://vercel.com/) para despliegues automáticos: cada actualización en la rama `main` actualiza la versión pública de producción, mientras que la rama `developer` genera entornos de vista previa (_Preview Deployments_) para pruebas.

---

## 4. Guía de Instalación, Despliegue y Funcionamiento

### A. Acceso y Uso para el Jugador Final (Sin Instalación)

Al estar desplegado en **Vercel**, cualquier usuario puede abrir y jugar **World Soccer Web Manager** de forma inmediata:

Al estar desplegado en Vercel, cualquier usuario puede abrir y jugar World Soccer Web Manager de forma inmediata:

1. **Abrir el Juego:** Ingresa desde tu navegador web (PC o móvil) al enlace público de despliegue en Vercel.
2. **Elegir Modo de Partida en la Portada:**
   - **Carrera Individual:** Explora las ligas europeas (España, Inglaterra, Italia, Alemania, Francia, Portugal, Países Bajos) y sudamericanas (Colombia, Argentina, Brasil), compara el presupuesto inicial, capacidad del estadio y media (`OVR`) de los clubes, y haz clic sobre el equipo elegido para iniciar la temporada.
   - **Crear Sala Amigos (2-6):** Añade entre 2 y 6 perfiles de entrenador, personaliza sus nombres, elige un club para cada participante e inicia la partida compartida. Una vez dentro del menú principal, podrás pulsar _"Publicar Sala Online"_ para subir la partida a la nube y obtener un código de invitación.
   - **Unirse a Sala Online:** Si un amigo ya creó y publicó una sala, selecciona esta pestaña, escribe el código de 6 caracteres (por ejemplo, `WSWM82`), pulsa _"Buscar Sala"_ y elige tu nombre de mánager para conectarte desde tu propio dispositivo.
3. **Instalar como Aplicación Nativa (PWA):**
   - **En Computadora (Chrome / Edge):** Haz clic en el botón de instalación en el extremo derecho de la barra de direcciones para abrir **WSWM 26** en su propia ventana sin barra de navegación.
   - **En Android (Chrome):** Abre el menú (`⋮`) y pulsa _"Instalar aplicación"_ o _"Añadir a pantalla de inicio"_.
   - **En iPhone / iPad (Safari):** Pulsa el botón _"Compartir"_ y selecciona _"Añadir a pantalla de inicio"_.

### B. Instalación Local para Desarrolladores

Si deseas trabajar sobre el código fuente en tu máquina:

1. **Obtener el código y situarse en la rama de desarrollo:**

   ```bash
   git clone https://github.com/Juan-Leyton/World-Soccer-Web-Manager-26.git
   cd World-Soccer-Web-Manager-26
   git checkout Developer
   ```

2. **Instalar las dependencias definidas en `package.json`:**

   ```bash
   npm install
   ```

3. **Configuración de Variables de Entorno (Opcional — Modo Online con Supabase):**
   Copia la plantilla `.env.example` a un archivo `.env` en la raíz del proyecto (ignorado por Git en `.gitignore`) y define tus credenciales públicas de Supabase:

   ```bash
   cp .env.example .env
   ```

   ```env
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=TU_SUPABASE_ANON_KEY
   ```

   _(Si no se define `.env`, el modo carrera individual y el multijugador local funcionan sin restricciones; en despliegues de Vercel, configura estas mismas variables en `Project Settings → Environment Variables`)._

4. **Ejecutar el servidor de desarrollo local:**

   ```bash
   npm run dev
   ```

   Abre `http://localhost:5173` en tu navegador.

5. **Análisis estático, pruebas unitarias y compilación para producción (Verificación previa a Merge):**
   ```bash
   npm run lint
   npm run format
   npm test
   npm run build
   npm run preview
   ```

---

## 5. Tecnologías Utilizadas y Enlaces de Referencia

| Tecnología                           | Rol en el Proyecto                                                                                                                                                | Documentación Oficial                                                                        |
| :----------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **JavaScript (ES2024 / ES Modules)** | Lenguaje principal de toda la lógica de simulación, gestión de estado, algoritmos económicos y control del DOM, sin sobrecarga de frameworks pesados.             | [MDN Web Docs — JavaScript](https://developer.mozilla.org/es/docs/Web/JavaScript)            |
| **Vite 8 & Vitest**                  | Empaquetador de módulos ultrarrápido con soporte nativo para ES Modules, compilación optimizada y runner de pruebas unitarias deterministas.                      | [Documentación de Vite](https://vite.dev/) / [Vitest](https://vitest.dev/)                   |
| **ESLint 10 & Prettier**             | Análisis estático con configuración plana (Flat Config) y formateo automatizado para garantizar calidad y consistencia de código.                                 | [ESLint Docs](https://eslint.org/) / [Prettier Docs](https://prettier.io/)                   |
| **IndexedDB & LocalStorage**         | Almacenamiento asíncrono de alto rendimiento para partidas completas y estados transitorios en memoria RAM durante partidos en vivo.                              | [MDN — IndexedDB API](https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API)           |
| **HTML5 Canvas & SVG Dinámico**      | Renderizado 2D en tiempo real del terreno de juego, movimiento de jugadores y balón (Canvas), además de generación procedural de escudos y camisetas (SVG).       | [MDN — Canvas API](https://developer.mozilla.org/es/docs/Web/API/Canvas_API)                 |
| **Web Audio API**                    | Síntesis de efectos de sonido en tiempo real (silbato del árbitro, golpes de balón, celebraciones de gol) sin necesidad de descargar archivos `.mp3` externos.    | [MDN — Web Audio API](https://developer.mozilla.org/es/docs/Web/API/Web_Audio_API)           |
| **Progressive Web App (PWA)**        | Configuración mediante `manifest.json` y `public/sw.js` (Service Worker _network-first_ para HTML y caché versionada `wswm26-v2`) para instalación y uso offline. | [MDN — Progressive Web Apps](https://developer.mozilla.org/es/docs/Web/Progressive_web_apps) |
| **Supabase**                         | Plataforma Backend-as-a-Service basada en PostgreSQL utilizada para almacenar y sincronizar el estado JSON validado de las salas multijugador online.             | [Documentación de Supabase](https://supabase.com/docs)                                       |
| **Vercel**                           | Plataforma de alojamiento en la nube y despliegue continuo (CI/CD) integrada con GitHub para servir la aplicación globalmente mediante CDN.                       | [Documentación de Vercel](https://vercel.com/docs)                                           |

---

## 6. Arquitectura Detallada del Proyecto

El código fuente de **World Soccer Web Manager** está estructurado bajo una arquitectura modular separada por responsabilidades dentro del directorio `src/`, complementada por pruebas unitarias en `tests/` y especificaciones técnicas en `docs/` (ver también `docs/ARCHITECTURE.md`):

```text
world-soccer-web-manager/
├── docs/
│   ├── ARCHITECTURE.md               # Especificación técnica de arquitectura y contratos de estado
│   └── specs/                        # Especificaciones funcionales y reglas de negocio (Spec-Driven Dev)
├── public/
│   └── sw.js                         # Service Worker PWA (network-first para HTML y caché versionada)
├── tests/
│   ├── transfers.test.js             # Suite de pruebas unitarias de mercado y traspasos (Vitest)
│   └── engine-deterministic.test.js  # Pruebas de determinismo PRNG, simulación IA y validación Supabase
├── src/
│   ├── ai/
│   │   └── director.js               # Motor narrativo contextual: eventos post-partido, vestuario y ofertas
│   ├── core/
│   │   ├── rng.js                    # PRNG determinista Mulberry32 y utilidades estadísticas inyectables
│   │   └── state.js                  # Store central reactivo, suscripciones por slices y conexión IndexedDB singleton
│   ├── data/
│   │   ├── world-database.js         # Catálogo maestro de ligas, clubes, colores, estadios y plantillas
│   │   └── custom-legends.js         # Base de datos de futbolistas históricos y leyendas especiales
│   ├── engine/
│   │   ├── match-live.js             # Simulación tick a tick en vivo, IA rival, tácticas y sustituciones
│   │   ├── quick-sim.js              # Resolución rápida ponderada por los 11 titulares y forma física
│   │   ├── competitions.js           # Generador de calendarios, tablas, copas y simulación IA con XI reales
│   │   ├── transfers.js              # Valoración dinámica exponencial, desglose, compras y ventas
│   │   ├── market-advanced.js        # Sala de negociación interactiva, contraofertas, cesiones y mercado IA
│   │   ├── economy-market.js         # Escala salarial realista, ventanas de fichajes, Deadline Day y sponsors
│   │   ├── progression.js            # Avance de jornada, balance financiero semanal y renovaciones
│   │   ├── season-transition.js      # Cierre de campaña, premios, Salón de la Fama y nueva temporada
│   │   ├── world-longevity.js        # Envejecimiento, retiros por edad y creación de promesas (regens)
│   │   ├── youth-scouting.js         # Ojeo juvenil por regiones y gestión de la Academia Sub-18
│   │   ├── player-development.js     # Pool de agentes libres, cambio de posición y enfoque individual
│   │   ├── medical.js                # Gestión de lesiones, recuperación física y sanciones por tarjetas
│   │   ├── squad-manager.js          # Algoritmo de selección automática del mejor XI disponible
│   │   ├── tactics-roles.js          # Definición de formaciones, coordenadas y penalización fuera de puesto
│   │   ├── staff.js                  # Catálogo y mejoras de cuerpo técnico, ojeadores y estadio
│   │   ├── stadium.js                # Cálculo de asistencia al estadio, porcentaje de lleno y taquilla
│   │   ├── training.js               # Planes de entrenamiento semanal y su impacto en físico/progreso
│   │   ├── career-hooks.js           # Progresión del mánager (XP, niveles, perks) y objetivos de directiva
│   │   ├── multiplayer-local.js      # Gestión de turnos e intercambio de estado entre mánagers locales
│   │   ├── multiplayer-online.js     # Sincronización en la nube con Supabase y saneamiento de mundo remoto
│   │   └── audio.js                  # Sintetizador de efectos de sonido del partido mediante Web Audio API
│   ├── ui/
│   │   ├── dom-manager.js            # Controlador principal de navegación, ciclo de render y eventos globales
│   │   ├── utils/
│   │   │   └── sanitize.js           # Utilidades de escape y saneamiento HTML contra XSS en vistas DOM
│   │   ├── views/
│   │   │   ├── tabs/
│   │   │   │   ├── home-inbox-tabs.js      # Vistas saneadas de Centro de Mando y Sala de Prensa/Inbox
│   │   │   │   ├── squad-tactics-tabs.js   # Vistas saneadas de Plantilla, Contratos y Pizarra Táctica
│   │   │   │   └── staff-transfers-tabs.js # Vistas saneadas de Academia Sub-18, Staff y Mercado
│   │   │   ├── lobby-view.js         # Pantalla inicial de selección de club y salas multijugador
│   │   │   ├── manager-tabs.js       # Barrel de exportación de pestañas operativas del mánager
│   │   │   ├── match-view.js         # Interfaz de partido en vivo, marcador y controles tácticos
│   │   │   └── competitions-view.js  # Tablas de clasificación, copas y calendario internacional
│   │   ├── components/
│   │   │   └── ui-helpers.js         # Badges de OVR, barras de progreso, camisetas SVG y pestañas
│   │   ├── pitch-renderer.js         # Renderizado 2D del campo, líneas, jugadores y balón en Canvas
│   │   ├── match-cinematics.js       # Banners animados de gol en vivo y animación de simulación rápida
│   │   ├── player-modal.js           # Ficha detallada del jugador, desglose de precio y sala de negociación
│   │   ├── badges.js                 # Generador vectorial SVG de escudos personalizados por club
│   │   ├── tactics-extras.js         # Controles complementarios de pizarra e instrucciones tácticas
│   │   ├── world-expansion-ui.js     # Componentes visuales de ligas internacionales y expansión
│   │   └── toast.js                  # Sistema de notificaciones flotantes no intrusivas
│   └── main.js                       # Punto de entrada único (hidratación, UI y registro PWA)
├── .env.example                      # Plantilla de variables de entorno públicas para Supabase
├── .prettierrc                       # Reglas de formato de código de Prettier
├── eslint.config.js                  # Configuración plana de análisis estático ESLint 10
├── index.html                        # Documento HTML5 raíz con metadatos PWA
├── LICENSE.txt                       # Archivo oficial de Licencia MIT
├── manifest.json                     # Manifiesto de aplicación web instalable (WSWM 26)
├── package.json                      # Definición del paquete, dependencias y scripts (Vite, Vitest, ESLint)
└── README.md                         # Documentación técnica y funcional completa del proyecto
```

---

## 7. Historial de Auditoría y Correcciones Técnicas

Durante las fases de saneamiento y auditoría técnica del código base se implementaron las siguientes mejoras estructurales:

- **Saneamiento Anti-XSS y Frontera Segura de Datos (`src/ui/utils/sanitize.js`, `src/engine/multiplayer-online.js`):** Escape de todas las cadenas dinámicas renderizadas en el DOM mediante `escapeHtml` y validación estructural estricta (`sanitizeRemoteWorld`) sobre los mundos descargados desde Supabase.
- **Migración de Credenciales a Variables de Entorno (`.env.example`, `.gitignore`, `multiplayer-online.js`):** Extracción de la URL y clave pública de Supabase hacia `import.meta.env.VITE_SUPABASE_URL` y `import.meta.env.VITE_SUPABASE_ANON_KEY`, desactivando limpiamente el modo online si no están configuradas.
- **Bootstrap Único y Service Worker Seguro (`src/main.js`, `index.html`, `public/sw.js`):** Unificación de la inicialización tras `hydrationReady` y actualización del Service Worker (`wswm26-v2`) con estrategia _network-first_ para navegaciones HTML y exclusión de orígenes externos.
- **PRNG Determinista e Inyectable (`src/core/rng.js`, `tests/engine-deterministic.test.js`):** Implementación de Mulberry32 inyectable en fichajes, simulación rápida, partidos IA y director narrativo para habilitar pruebas unitarias 100 % reproducibles.
- **Simulación de Ligas IA con Plantillas Reales (`src/engine/competitions.js`):** Evaluación de los 11 titulares reales (`evaluateClubLineupStrength`), fatiga y moral en los encuentros disputados entre clubes controlados por la IA.
- **Persistencia Asíncrona sin Bloqueos (`src/core/state.js`):** Guardado principal en IndexedDB con _debounce_ y exclusión del estado efímero `liveMatch` en memoria RAM durante los partidos en vivo.
- **Director Narrativo Contextual y Calidad de Código (`src/ai/director.js`, `eslint.config.js`, `.prettierrc`):** Eventos dinámicos sensibles al estado real del club (finanzas, moral, rachas y lesiones) y verificación continua mediante ESLint 10 y Prettier.

---

## 8. Guía de Colaboración y Flujo de Trabajo (Git Flow)

Las contribuciones de código, reportes de errores y propuestas de diseño son bienvenidas. Para mantener la estabilidad del despliegue continuo en Vercel, todo colaborador debe respetar las siguientes normas:

### 1. Estructura de Ramas

- **`main` (Producción):** Contiene exclusivamente código estable, probado y libre de errores bloqueantes. Esta rama está conectada directamente al dominio público en Vercel. Están prohibidos los _commits_ directos sobre `main`.
- **`developer` (Integración y Pruebas):** Rama principal de desarrollo donde se integran y prueban todas las nuevas características antes de promoverlas a `main`.

### 2. Proceso para Desarrolladores

1. Crea una rama nueva partiendo siempre desde `developer` actualizada, utilizando una convención de nombres clara:
   - `feat/nombre-de-la-funcion` → Para nuevas características (ej. `feat/dynamic-market`).
   - `fix/descripcion-del-bug` → Para corrección de errores (ej. `fix/transfers-inbox-crash`).
   - `refactor/nombre-del-modulo` → Para limpieza o modularización interna (ej. `refactor/split-dom-manager`).
   - `docs/tema` → Para actualizaciones de documentación o especificaciones.
2. **Verificación Previa:** Antes de abrir un Pull Request hacia `developer`, verifica localmente que:
   - El análisis estático (`npm run lint`) finalice con 0 errores y 0 advertencias.
   - Las pruebas unitarias (`npm test`) pasen al 100 %.
   - La compilación de producción (`npm run build`) finalice limpiamente sin errores de sintaxis ni importaciones rotas.

---

## 9. Preguntas Frecuentes (FAQ)

- **¿El juego utiliza Inteligencia Artificial generativa (ChatGPT, Gemini, Claude, etc.) durante las partidas?**
  No. Toda la simulación de partidos, decisiones de fichajes de los clubes rivales y eventos narrativos de `src/ai/director.js` funcionan mediante algoritmos deterministas, probabilidades ponderadas por atributos y evaluación contextual local en el navegador. Esto garantiza que WSWM 26 sea 100 % gratuito, tenga latencia cero y nunca dependa de cuotas o claves de APIs externas.

- **¿Necesito descargar o instalar algún programa para jugar?**
  No. Al estar hospedado en Vercel, el juego funciona directamente desde cualquier navegador web moderno. Si lo deseas, puedes instalarlo como Progressive Web App (PWA) para tener un icono en tu escritorio o pantalla de inicio y jugar sin conexión a internet.

- **¿Por qué los nombres de algunos clubes o competiciones son adaptados?**
  Para respetar los derechos de propiedad intelectual y marcas registradas de ligas, federaciones y clubes profesionales reales, World Soccer Web Manager utiliza nombres inspirados en ciudades reales, colores históricos y tradiciones futbolísticas sin plagiar marcas comerciales.

- **¿Dónde se guardan mis partidas y cómo evito perder mi progreso?**
  En IndexedDB dentro del almacenamiento local de tu navegador web. Si borras los datos del sitio o utilizas el botón _"Nueva Partida"_ dentro del menú lateral, la partida local se reiniciará. En las partidas Multijugador Online, el estado del mundo se respalda en la nube asociado al código de tu sala.

- **¿Puedo jugar con amigos desde distintos celulares o computadoras?**
  Sí. Crea una partida en el modo _"Crear Sala Amigos (2-6)"_, asigna los clubes de cada participante y, dentro del juego, pulsa _"Publicar Sala Online"_. Comparte el código de 6 caracteres con tus amigos para que ingresen desde la opción _"Unirse a Sala Online"_ en sus propios dispositivos.

---

## 10. Derechos de Autor y Licencia

Copyright © 2026 Juan Leyton y colaboradores de **World Soccer Web Manager (WSWM 26)**.

Este proyecto es software libre y de código abierto distribuido bajo los términos de la Licencia MIT:

```text
MIT License

Copyright (c) 2026 Juan Leyton y colaboradores de World Soccer Web Manager (WSWM 26)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
