import { store } from "../core/state.js";
import { pickRandom } from "../core/rng.js";
import { switchActiveManager, syncCurrentManagerSnapshot } from "./multiplayer-local.js";

const SUPABASE_URL = (import.meta.env?.VITE_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY || "").trim();
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".split("");

let pollTimer = null;
let lastRemoteUpdatedAt = null;

function sanitizeDeep(value, depth = 0) {
  if (depth > 15 || value === null || value === undefined) return value;
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (Array.isArray(value)) {
    return value.map(item => sanitizeDeep(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      clean[k] = sanitizeDeep(v, depth + 1);
    }
    return clean;
  }
  return undefined;
}

export function sanitizeRemoteWorld(rawWorld) {
  if (!rawWorld || typeof rawWorld !== "object") return null;
  if (!rawWorld.clubs || typeof rawWorld.clubs !== "object" || Array.isArray(rawWorld.clubs)) return null;
  if (!rawWorld.players || typeof rawWorld.players !== "object" || Array.isArray(rawWorld.players))
    return null;
  if (
    !Array.isArray(rawWorld.mpManagers) ||
    rawWorld.mpManagers.length === 0 ||
    rawWorld.mpManagers.length > 8
  )
    return null;
  if (
    !rawWorld.competitions ||
    typeof rawWorld.competitions !== "object" ||
    Array.isArray(rawWorld.competitions)
  )
    return null;

  const clean = sanitizeDeep(rawWorld);

  const clubEntries = Object.entries(clean.clubs);
  if (clubEntries.length === 0) return null;
  for (const [cid, club] of clubEntries) {
    if (!club || typeof club !== "object" || typeof club.name !== "string") return null;
    club.id = typeof club.id === "string" ? club.id : cid;
  }

  for (const [pid, player] of Object.entries(clean.players)) {
    if (!player || typeof player !== "object" || typeof player.name !== "string") return null;
    player.id = typeof player.id === "string" ? player.id : pid;
  }

  for (const mgr of clean.mpManagers) {
    if (!mgr || typeof mgr !== "object" || typeof mgr.id !== "string" || typeof mgr.name !== "string")
      return null;
    if (typeof mgr.clubId !== "string" || !clean.clubs[mgr.clubId]) return null;
  }

  if (!clean.competitions.league_1 || typeof clean.competitions.league_1 !== "object") return null;

  clean.season = Number.isFinite(Number(clean.season)) ? Math.max(1, Number(clean.season)) : 1;
  clean.hallOfFame = Array.isArray(clean.hallOfFame) ? clean.hallOfFame : [];
  clean.youthAcademy = Array.isArray(clean.youthAcademy) ? clean.youthAcademy : [];
  return clean;
}

export function isOnlineConfigured() {
  return (
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("TU_SUPABASE_URL") &&
    SUPABASE_ANON_KEY.length > 20
  );
}

function generateRoomCode(rng = Math.random) {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += pickRandom(ROOM_ALPHABET, rng);
  }
  return code;
}

function buildSerializableWorld(state) {
  return {
    season: state.season || 1,
    clubs: state.clubs,
    players: state.players,
    competitions: state.competitions,
    mpManagers: state.mpManagers,
    hallOfFame: state.hallOfFame || [],
    youthAcademy: state.youthAcademy || []
  };
}

