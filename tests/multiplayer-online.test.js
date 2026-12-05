import { describe, it, expect, beforeEach } from "vitest";

const memStorage = {};
globalThis.localStorage = {
  getItem: key => memStorage[key] ?? null,
  setItem: (key, val) => {
    memStorage[key] = String(val);
  },
  removeItem: key => {
    delete memStorage[key];
  },
  clear: () => {
    Object.keys(memStorage).forEach(k => delete memStorage[k]);
  }
};

import { store } from "../src/core/state.js";
import { sanitizeRemoteWorld, joinOnlineRoomAsManager } from "../src/engine/multiplayer-online.js";

describe("Sincronización Multijugador Online (multiplayer-online.js)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
  });

  it("no corrompe ni duplica entidades HTML al sincronizar dos veces un club con apóstrofe y &", () => {
    const clubName = "Borussia M'gladbach & Co";
    const playerName = "O'Neill & Silva";
    const managerName = "Mánager 'El Jefe' & Cía";

    const rawWorld = {
      season: 2,
      clubs: {
        club_bmg: {
          id: "club_bmg",
          name: clubName,
          budget: 45000000
        }
      },
      players: {
        p_1: {
          id: "p_1",
          name: playerName,
          clubId: "club_bmg",
          starter: true,
          ovr: 82
        }
      },
      competitions: {
        league_1: {
          id: "league_1",
          currentRound: 3,
          schedule: []
        }
      },
      mpManagers: [
        {
          id: "mgr_1",
          name: managerName,
          clubId: "club_bmg",
          budget: 45000000,
          boardConfidence: 85
        }
      ],
      hallOfFame: [],
      youthAcademy: []
    };

    const roomRow = {
      room_code: "TEST26",
      host_name: managerName,
      updated_at: "2026-12-04T00:00:00.000Z",
      state_json: rawWorld
    };

    // Primera sincronización
    const firstSync = sanitizeRemoteWorld(rawWorld);
    expect(firstSync).not.toBeNull();
    expect(firstSync.clubs.club_bmg.name).toBe(clubName);
    expect(firstSync.players.p_1.name).toBe(playerName);
    expect(firstSync.players.p_1.starter).toBe(true);
    expect(firstSync.mpManagers[0].name).toBe(managerName);

    const join1 = joinOnlineRoomAsManager(roomRow, "mgr_1");
    expect(join1.ok).toBe(true);
    expect(store.get().clubs.club_bmg.name).toBe(clubName);

    // Segunda sincronización consecutiva usando el estado ya sincronizado
    const secondSync = sanitizeRemoteWorld(firstSync);
    expect(secondSync).not.toBeNull();
    expect(secondSync.clubs.club_bmg.name).toBe(clubName);
    expect(secondSync.clubs.club_bmg.name).not.toContain("&amp;");
    expect(secondSync.clubs.club_bmg.name).not.toContain("&#39;");

    const join2 = joinOnlineRoomAsManager(
      { ...roomRow, state_json: secondSync, updated_at: "2026-12-04T00:05:00.000Z" },
      "mgr_1"
    );
    expect(join2.ok).toBe(true);
    expect(store.get().clubs.club_bmg.name).toBe(clubName);
    expect(store.get().players.p_1.name).toBe(playerName);
    expect(store.get().mpManagers[0].name).toBe(managerName);
  });

  it("valida estructura y tipos en sanitizeRemoteWorld sin mutar strings", () => {
    expect(sanitizeRemoteWorld(null)).toBeNull();
    expect(sanitizeRemoteWorld({ clubs: {}, players: {}, mpManagers: [], competitions: {} })).toBeNull();

    const valid = sanitizeRemoteWorld({
      season: NaN,
      clubs: { c1: { name: "Newell's", budget: Infinity } },
      players: { p1: { name: "D'Alessandro" } },
      competitions: { league_1: { currentRound: 0 } },
      mpManagers: [{ id: "m1", name: "Coach", clubId: "c1" }]
    });

    expect(valid).not.toBeNull();
    expect(valid.season).toBe(1);
    expect(valid.clubs.c1.name).toBe("Newell's");
    expect(valid.clubs.c1.budget).toBe(0);
    expect(valid.players.p1.name).toBe("D'Alessandro");
  });
});
