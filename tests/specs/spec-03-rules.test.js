import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { getDynamicValuationBreakdown, evaluateBuyOffer } from "../../src/engine/transfers.js";
import { maybeTriggerSecretLegendAuction } from "../../src/engine/legends-pool.js";
import { makeLowballOffer, simulateAiMarketActivity } from "../../src/engine/market-advanced.js";
import { processRoundProgression, recordMatchInCareer } from "../../src/engine/progression.js";
import * as economyMarket from "../../src/engine/economy-market.js";
import { buyPlayer } from "../../src/engine/transfers.js";
import { runEndOfSeasonTransition } from "../../src/engine/season-transition.js";
import { resolveInboxChoice } from "../../src/ai/director.js";
import { renderCompetitionsTab } from "../../src/ui/views/competitions-view.js";
import { createSeededRng as seededRng } from "../../src/core/rng.js";

function setupLegendAndMarketState({ budget = 100000000 } = {}) {
  store.updateMemory(
    ["season", "userClubId", "clubs", "players", "budget", "boardConfidence", "inbox", "staff", "careerStats", "lastMatchWon"],
    draft => {
      draft.season = 1;
      draft.userClubId = "user";
      draft.budget = budget;
      draft.boardConfidence = 85;
      draft.lastMatchWon = true;
      draft.staff = { fitness: 1, scout: 1, youth: 1, stadium: 1 };
      draft.careerStats = { played: 10, wins: 7, draws: 2, losses: 1, gf: 20, ga: 8 };
      draft.inbox = [];
      draft.clubs = {
        user: { id: "user", name: "User FC", leagueId: "esp_1", ovr: 84, sponsorId: "sp_local" },
        rival: { id: "rival", name: "Rival FC", leagueId: "eng_1", ovr: 83, sponsorId: "sp_local" },
        rival2: { id: "rival2", name: "Rival 2 FC", leagueId: "ita_1", ovr: 82, sponsorId: "sp_local" }
      };
      draft.players = {
        icon_1: {
          id: "icon_1",
          clubId: "legend_vault",
          name: "Leyenda Uno",
          pos: "DEL",
          ovr: 94,
          age: 26,
          contractYears: 3,
          isWorldIcon: true
        },
        icon_2: {
          id: "icon_2",
          clubId: "legend_vault",
          name: "Leyenda Dos",
          pos: "MED",
          ovr: 92,
          age: 25,
          contractYears: 3,
          isWorldIcon: true
        },
        target_1: {
          id: "target_1",
          clubId: "rival",
          name: "Objetivo Mercado",
          pos: "DEL",
          ovr: 82,
          age: 24,
          contractYears: 2,
          starter: true,
          stamina: 95,
          morale: 80
        },
        target_2: {
          id: "target_2",
          clubId: "rival2",
          name: "Objetivo IA",
          pos: "MED",
          ovr: 80,
          age: 23,
          contractYears: 2,
          starter: false,
          stamina: 95,
          morale: 80
        },
        u_1: {
          id: "u_1",
          clubId: "user",
          name: "User Player",
          pos: "MED",
          ovr: 80,
          age: 26,
          wage: 50000,
          contractYears: 3,
          starter: true,
          stamina: 95,
          morale: 80
        }
      };
    }
  );
}

