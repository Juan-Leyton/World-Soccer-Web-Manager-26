import { describe, it, expect, beforeEach } from "vitest";
import { store } from "../src/core/state.js";
import { createSeededRng } from "../src/core/rng.js";
import { evaluateClubLineupStrength, computeQuickMatchOutcome } from "../src/engine/quick-sim.js";
import {
  makeLiveSubstitution,
  resolvePenaltyShootout,
  stepLiveMatchSimulation
} from "../src/engine/match-live.js";

function makeStarter(id, clubId, pos, ovr = 80, stamina = 95, morale = 75) {
  return {
    id,
    clubId,
    name: `Player ${id}`,
    pos,
    ovr,
    starter: true,
    stamina,
    morale
  };
}

function makeFullSquad(clubId, baseOvr = 80) {
  const positions = ["POR", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "DEL", "DEL", "DEL"];
  return positions.reduce((acc, pos, idx) => {
    const id = `${clubId}_p${idx + 1}`;
    acc[id] = makeStarter(id, clubId, pos, baseOvr, 95, 75);
    return acc;
  }, {});
}

describe("Reglas de Negocio: Motores de Simulación (RN-07, RN-08, RN-11, RN-12)", () => {
  beforeEach(() => {
    store.updateMemory(["userClubId", "clubs", "players", "liveMatch"], draft => {
      draft.userClubId = null;
      draft.clubs = {};
      draft.players = {};
      draft.liveMatch = undefined;
    });
  });

  it("RN-07: aplica penalización exacta de -8 OVR por alinear un jugador fuera de posición", () => {
    const baseState = {
      clubs: {
        c_nat: { id: "c_nat", name: "Natural FC", formation: "4-3-3" },
        c_oop: { id: "c_oop", name: "OutOfPos FC", formation: "4-3-3" }
      },
      players: {
        // Un único titular: assignPlayersToSlots lo coloca en el slot 0 (POR)
        p_nat: makeStarter("p_nat", "c_nat", "POR", 84, 100, 75),
        p_oop: makeStarter("p_oop", "c_oop", "DEL", 84, 100, 75)
      }
    };

    const naturalStrength = evaluateClubLineupStrength(baseState, "c_nat");
    const outOfPosStrength = evaluateClubLineupStrength(baseState, "c_oop");

    expect(naturalStrength.atkOvr - outOfPosStrength.atkOvr).toBeCloseTo(8, 5);
    expect(naturalStrength.defOvr - outOfPosStrength.defOvr).toBeCloseTo(8, 5);
    expect(naturalStrength.overallOvr - outOfPosStrength.overallOvr).toBeCloseTo(8, 5);
  });

  it("RN-08: aplica correctamente la penalización por fatiga (<75 stamina) y el modificador de moral", () => {
    const state = {
      clubs: {
        c_baseline: { id: "c_baseline", name: "Base FC", formation: "4-3-3" },
        c_tired_high_morale: { id: "c_tired_high_morale", name: "Tired FC", formation: "4-3-3" },
        c_fresh_high_stamina: { id: "c_fresh_high_stamina", name: "Fresh FC", formation: "4-3-3" }
      },
      players: {
        // Baseline: 80 OVR, stamina 75 (0 fatiga), morale 75 (0 moral)
        p_base: makeStarter("p_base", "c_baseline", "POR", 80, 75, 75),
        // Escenario 2.3: 80 OVR, stamina 55 (-2.8 fatiga), morale 95 (+1.0 moral) => -1.8 neto
        p_test: makeStarter("p_test", "c_tired_high_morale", "POR", 80, 55, 95),
        // Stamina >= 75 (100) debe tener 0 penalización por fatiga
        p_fresh: makeStarter("p_fresh", "c_fresh_high_stamina", "POR", 80, 100, 75)
      }
    };

    const baseStrength = evaluateClubLineupStrength(state, "c_baseline");
    const testStrength = evaluateClubLineupStrength(state, "c_tired_high_morale");
    const freshStrength = evaluateClubLineupStrength(state, "c_fresh_high_stamina");

    expect(freshStrength.overallOvr).toBeCloseTo(baseStrength.overallOvr, 5);
    expect(testStrength.overallOvr - baseStrength.overallOvr).toBeCloseTo(-1.8, 5);
  });

  it("RN-11: bloquea el 6º cambio tras alcanzar el límite máximo de 5 sustituciones", () => {
    const starters = makeFullSquad("home", 80);
    const bench = {};
    for (let i = 1; i <= 6; i++) {
      bench[`sub_${i}`] = {
        id: `sub_${i}`,
        clubId: "home",
        name: `Suplente ${i}`,
        pos: "MED",
        ovr: 79,
        starter: false,
        stamina: 100,
        morale: 80
      };
    }

    const homeAgents = Object.values(starters).map((p, idx) => ({
      agentId: `H_${idx}`,
      playerId: p.id,
      name: p.name,
      posType: p.pos,
      ovr: p.ovr,
      stamina: p.stamina,
      expelled: false
    }));

    store.updateMemory(["userClubId", "players", "liveMatch"], draft => {
      draft.userClubId = "home";
      draft.players = { ...starters, ...bench };
      draft.liveMatch = {
        homeId: "home",
        awayId: "away",
        minute: 60,
        subsUsed: 0,
        maxSubs: 5,
        homeAgents,
        awayAgents: [],
        events: []
      };
    });

    for (let i = 1; i <= 5; i++) {
      const res = makeLiveSubstitution(i, `sub_${i}`);
      expect(res.ok).toBe(true);
    }

    const beforeSixth = store.get().liveMatch.homeAgents.map(a => a.playerId);
    const sixth = makeLiveSubstitution(6, "sub_6");

    expect(sixth.ok).toBe(false);
    expect(sixth.msg).toContain("5 cambios");
    expect(store.get().liveMatch.subsUsed).toBe(5);
    expect(store.get().liveMatch.homeAgents.map(a => a.playerId)).toEqual(beforeSixth);
  });

  it("RN-12: resuelve tanda de penales en empates eliminatorios (en vivo y simulación rápida)", () => {
    // 1. Prueba unitaria directa de resolvePenaltyShootout
    const lm = {
      homeName: "Copa Local",
      awayName: "Copa Visitante",
      gh: 1,
      ga: 1,
      minute: 90,
      finished: false,
      events: []
    };

    resolvePenaltyShootout(lm, createSeededRng(2026));

    expect(lm.finished).toBe(true);
    expect(lm.shootout).toBeDefined();
    expect(lm.shootout.homeScore).not.toBe(lm.shootout.awayScore);
    expect(lm.gh).not.toBe(lm.ga);

    // 2. Prueba del flujo completo al superar el minuto 90 en stepLiveMatchSimulation
    store.updateMemory(["liveMatch"], draft => {
      draft.liveMatch = {
        homeId: "home",
        awayId: "away",
        homeName: "Copa Local",
        awayName: "Copa Visitante",
        gh: 2,
        ga: 2,
        minute: 91,
        tickCount: 0,
        paused: false,
        finished: false,
        isKnockout: true,
        homeAgents: [],
        awayAgents: [],
        events: []
      };
    });

    stepLiveMatchSimulation(null, createSeededRng(42));
    const afterLive = store.get().liveMatch;

    expect(afterLive.finished).toBe(true);
    expect(afterLive.shootout).toBeDefined();
    expect(afterLive.shootout.homeScore).not.toBe(afterLive.shootout.awayScore);
    expect(afterLive.gh).not.toBe(afterLive.ga);

    // 3. Prueba en simulación rápida para torneo eliminatorio (cup_1)
    const quickState = {
      userClubId: "home",
      clubs: {
        home: { id: "home", name: "Copa Local", ovr: 80, formation: "4-3-3" },
        away: { id: "away", name: "Copa Visitante", ovr: 80, formation: "4-3-3" }
      },
      players: {
        ...makeFullSquad("home", 80),
        ...makeFullSquad("away", 80)
      }
    };

    const knockoutRes = computeQuickMatchOutcome(
      quickState,
      { compId: "cup_1", match: ["home", "away"] },
      createSeededRng(101)
    );

    expect(knockoutRes.ok).toBe(true);
    expect(knockoutRes.gh).not.toBe(knockoutRes.ga);
  });
});
