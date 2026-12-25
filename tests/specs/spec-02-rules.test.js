import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import {
  computeQuickMatchOutcome,
  evaluateClubLineupStrength,
  samplePoissonGoals
} from "../../src/engine/quick-sim.js";
import { stepLiveMatchSimulation } from "../../src/engine/match-live.js";

function makeFullXI(prefix, clubId, ovr = 80) {
  const positions = ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"];
  const map = {};
  positions.forEach((pos, i) => {
    const id = `${prefix}_${i}`;
    map[id] = {
      id,
      clubId,
      name: `${prefix.toUpperCase()} ${i}`,
      pos,
      ovr,
      starter: true,
      stamina: 95,
      morale: 75
    };
  });
  return map;
}

describe("Especificación 02: Motores de Simulación (RN pendientes)", () => {
  it("RN-06: rechaza simulación rápida si el usuario no tiene 11 titulares disponibles", () => {
    const players = { ...makeFullXI("u", "user", 80), ...makeFullXI("r", "rival", 80) };
    const baseState = {
      userClubId: "user",
      clubs: {
        user: { id: "user", name: "User FC", ovr: 80, formation: "4-3-3", tactics: { mentality: 50 } },
        rival: { id: "rival", name: "Rival FC", ovr: 80, formation: "4-3-3", tactics: { mentality: 50 } }
      },
      players,
      competitions: { league_1: { id: "league_1", phase: null } }
    };
    const nextEvent = { compId: "league_1", match: ["user", "rival"] };

    // 11 titulares válidos -> OK
    const okRes = computeQuickMatchOutcome(baseState, nextEvent, createSeededRng(42));
    expect(okRes.ok).toBe(true);

    // 1 titular lesionado -> rechazado
    const injuredState = {
      ...baseState,
      players: {
        ...players,
        u_5: { ...players.u_5, injuredMatches: 2 }
      }
    };
    const injuredRes = computeQuickMatchOutcome(injuredState, nextEvent, createSeededRng(42));
    expect(injuredRes.ok).toBe(false);
    expect(injuredRes.needsLineup).toBe(true);

    // Solo 10 titulares marcados -> rechazado
    const shortState = {
      ...baseState,
      players: {
        ...players,
        u_10: { ...players.u_10, starter: false }
      }
    };
    const shortRes = computeQuickMatchOutcome(shortState, nextEvent, createSeededRng(42));
    expect(shortRes.ok).toBe(false);
    expect(shortRes.needsLineup).toBe(true);
  });

  it("RN-09: evaluateClubLineupStrength pondera atkBonus y defBonus por rol y samplePoissonGoals es determinista", () => {
    const players = makeFullXI("u", "user", 80);
    const defensiveRoles = { 5: "mid_anchor", 6: "mid_anchor", 7: "mid_anchor" };
    const attackingRoles = { 5: "mid_playmaker", 6: "mid_playmaker", 7: "mid_playmaker" };

    const defState = {
      clubs: { user: { id: "user", ovr: 80, formation: "4-3-3", slotRoles: defensiveRoles } },
      players
    };
    const atkState = {
      clubs: { user: { id: "user", ovr: 80, formation: "4-3-3", slotRoles: attackingRoles } },
      players
    };

    const defStrength = evaluateClubLineupStrength(defState, "user");
    const atkStrength = evaluateClubLineupStrength(atkState, "user");

    expect(atkStrength.atkOvr).toBeGreaterThan(defStrength.atkOvr);
    expect(defStrength.defOvr).toBeGreaterThan(atkStrength.defOvr);

    const rngA = createSeededRng(99);
    const rngB = createSeededRng(99);
    const seqA = Array.from({ length: 15 }, () => samplePoissonGoals(1.6, rngA));
    const seqB = Array.from({ length: 15 }, () => samplePoissonGoals(1.6, rngB));

    expect(seqA).toEqual(seqB);
    seqA.forEach(g => {
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(7);
    });
  });

  it("RN-10: el tick de simulación en vivo separa agentes superpuestos en el campo", () => {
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
        homeAgents: [makeAgent("h0", 0.5, 0.5, "MED"), makeAgent("h1", 0.5, 0.5, "MED")],
        awayAgents: [makeAgent("a0", 0.7, 0.5, "DEF")],
        stats: { homePoss: 0, awayPoss: 0, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0 },
        events: []
      };
    });

    stepLiveMatchSimulation(null, createSeededRng(42));

    const lm = store.get().liveMatch;
    const dx = lm.homeAgents[0].x - lm.homeAgents[1].x;
    const dy = lm.homeAgents[0].y - lm.homeAgents[1].y;
    const dist = Math.hypot(dx, dy);

    expect(dist).toBeGreaterThan(0);

    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch = null;
    });
  });
});