describe("Especificación 03 — RN-20 (Escenario 3.1): escala élite 120M–200M y determinismo", () => {
  it("calcula eliteBase(ovr) en [120M€, 200M€] para OVR >= 90", () => {
    const p90 = { id: "p90", clubId: "rival", ovr: 90, age: 24, contractYears: 3 };
    const p92 = { id: "p92", clubId: "rival", ovr: 92, age: 24, contractYears: 3 };
    const p95 = { id: "p95", clubId: "rival", ovr: 95, age: 24, contractYears: 3 };
    const p99 = { id: "p99", clubId: "rival", ovr: 99, age: 24, contractYears: 3 };

    expect(getDynamicValuationBreakdown(p90, 1, null).baseValue).toBe(120000000);
    expect(getDynamicValuationBreakdown(p92, 1, null).baseValue).toBe(152000000);
    expect(getDynamicValuationBreakdown(p95, 1, null).baseValue).toBe(200000000);
    expect(getDynamicValuationBreakdown(p99, 1, null).baseValue).toBe(200000000);
  });

  it("evaluateBuyOffer es determinista con createSeededRng", () => {
    setupLegendAndMarketState();
    const state = store.get();

    const r1 = evaluateBuyOffer(state, "target_1", false, createSeededRng(42));
    const r2 = evaluateBuyOffer(state, "target_1", false, createSeededRng(42));

    expect(r1).toEqual(r2);
  });

  it("maybeTriggerSecretLegendAuction acepta rng inyectable y respeta umbral del 14%", () => {
    setupLegendAndMarketState();
    expect(maybeTriggerSecretLegendAuction({ rng: () => 0.99 })).toBe(false);
    expect(store.get().inbox.length).toBe(0);

    const triggered = maybeTriggerSecretLegendAuction({ rng: () => 0.01 });
    expect(triggered).toBe(true);
    expect(store.get().inbox.some(m => m.legendId === "icon_1")).toBe(true);

    // Con la misma semilla, la elección de leyenda es 100% reproducible
    setupLegendAndMarketState();
    const first = maybeTriggerSecretLegendAuction({ rng: () => 0.05 });
    const firstLegend = store.get().inbox[0]?.legendId;

    setupLegendAndMarketState();
    const second = maybeTriggerSecretLegendAuction({ rng: () => 0.05 });
    const secondLegend = store.get().inbox[0]?.legendId;

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(firstLegend).toBe(secondLegend);
  });

  it("makeLowballOffer y simulateAiMarketActivity aceptan rng inyectable y son deterministas", () => {
    setupLegendAndMarketState();
    const failLowball = makeLowballOffer("target_1", { rng: () => 0.99 });
    expect(failLowball.ok).toBe(false);

    setupLegendAndMarketState();
    const okLowball = makeLowballOffer("target_1", { rng: () => 0.01 });
    expect(okLowball.ok).toBe(true);

    setupLegendAndMarketState();
    simulateAiMarketActivity({ rng: () => 0.99 });
    const inboxNoActivity = store.get().inbox.length;
    expect(inboxNoActivity).toBe(0);
  });

  it("processRoundProgression evalúa maybeTriggerSecretLegendAuction({ rng })", () => {
    setupLegendAndMarketState({ budget: 120000000 });
    // Con rng = () => 0.01 la probabilidad entra siempre en el umbral del 14%
    processRoundProgression(true, { rng: () => 0.01 });

    const hasLegendAuction = (store.get().inbox || []).some(m => Boolean(m.legendId));
    expect(hasLegendAuction).toBe(true);
  });
});

