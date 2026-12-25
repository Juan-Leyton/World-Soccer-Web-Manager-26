import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { getDynamicValuationBreakdown, evaluateBuyOffer } from "../../src/engine/transfers.js";
import { maybeTriggerSecretLegendAuction } from "../../src/engine/legends-pool.js";
import { makeLowballOffer, simulateAiMarketActivity } from "../../src/engine/market-advanced.js";
import { processRoundProgression } from "../../src/engine/progression.js";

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