async function supabaseFetch(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function createOnlineRoom() {
  if (!isOnlineConfigured()) {
    return {
      ok: false,
      msg: "Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu archivo .env primero."
    };
  }

  syncCurrentManagerSnapshot();
  const state = store.get();
  if (!state.isMultiplayer || !state.mpManagers?.length) {
    return { ok: false, msg: "Inicia primero una Carrera con Amigos (2–6 mánagers)." };
  }

  const roomCode = generateRoomCode();
  const myManagerId = state.mpManagers[state.activeManagerIndex || 0]?.id || "mgr_1";
  const payload = {
    room_code: roomCode,
    host_name: state.mpManagers[0]?.name || "Host",
    season: state.season || 1,
    round: (state.competitions?.league_1?.currentRound || 0) + 1,
    state_json: buildSerializableWorld(state),
    updated_at: new Date().toISOString()
  };

  try {
    const rows = await supabaseFetch("wfm_rooms", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    lastRemoteUpdatedAt = rows?.[0]?.updated_at || payload.updated_at;

    store.update(["onlineRoomCode", "onlineMyManagerId"], draft => {
      draft.onlineRoomCode = roomCode;
      draft.onlineMyManagerId = myManagerId;
    });

    startOnlineAutoSync();
    return {
      ok: true,
      code: roomCode,
      msg: `☁️ Sala Online creada: ${roomCode}. ¡Compártela con tus amigos!`
    };
  } catch (err) {
    return { ok: false, msg: `Error al crear sala: ${err.message}` };
  }
}

export async function fetchOnlineRoom(rawCode) {
  if (!isOnlineConfigured()) {
    return { ok: false, msg: "Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY." };
  }

  const code = (rawCode || "").trim().toUpperCase();
  if (code.length < 4) {
    return { ok: false, msg: "Ingresa un código de sala válido." };
  }

  try {
    const rows = await supabaseFetch(`wfm_rooms?room_code=eq.${encodeURIComponent(code)}&select=*`);
    if (!rows || !rows.length) {
      return { ok: false, msg: `No existe ninguna sala con el código ${code}.` };
    }
    const room = { ...rows[0] };
    if (room.host_name !== undefined && typeof room.host_name !== "string") {
      room.host_name = "Host";
    }
    if (room.state_json) {
      const cleanWorld = sanitizeRemoteWorld(room.state_json);
      if (!cleanWorld) {
        return { ok: false, msg: "La sala contiene datos corruptos o inválidos." };
      }
      room.state_json = cleanWorld;
    }
    return { ok: true, room };
  } catch (err) {
    return { ok: false, msg: `Error conectando a la sala: ${err.message}` };
  }
}

export function joinOnlineRoomAsManager(roomRow, managerId) {
  const world = sanitizeRemoteWorld(roomRow?.state_json);
  if (!world) {
    return { ok: false, msg: "La sala no contiene datos válidos." };
  }

  const mgrIdx = world.mpManagers.findIndex(m => m.id === managerId);
  if (mgrIdx < 0) {
    return { ok: false, msg: "Mánager no encontrado en la sala." };
  }

  lastRemoteUpdatedAt = roomRow.updated_at;

  store.update(
    [
      "isMultiplayer",
      "onlineRoomCode",
      "onlineMyManagerId",
      "season",
      "clubs",
      "players",
      "competitions",
      "mpManagers",
      "hallOfFame",
      "activeManagerIndex",
      "userClubId",
      "activeTab"
    ],
    draft => {
      draft.isMultiplayer = true;
      draft.onlineRoomCode = roomRow.room_code;
      draft.onlineMyManagerId = managerId;
      draft.season = world.season || 1;
      draft.clubs = world.clubs;
      draft.players = world.players;
      draft.competitions = world.competitions;
      draft.mpManagers = world.mpManagers;
      draft.hallOfFame = world.hallOfFame || [];
      draft.activeManagerIndex = mgrIdx;
      draft.userClubId = world.mpManagers[mgrIdx].clubId;
      draft.activeTab = "home";
    }
  );

  switchActiveManager(mgrIdx);
  startOnlineAutoSync();

  const mgr = world.mpManagers[mgrIdx];
  return { ok: true, msg: `🌐 Conectado a sala ${roomRow.room_code} como ${mgr.name}` };
}

export async function pushOnlineWorldState() {
  const state = store.get();
  if (!state.onlineRoomCode || !isOnlineConfigured()) return { ok: false };

  syncCurrentManagerSnapshot();
  const updatedState = store.get();
  const nowIso = new Date().toISOString();

  try {
    await supabaseFetch(`wfm_rooms?room_code=eq.${encodeURIComponent(state.onlineRoomCode)}`, {
      method: "PATCH",
      body: JSON.stringify({
        season: updatedState.season || 1,
        round: (updatedState.competitions?.league_1?.currentRound || 0) + 1,
        state_json: buildSerializableWorld(updatedState),
        updated_at: nowIso
      })
    });
    lastRemoteUpdatedAt = nowIso;
    return { ok: true };
  } catch (err) {
    console.warn("Error subiendo estado online:", err);
    return { ok: false };
  }
}

export async function pullOnlineWorldState() {
  const state = store.get();
  if (!state.onlineRoomCode || state.liveMatch || !isOnlineConfigured()) return false;

  try {
    const rows = await supabaseFetch(
      `wfm_rooms?room_code=eq.${encodeURIComponent(state.onlineRoomCode)}&select=*`
    );
    const room = rows?.[0];
    if (!room || !room.updated_at || room.updated_at === lastRemoteUpdatedAt) return false;

    const world = sanitizeRemoteWorld(room.state_json);
    if (!world) return false;

    lastRemoteUpdatedAt = room.updated_at;
    const myId = state.onlineMyManagerId;
    const mgrIdx = Math.max(
      0,
      (world.mpManagers || []).findIndex(m => m.id === myId)
    );
    const myMgr = world.mpManagers?.[mgrIdx];

    store.update(
      [
        "season",
        "clubs",
        "players",
        "competitions",
        "mpManagers",
        "hallOfFame",
        "activeManagerIndex",
        "userClubId",
        "budget",
        "boardConfidence",
        "trainingPlan",
        "staff",
        "managerProfile",
        "careerStats",
        "trophies"
      ],
      draft => {
        draft.season = world.season || 1;
        draft.clubs = world.clubs;
        draft.players = world.players;
        draft.competitions = world.competitions;
        draft.mpManagers = world.mpManagers;
        draft.hallOfFame = world.hallOfFame || [];
        draft.activeManagerIndex = mgrIdx;
        if (myMgr) {
          draft.userClubId = myMgr.clubId;
          draft.budget = myMgr.budget;
          draft.boardConfidence = myMgr.boardConfidence ?? 85;
          draft.trainingPlan = myMgr.trainingPlan || "balanced";
          draft.staff = { ...(myMgr.staff || draft.staff) };
          draft.managerProfile = JSON.parse(JSON.stringify(myMgr.managerProfile || draft.managerProfile));
          draft.careerStats = { ...(myMgr.careerStats || draft.careerStats) };
          draft.trophies = [...(myMgr.trophies || [])];
        }
      }
    );
    return true;
  } catch {
    return false;
  }
}

export function startOnlineAutoSync() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    pullOnlineWorldState();
  }, 6000);
}

export function stopOnlineAutoSync() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
