import { describe, it, expect, beforeEach } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { simulateQuickMatch } from "../../src/engine/quick-sim.js";

function makeStarter(id, clubId, pos, ovr = 80, stamina = 95, morale = 75) {
  return { id, clubId, name: `P${id}`, pos, ovr, starter: true, stamina, morale };
}

function resetState() {
  store.updateMemory(
    ["userClubId", "clubs", "players", "competitions", "careerStats", "lastMatchWon"],
    draft => {
      draft.userClubId = "user";
      draft.clubs = {
        user: {
          id: "user",
          name: "User FC",
          leagueId: "esp_1",
          ovr: 80,
          formation: "4-3-3",
          country: "España"
        },
        rival: {
          id: "rival",
          name: "Rival FC",
          leagueId: "esp_1",
          ovr: 80,
          formation: "4-3-3",
          country: "España"
        }
      };
      const players = {};
      ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"].forEach((pos, i) => {
        players[`u_${i}`] = makeStarter(`u_${i}`, "user", pos, 80, 95, 75);
      });
      draft.players = players;
      draft.competitions = {
        league_1: {
          id: "league_1",
          name: "Liga",
          country: "España",
          tier: 1,
          type: "league",
          schedule: [[["rival", "user"]]],
          currentRound: 0,
          playedThisRound: {},
          standings: {
            user: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 },
            rival: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }
          }
        },
        otherLeagues: {},
        cup_1: null,
        cont_1: null,
        cont_challenge: null,
        cont_2: null,
        cont_2_challenge: null,
        clubWorldCup: null,
        leagueCoefficients: {}
      };
      draft.careerStats = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
      draft.lastMatchWon = null;
    }
  );
}

function career() {
  const s = store.get();
  return s.careerStats;
}

describe("REG-01 / REG-02: registro de estadísticas de carrera (usuario visitante)", () => {
  beforeEach(resetState);

  it("REG-01: visitante pierde 0-2 -> careerStats suma 0 gf, 2 ga, 1 derrota y lastMatchWon = false", () => {
    simulateQuickMatch({ rng: createSeededRng(1) });
    const cs = career();
    expect(cs.played).toBe(1);
    expect(cs.gf).toBe(0);
    expect(cs.ga).toBe(2);
    expect(cs.wins).toBe(0);
    expect(cs.draws).toBe(0);
    expect(cs.losses).toBe(1);
    expect(store.get().lastMatchWon).toBe(false);
  });

  it("REG-02: visitante gana 2-0 -> careerStats suma 2 gf, 0 ga, 1 victoria y lastMatchWon = true", () => {
    simulateQuickMatch({ rng: createSeededRng(9) });
    const cs = career();
    expect(cs.played).toBe(1);
    expect(cs.gf).toBe(2);
    expect(cs.ga).toBe(0);
    expect(cs.wins).toBe(1);
    expect(cs.draws).toBe(0);
    expect(cs.losses).toBe(0);
    expect(store.get().lastMatchWon).toBe(true);
  });
});
