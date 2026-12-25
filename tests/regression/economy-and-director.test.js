import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { processRoundProgression } from "../../src/engine/progression.js";
import { maybeGenerateManagerJobOffer, buildContextualEvent } from "../../src/ai/director.js";

describe("Regresión Micro-bloque 5: deuda real y eventos sin doble escape", () => {
  it("refleja deuda negativa real al descontar gastos superiores a ingresos y presupuesto", () => {
    store.updateMemory(
      ["userClubId", "clubs", "players", "budget", "staff", "boardConfidence", "lastMatchWon", "inbox", "season"],
      draft => {
        draft.season = 1;
        draft.userClubId = "user";
        draft.budget = 100000;
        draft.boardConfidence = 50;
        draft.lastMatchWon = false;
        draft.staff = { fitness: 3, scout: 3, youth: 3, stadium: 1 };
        draft.inbox = [];
        draft.clubs = {
          user: { id: "user", name: "Club Endeudado", ovr: 84, sponsorId: "sp_local" }
        };
        const players = {};
        for (let i = 0; i < 15; i += 1) {
          players[`p_${i}`] = {
            id: `p_${i}`,
            clubId: "user",
            name: `Jugador ${i}`,
            pos: "MED",
            ovr: 84,
            age: 26,
            wage: 250000,
            starter: i < 11,
            stamina: 90,
            contractYears: 2
          };
        }
        draft.players = players;
      }
    );

    processRoundProgression(false);

    const stateAfter = store.get();
    expect(stateAfter.lastFinanceReport.netBalance).toBeLessThan(0);
    expect(stateAfter.budget).toBe(100000 + stateAfter.lastFinanceReport.netBalance);
    expect(stateAfter.budget).toBeLessThan(0);
  });

  it("no aplica doble escape ni etiquetas HTML literales en ofertas de trabajo del director", () => {
    const state = {
      season: 2,
      userClubId: "user",
      trophies: [{ title: "Liga", season: 1 }],
      managerProfile: { level: 3 },
      mpManagers: [],
      clubs: {
        user: { id: "user", name: "Newell's & Co", leagueId: "arg_1", ovr: 76 },
        suitor: {
          id: "suitor",
          name: "Borussia M'gladbach & Sons",
          leagueId: "ger_1",
          leagueName: "Liga <Alemania>",
          country: "Alemania",
          flag: "🇩🇪",
          ovr: 82,
          budget: 55000000
        }
      },
      players: {},
      inbox: []
    };

    const offer = maybeGenerateManagerJobOffer(state, { rng: () => 0.01, now: () => 123456 });

    expect(offer).not.toBeNull();
    expect(offer.title).toContain("Borussia M'gladbach & Sons");
    expect(offer.title).not.toContain("&#39;");
    expect(offer.title).not.toContain("&amp;");
    expect(offer.body).toContain("Borussia M'gladbach & Sons");
    expect(offer.body).not.toContain("&#39;");
    expect(offer.body).not.toContain("&amp;");
    expect(offer.body).not.toMatch(/<\/?(b|i|br)\b/i);
    expect(offer.choices[0].label).toContain("Borussia M'gladbach & Sons");
    expect(offer.choices[0].label).not.toContain("&#39;");
    expect(offer.choices[0].label).not.toContain("&amp;");
  });

  it("no escapa previamente nombres de club en eventos contextuales del director", () => {
    const state = {
      season: 1,
      userClubId: "user",
      trophies: [],
      managerProfile: { level: 1 },
      budget: 5000000,
      boardConfidence: 80,
      careerStats: { currentStreak: 0 },
      clubs: {
        user: { id: "user", name: "Newell's Old Boys", country: "Argentina", ovr: 78 }
      },
      players: {},
      inbox: []
    };

    const ev = buildContextualEvent(state, { rng: () => 0.01, now: () => 654321 });

    expect(ev.title).not.toContain("&#39;");
    expect(ev.body).not.toContain("&#39;");
  });
});
