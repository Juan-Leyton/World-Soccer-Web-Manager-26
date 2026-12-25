import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { completeRoundWithUserResult } from "../../src/engine/competitions.js";
import { calculateMarketValue, buildIncomingOfferPayload, maybeGenerateIncomingOffer } from "../../src/engine/transfers.js";
import { stepLiveMatchSimulation } from "../../src/engine/match-live.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function makePlayersForClub(prefix, clubId, count = 15) {
  const positions = ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"];
  const map = {};
  for (let i = 0; i < count; i += 1) {
    const id = `${prefix}_${i}`;
    map[id] = {
      id,
      clubId,
      name: `${prefix.toUpperCase()} ${i}`,
      pos: positions[i % positions.length],
      ovr: 78,
      age: 24,
      starter: i < 11,
      stamina: 95,
      morale: 80
    };
  }
  return map;
}

describe("Especificación 01: Arquitectura, Persistencia y Estado Global", () => {
  it("RN-01: ningún módulo en src/engine/ manipula el DOM (document)", () => {
    const engineDir = path.resolve("src/engine");
    const files = fs.readdirSync(engineDir).filter(f => f.endsWith(".js"));
    const offenders = [];

    for (const file of files) {
      const content = fs.readFileSync(path.join(engineDir, file), "utf8");
      if (/\bdocument\./.test(content)) {
        offenders.push(file);
      }
    }

    expect(offenders).toEqual([]);
  });

  it("RN-02: updateMemory() actualiza liveMatch en RAM sin disparar persistencia", () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", {
      setItem,
      getItem: vi.fn(() => null),
      removeItem: vi.fn()
    });

    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch = { homeId: "user", awayId: "rival", minute: 12, gh: 1, ga: 0 };
    });

    expect(store.get().liveMatch?.minute).toBe(12);
    expect(store.get().liveMatch?.gh).toBe(1);
    expect(setItem).not.toHaveBeenCalled();

    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch = null;
    });
  });

  it("Escenario 1.3: stepLiveMatchSimulation no persiste por tick y sí ejecuta flush al finalizar el partido", () => {
    const flushSpy = vi.spyOn(store, "flush").mockImplementation(() => {});
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", {
      setItem,
      getItem: vi.fn(() => null),
      removeItem: vi.fn()
    });

    const makeAgent = (id, x, y, posType = "MED") => ({
      agentId: id,
      playerId: id,
      name: id,
      posType,
      isWide: false,
      ovr: 78,
      stamina: 95,
      homeX: x,
      homeY: y,
      x,
      y,
      driftY: 0,
      sprintBoost: 0,
      isMoving: false,
      expelled: false,
      yellowCard: false,
      highlightTimer: 0
    });

    store.updateMemory(["liveMatch", "userClubId", "clubs"], draft => {
      draft.userClubId = "home";
      draft.clubs = {
        home: { id: "home", name: "Home FC", ovr: 78, formation: "4-3-3" },
        away: { id: "away", name: "Away FC", ovr: 78, formation: "4-3-3" }
      };
      draft.liveMatch = {
        homeId: "home",
        awayId: "away",
        homeName: "Home FC",
        awayName: "Away FC",
        compId: "league_1",
        minute: 10,
        seconds: 0,
        gh: 0,
        ga: 0,
        paused: false,
        finished: false,
        isKnockout: false,
        homeTactic: "Equilibrado",
        awayTactic: "Equilibrado",
        ball: { x: 0.5, y: 0.5, vx: 0, vy: 0, ownerTeam: "home", ownerIdx: 0 },
        homeAgents: [makeAgent("h0", 0.5, 0.5, "MED")],
        awayAgents: [makeAgent("a0", 0.7, 0.5, "DEF")],
        stats: { homePoss: 0, awayPoss: 0, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0 },
        events: []
      };
    });

    const rng = createSeededRng(42);
    stepLiveMatchSimulation(null, rng);
    stepLiveMatchSimulation(null, rng);

    expect(store.get().liveMatch?.tickCount).toBe(2);
    expect(flushSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();

    // Forzar cierre pasado el minuto 90 y verificar que sí persiste el resultado final
    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch.minute = 91;
    });
    stepLiveMatchSimulation(null, rng);

    expect(store.get().liveMatch?.finished).toBe(true);
    expect(flushSpy).toHaveBeenCalledTimes(1);

    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch = null;
    });
  });

  it("RN-03: mantiene budget finito e inicializa inbox como arreglo cuando es indefinido", () => {
    store.updateMemory(["userClubId", "clubs", "players", "budget", "inbox", "season"], draft => {
      draft.season = 1;
      draft.userClubId = "user";
      draft.budget = 12500000;
      draft.inbox = undefined;
      draft.clubs = {
        user: { id: "user", name: "User FC", ovr: 78 },
        rival: { id: "rival", name: "Rival FC", ovr: 77 }
      };
      draft.players = makePlayersForClub("u", "user", 16);
    });

    maybeGenerateIncomingOffer({ rng: () => 0.05, now: () => 1001 });

    const state = store.get();
    expect(typeof state.budget).toBe("number");
    expect(Number.isFinite(state.budget)).toBe(true);
    expect(Array.isArray(state.inbox)).toBe(true);
  });

  it("RN-04: mantiene sincronizado otherLeagues al avanzar jornada en league_1", () => {
    store.updateMemory(["userClubId", "clubs", "players", "competitions", "isMultiplayer", "mpManagers"], draft => {
      draft.userClubId = "u1";
      draft.isMultiplayer = false;
      draft.mpManagers = [];
      draft.clubs = {
        u1: { id: "u1", name: "Club U1", leagueId: "esp_1", ovr: 80 },
        u2: { id: "u2", name: "Club U2", leagueId: "esp_1", ovr: 78 },
        o1: { id: "o1", name: "Club O1", leagueId: "eng_1", ovr: 81 },
        o2: { id: "o2", name: "Club O2", leagueId: "eng_1", ovr: 79 }
      };
      draft.players = {
        ...makePlayersForClub("u1", "u1", 11),
        ...makePlayersForClub("u2", "u2", 11),
        ...makePlayersForClub("o1", "o1", 11),
        ...makePlayersForClub("o2", "o2", 11)
      };
      draft.competitions = {
        league_1: {
          id: "league_1",
          name: "Liga Principal",
          currentRound: 0,
          playedThisRound: {},
          schedule: [[["u1", "u2"]], [["u2", "u1"]]],
          standings: {
            u1: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 },
            u2: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }
          }
        },
        otherLeagues: {
          eng_1: {
            id: "eng_1",
            name: "Liga Secundaria",
            currentRound: 0,
            schedule: [[["o1", "o2"]], [["o2", "o1"]]],
            standings: {
              o1: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 },
              o2: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }
            }
          }
        },
        cup_1: null,
        cont_1: null,
        cont_challenge: null,
        cont_2: null,
        cont_2_challenge: null,
        clubWorldCup: null,
        leagueCoefficients: {}
      };
    });

    const rng = createSeededRng(101);
    completeRoundWithUserResult("u1", "u2", 2, 1, "league_1", { rng });

    const comps = store.get().competitions;
    expect(comps.league_1.currentRound).toBe(1);
    expect(comps.otherLeagues.eng_1.currentRound).toBe(1);
  });

  it("RN-05: genera oferta entrante con 1.12x valor de mercado solo con >13 jugadores y prob <28%", () => {
    const baseState = {
      season: 1,
      userClubId: "user",
      clubs: {
        user: { id: "user", name: "User FC", ovr: 80 },
        buyer: { id: "buyer", name: "Buyer FC", ovr: 82 }
      },
      players: makePlayersForClub("u", "user", 18)
    };

    const rejectedByRoll = buildIncomingOfferPayload(baseState, { rng: () => 0.28, now: () => 500 });
    expect(rejectedByRoll).toBeNull();

    const smallState = { ...baseState, players: makePlayersForClub("u", "user", 13) };
    const rejectedBySize = buildIncomingOfferPayload(smallState, { rng: () => 0.01, now: () => 500 });
    expect(rejectedBySize).toBeNull();

    const offer = buildIncomingOfferPayload(baseState, { rng: () => 0.05, now: () => 777 });
    expect(offer).not.toBeNull();
    expect(offer.type).toBe("transfer_offer");

    const target = baseState.players[offer.playerId];
    const expectedAmount = Math.round(calculateMarketValue(target, 1, baseState) * 1.12);
    expect(offer.offerAmount).toBe(expectedAmount);
  });
});
