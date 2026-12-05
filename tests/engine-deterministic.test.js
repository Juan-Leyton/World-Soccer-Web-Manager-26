import { describe, it, expect } from "vitest";
import { createSeededRng, randomInt } from "../src/core/rng.js";
import { evaluateBuyOffer } from "../src/engine/transfers.js";
import { computeQuickMatchOutcome } from "../src/engine/quick-sim.js";
import { simulateAiMatchScore } from "../src/engine/competitions.js";
import { sanitizeRemoteWorld } from "../src/engine/multiplayer-online.js";

describe("Determinismo del motor y simulaciones con plantillas reales", () => {
  it("produce secuencias idénticas con la misma semilla Mulberry32", () => {
    const rngA = createSeededRng(2026);
    const rngB = createSeededRng(2026);

    const seqA = Array.from({ length: 10 }, () => randomInt(1, 100, rngA));
    const seqB = Array.from({ length: 10 }, () => randomInt(1, 100, rngB));

    expect(seqA).toEqual(seqB);
  });

  it("reproduce resultados idénticos en negociación de fichajes con PRNG inyectado", () => {
    const mockState = {
      budget: 90000000,
      staff: { scout: 2 },
      clubs: { c1: { id: "c1", name: "Rival FC", ovr: 80 } },
      players: {
        p1: { id: "p1", clubId: "c1", name: "Test Striker", ovr: 86, age: 24, wage: 40000 }
      }
    };

    const res1 = evaluateBuyOffer(mockState, "p1", false, createSeededRng(99));
    const res2 = evaluateBuyOffer(mockState, "p1", false, createSeededRng(99));

    expect(res1).toEqual(res2);
  });

  it("reproduce resultados idénticos en simulación rápida con PRNG inyectado y varía con distintas semillas", () => {
    const buildSquad = (clubId, baseOvr) => {
      const positions = ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"];
      return positions.reduce((acc, pos, idx) => {
        const id = `${clubId}_${idx + 1}`;
        acc[id] = {
          id,
          clubId,
          name: `${clubId.toUpperCase()} ${idx + 1}`,
          pos,
          ovr: baseOvr,
          starter: true,
          stamina: 95,
          morale: 85
        };
        return acc;
      }, {});
    };

    const context = {
      userClubId: "home",
      clubs: {
        home: { id: "home", name: "Local FC", ovr: 82, formation: "4-3-3", tactics: { mentality: 55 } },
        away: { id: "away", name: "Visitante FC", ovr: 78, formation: "4-3-3" }
      },
      players: {
        ...buildSquad("home", 82),
        ...buildSquad("away", 78)
      }
    };

    const nextEvent = { compId: "league_1", match: ["home", "away"] };

    const matchA = computeQuickMatchOutcome(context, nextEvent, createSeededRng(777));
    const matchB = computeQuickMatchOutcome(context, nextEvent, createSeededRng(777));

    expect(matchA.ok).toBe(true);
    expect(matchA).toEqual(matchB);

    const match101 = computeQuickMatchOutcome(context, nextEvent, createSeededRng(101));
    const match99999 = computeQuickMatchOutcome(context, nextEvent, createSeededRng(99999));

    expect(match101.ok).toBe(true);
    expect(match99999.ok).toBe(true);
    expect(match101).not.toEqual(match99999);
  });

  it("simula partidos entre equipos IA usando titulares reales y PRNG determinista", () => {
    const simContext = {
      clubs: {
        c1: { id: "c1", name: "Club A", ovr: 80 },
        c2: { id: "c2", name: "Club B", ovr: 80 }
      },
      players: {
        p1: {
          id: "p1",
          clubId: "c1",
          name: "Estrella A",
          pos: "DEL",
          ovr: 89,
          starter: true,
          stamina: 98,
          morale: 90
        },
        p2: {
          id: "p2",
          clubId: "c2",
          name: "Suplente B",
          pos: "DEL",
          ovr: 68,
          starter: true,
          stamina: 60,
          morale: 65
        }
      }
    };

    const s1 = simulateAiMatchScore(
      simContext.clubs.c1,
      simContext.clubs.c2,
      simContext,
      createSeededRng(42)
    );
    const s2 = simulateAiMatchScore(
      simContext.clubs.c1,
      simContext.clubs.c2,
      simContext,
      createSeededRng(42)
    );

    expect(s1).toEqual(s2);
  });

  it("valida y sanea mundos remotos de Supabase rechazando payloads corruptos", () => {
    expect(sanitizeRemoteWorld(null)).toBeNull();
    expect(sanitizeRemoteWorld({ clubs: {}, players: {}, mpManagers: [] })).toBeNull();

    const valid = sanitizeRemoteWorld({
      season: 2,
      clubs: { esp_mad: { id: "esp_mad", name: "<script>Madrid</script>" } },
      players: { p1: { id: "p1", name: "Jugador 1", clubId: "esp_mad" } },
      mpManagers: [{ id: "m1", name: "Míster", clubId: "esp_mad" }],
      competitions: { league_1: { id: "league_1" } }
    });

    expect(valid).not.toBeNull();
    expect(valid.clubs.esp_mad.name).toBe("<script>Madrid</script>");
  });
});
