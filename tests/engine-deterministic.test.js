import { describe, it, expect } from "vitest";
import { createSeededRng, randomInt, chance, pickRandom } from "../src/core/rng.js";
import { evaluateBuyOffer, buildIncomingOfferPayload } from "../src/engine/transfers.js";
import { computeQuickMatchOutcome, samplePoissonGoals } from "../src/engine/quick-sim.js";

describe("PRNG determinista y motores puros", () => {
  it("produce exactamente la misma secuencia con la misma semilla", () => {
    const rngA = createSeededRng(2026);
    const rngB = createSeededRng(2026);

    const seqA = Array.from({ length: 8 }, () => randomInt(1, 100, rngA));
    const seqB = Array.from({ length: 8 }, () => randomInt(1, 100, rngB));

    expect(seqA).toEqual(seqB);
  });

  it("evalúa contraofertas de compra de forma determinista con rng inyectado", () => {
    const mockState = {
      userClubId: "club_user",
      budget: 150_000_000,
      staff: { scout: 1 },
      clubs: {
        club_user: { id: "club_user", name: "Mi Club" },
        club_rival: { id: "club_rival", name: "Club Élite" }
      },
      players: {
        p_star: { id: "p_star", name: "Crack Mundial", pos: "DEL", ovr: 89, age: 24, clubId: "club_rival", contractYears: 3 }
      }
    };

    // rng que siempre devuelve 0.1 (< 0.45) -> exige contraoferta
    const counterRes = evaluateBuyOffer(mockState, "p_star", false, () => 0.1);
    expect(counterRes.ok).toBe(false);
    expect(counterRes.needsCounter).toBe(true);
    expect(counterRes.counterPrice).toBeGreaterThan(0);

    // rng que siempre devuelve 0.9 (>= 0.45) -> acepta directo
    const directRes = evaluateBuyOffer(mockState, "p_star", false, () => 0.9);
    expect(directRes.ok).toBe(true);
    expect(directRes.finalPrice).toBeLessThan(counterRes.counterPrice);
  });

  it("genera ofertas entrantes deterministas sin mutar el estado", () => {
    const squad = {};
    for (let i = 1; i <= 15; i++) {
      squad[`p_${i}`] = { id: `p_${i}`, name: `Jugador ${i}`, pos: "MED", ovr: 78, age: 25, clubId: "club_user" };
    }
    const mockState = {
      userClubId: "club_user",
      season: 2,
      clubs: {
        club_user: { id: "club_user", name: "Mi Club" },
        club_buyer: { id: "club_buyer", name: "Comprador FC" }
      },
      players: squad
    };

    const offer = buildIncomingOfferPayload(mockState, {
      rng: () => 0.05,
      now: () => 99999
    });

    expect(offer).not.toBeNull();
    expect(offer.id).toBe("offer_p_1_99999");
    expect(offer.buyerId).toBe("club_buyer");
    expect(offer.resolved).toBe(false);
  });

  it("resuelve simulaciones rápidas de manera reproducible con semilla fija", () => {
    const players = {};
    const positions = ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"];
    positions.forEach((pos, idx) => {
      players[`u_${idx}`] = { id: `u_${idx}`, name: `U${idx}`, pos, ovr: 84, stamina: 95, morale: 88, clubId: "c1", starter: true };
      players[`r_${idx}`] = { id: `r_${idx}`, name: `R${idx}`, pos, ovr: 74, stamina: 95, morale: 80, clubId: "c2", starter: true };
    });

    const state = {
      userClubId: "c1",
      clubs: {
        c1: { id: "c1", name: "Local FC", ovr: 84, formation: "4-3-3", tactics: { mentality: 65 } },
        c2: { id: "c2", name: "Visita FC", ovr: 74, formation: "4-3-3" }
      },
      players
    };
    const nextEvent = { compId: "league_1", match: ["c1", "c2"] };

    const out1 = computeQuickMatchOutcome(state, nextEvent, createSeededRng(777));
    const out2 = computeQuickMatchOutcome(state, nextEvent, createSeededRng(777));

    expect(out1.ok).toBe(true);
    expect(out1.gh).toBe(out2.gh);
    expect(out1.ga).toBe(out2.ga);
    expect(out1.staminaUpdates).toEqual(out2.staminaUpdates);
  });
});