describe("Especificación 03 — RN-25: elección de 3 patrocinadores por temporada", () => {
  it("genera 3 ofertas (Seguro / Equilibrado / Bonos) en state.sponsorOffers y un evento en inbox", () => {
    expect(typeof economyMarket.generateSeasonSponsorOffers).toBe("function");
    setupLegendAndMarketState();

    const result = economyMarket.generateSeasonSponsorOffers({ now: () => 2026 });
    const state = store.get();

    expect(Array.isArray(state.sponsorOffers)).toBe(true);
    expect(state.sponsorOffers).toHaveLength(3);

    const [fixed, balanced, bonus] = state.sponsorOffers;
    expect(fixed.tier).toBe("fixed");
    expect(balanced.tier).toBe("balanced");
    expect(bonus.tier).toBe("bonus");

    // Proporciones exactas de RN-25 respecto al contrato base (equilibrado = 1.00x / 1.00x)
    expect(fixed.weekly).toBe(Math.round(balanced.weekly * 1.2));
    expect(fixed.winBonus).toBe(Math.round(balanced.winBonus * 0.4));
    expect(bonus.weekly).toBe(Math.round(balanced.weekly * 0.65));
    expect(bonus.winBonus).toBe(Math.round(balanced.winBonus * 1.85));

    // Mientras no se elija, queda activo el contrato Seguro por defecto
    expect(state.clubs.user.activeSponsorOffer?.id).toBe(fixed.id);

    // Evento obligatorio en inbox con las 3 opciones elegibles
    const ev = state.inbox.find(m => m.type === "sponsor_selection");
    expect(ev).toBeDefined();
    expect(ev.resolved).toBe(false);
    expect(ev.choices).toHaveLength(3);
    expect(result.offers).toHaveLength(3);
  });

  it("permite seleccionar un patrocinador desde inbox, actualiza el contrato activo y resuelve el evento", () => {
    expect(typeof economyMarket.generateSeasonSponsorOffers).toBe("function");
    setupLegendAndMarketState();

    economyMarket.generateSeasonSponsorOffers({ now: () => 2027 });
    const ev = store.get().inbox.find(m => m.type === "sponsor_selection");
    const bonusOffer = store.get().sponsorOffers[2];

    resolveInboxChoice(ev.id, 2);

    const stateAfter = store.get();
    const resolvedEv = stateAfter.inbox.find(m => m.id === ev.id);

    expect(stateAfter.clubs.user.activeSponsorOffer?.id).toBe(bonusOffer.id);
    expect(stateAfter.clubs.user.activeSponsorOffer?.weekly).toBe(bonusOffer.weekly);
    expect(stateAfter.clubs.user.activeSponsorOffer?.winBonus).toBe(bonusOffer.winBonus);
    expect(resolvedEv.resolved).toBe(true);
    expect(resolvedEv.chosenLabel).toBeDefined();
  });
});

describe("Especificación 03 — RN-32 (Escenario 3.6): Gala Balón de Oro Top 3 y Museo clubRecords", () => {
  it("inicializa clubRecords en el store y actualiza récords de partidos y fichajes en texto crudo", () => {
    const initial = store.get();
    expect(initial.clubRecords).toBeDefined();
    expect(initial.clubRecords).toMatchObject({
      unbeatenStreak: expect.any(Number),
      currentUnbeaten: expect.any(Number),
      ballonDorWinners: expect.any(Array)
    });

    store.updateMemory(
      ["season", "userClubId", "clubs", "players", "budget", "staff", "inbox", "careerStats", "clubRecords"],
      draft => {
        draft.season = 1;
        draft.userClubId = "bmg";
        draft.budget = 250000000;
        draft.staff = { fitness: 1, scout: 1, youth: 1, stadium: 1 };
        draft.inbox = [];
        draft.careerStats = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
        draft.clubRecords = {
          biggestWin: null,
          unbeatenStreak: 0,
          currentUnbeaten: 0,
          recordSigning: null,
          recordSale: null,
          topSeasonScorer: null,
          ballonDorWinners: []
        };
        draft.clubs = {
          bmg: { id: "bmg", name: "Borussia M'gladbach", leagueId: "ger_1", ovr: 83 },
          seller: { id: "seller", name: "Seller FC", leagueId: "eng_1", ovr: 82 }
        };
        draft.players = {
          star_buy: {
            id: "star_buy",
            clubId: "seller",
            name: "Cracksito O'Connor",
            pos: "DEL",
            ovr: 91,
            age: 24,
            contractYears: 3,
            starter: true,
            stamina: 95,
            morale: 85
          }
        };
      }
    );

    recordMatchInCareer(6, 0);
    recordMatchInCareer(2, 2);

    const buyRes = buyPlayer("star_buy", true, { rng: seededRng(42), now: () => 9001 });
    expect(buyRes.ok).toBe(true);

    const records = store.get().clubRecords;
    expect(records.biggestWin?.score).toBe("6-0");
    expect(records.biggestWin?.diff).toBe(6);
    expect(records.biggestWin?.clubName).toBe("Borussia M'gladbach");
    expect(records.biggestWin?.clubName).not.toContain("&#39;");
    expect(records.unbeatenStreak).toBe(2);
    expect(records.currentUnbeaten).toBe(2);
    expect(records.recordSigning?.playerName).toBe("Cracksito O'Connor");
    expect(records.recordSigning?.amount).toBeGreaterThan(100000000);
    expect(records.recordSigning?.playerName).not.toContain("&#39;");

    // En src/ui/ sí se escapa HTML al renderizar el Museo
    const html = renderCompetitionsTab(store.get(), "league_1");
    expect(html).toContain("Museo");
    expect(html).toContain("Borussia M&#39;gladbach");
    expect(html).toContain("Cracksito O&#39;Connor");
  });

  it("calcula podio Top 3 de Balón de Oro con bonus de títulos y registra al ganador en clubRecords", () => {
    store.updateMemory(
      [
        "season",
        "userClubId",
        "clubs",
        "players",
        "competitions",
        "budget",
        "boardConfidence",
        "trophies",
        "inbox",
        "clubRecords",
        "lastYouthSeason"
      ],
      draft => {
        draft.season = 1;
        draft.userClubId = "user";
        draft.budget = 50000000;
        draft.boardConfidence = 85;
        draft.trophies = [];
        draft.inbox = [];
        draft.lastYouthSeason = 0;
        draft.clubRecords = {
          biggestWin: null,
          unbeatenStreak: 0,
          currentUnbeaten: 0,
          recordSigning: null,
          recordSale: null,
          topSeasonScorer: null,
          ballonDorWinners: []
        };
        draft.clubs = {
          user: { id: "user", name: "User FC", leagueId: "esp_1", country: "España", tier: 1, ovr: 86 },
          rival: { id: "rival", name: "Rival FC", leagueId: "esp_1", country: "España", tier: 1, ovr: 84 }
        };
        draft.players = {
          p_cont: {
            id: "p_cont",
            clubId: "user",
            name: "Campeón Continental",
            pos: "DEL",
            ovr: 88,
            age: 26,
            goals: 10,
            starter: true,
            stamina: 95,
            morale: 85
          },
          p_none: {
            id: "p_none",
            clubId: "rival",
            name: "Sin Títulos",
            pos: "DEL",
            ovr: 90,
            age: 26,
            goals: 10,
            starter: true,
            stamina: 95,
            morale: 85
          },
          p_third: {
            id: "p_third",
            clubId: "rival",
            name: "Tercer Candidato",
            pos: "MED",
            ovr: 85,
            age: 25,
            goals: 4,
            starter: true,
            stamina: 95,
            morale: 85
          }
        };
        draft.competitions = {
          league_1: {
            id: "league_1",
            realId: "esp_1",
            name: "Liga Test",
            country: "España",
            tier: 1,
            type: "league",
            schedule: [[["user", "rival"]]],
            currentRound: 1,
            playedThisRound: {},
            standings: {
              user: { pj: 1, w: 1, d: 0, l: 0, gf: 2, ga: 0, pts: 3 },
              rival: { pj: 1, w: 0, d: 0, l: 1, gf: 0, ga: 2, pts: 0 }
            }
          },
          otherLeagues: {},
          cup_1: null,
          cont_1: { id: "cont_1", name: "Élite", championId: "user", groups: [] },
          cont_challenge: null,
          cont_2: null,
          cont_2_challenge: null,
          clubWorldCup: null,
          leagueCoefficients: {}
        };
      }
    );

    runEndOfSeasonTransition({ rng: seededRng(42), now: () => 5555 });

    const stateAfter = store.get();
    // p_cont: 88 + 10*0.45 + 4.5 = 97.0 > p_none: 90 + 10*0.45 + 0 = 94.5
    expect(stateAfter.clubRecords.ballonDorWinners).toHaveLength(1);
    expect(stateAfter.clubRecords.ballonDorWinners[0].name).toBe("Campeón Continental");
    expect(stateAfter.clubRecords.ballonDorWinners[0].score).toBe(97);
    expect(stateAfter.clubRecords.topSeasonScorer?.playerName).toBe("Campeón Continental");
    expect(stateAfter.clubRecords.topSeasonScorer?.goals).toBe(10);

    const gala = stateAfter.inbox.find(m => m.id?.startsWith("season_gala_"));
    expect(gala).toBeDefined();
    expect(gala.body).toContain("Campeón Continental");
    expect(gala.body).toContain("Sin Títulos");
    expect(gala.body).toContain("Tercer Candidato");
  });
});
