import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { completeRoundWithUserResult } from "../../src/engine/competitions.js";
import { runEndOfSeasonTransition } from "../../src/engine/season-transition.js";
import { evaluateObjectivesProgress } from "../../src/engine/career-hooks.js";
import { computeQuickMatchOutcome } from "../../src/engine/quick-sim.js";

function makeClubPlayers(prefix, clubId, ovr = 80) {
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
      age: 25,
      goals: 0,
      assists: 0,
      starter: true,
      stamina: 95,
      morale: 80
    };
  });
  return map;
}

function buildMinimalLeagueState({ userGoals = 0, cont1Phase = "groups", contChallengePhase = "knockout" } = {}) {
  const userPlayers = makeClubPlayers("u", "user", 82);
  const rivalPlayers = makeClubPlayers("r", "rival", 80);
  if (userGoals > 0) {
    userPlayers.u_10.goals = userGoals;
    userPlayers.u_10.ovr = 88;
  }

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
      "seasonObjectives",
      "managerProfile",
      "mpManagers",
      "isMultiplayer",
      "careerStats"
    ],
    draft => {
      draft.season = 1;
      draft.userClubId = "user";
      draft.budget = 20000000;
      draft.boardConfidence = 75;
      draft.trophies = [];
      draft.inbox = [];
      draft.isMultiplayer = false;
      draft.mpManagers = [];
      draft.managerProfile = { level: 1, xp: 0, nextXp: 500, skillPoints: 0, perks: {} };
      draft.seasonObjectives = [
        {
          id: "obj_rank_1",
          season: 1,
          type: "league_rank",
          title: "Terminar en el Top 3",
          target: 3,
          current: 0,
          rewardCash: 2500000,
          rewardXp: 300,
          completed: false
        }
      ];
      draft.clubs = {
        user: {
          id: "user",
          name: "User FC",
          leagueId: "esp_1",
          country: "España",
          tier: 1,
          ovr: 82,
          formation: "4-3-3",
          tactics: { mentality: 50 }
        },
        rival: {
          id: "rival",
          name: "Rival FC",
          leagueId: "esp_1",
          country: "España",
          tier: 1,
          ovr: 80,
          formation: "4-3-3",
          tactics: { mentality: 50 }
        }
      };
      draft.players = { ...userPlayers, ...rivalPlayers };
      draft.competitions = {
        league_1: {
          id: "league_1",
          realId: "esp_1",
          name: "Liga Test",
          country: "España",
          tier: 1,
          type: "league",
          schedule: [[["user", "rival"]]],
          currentRound: 0,
          playedThisRound: {},
          standings: {
            user: { pj: 1, w: 1, d: 0, l: 0, gf: 3, ga: 0, pts: 3 },
            rival: { pj: 1, w: 0, d: 0, l: 1, gf: 0, ga: 3, pts: 0 }
          }
        },
        otherLeagues: {},
        cup_1: null,
        cont_1: {
          id: "cont_1",
          name: "Continental Élite",
          phase: cont1Phase,
          groupRound: 0,
          groups: []
        },
        cont_challenge: {
          id: "cont_challenge",
          name: "Continental Challenge",
          phase: contChallengePhase,
          groupRound: 0,
          groups: []
        },
        cont_2: null,
        cont_2_challenge: null,
        clubWorldCup: null,
        leagueCoefficients: {}
      };
    }
  );
}

describe("Regresión Micro-bloque 4: lógica competitiva y premios", () => {
  it("1. registra goleadores del club del usuario (y rival) tras resultado de liga", () => {
    buildMinimalLeagueState();
    completeRoundWithUserResult("user", "rival", 3, 1, "league_1", { rng: createSeededRng(42) });

    const players = Object.values(store.get().players);
    const userGoals = players.filter(p => p.clubId === "user").reduce((acc, p) => acc + (p.goals || 0), 0);
    const rivalGoals = players.filter(p => p.clubId === "rival").reduce((acc, p) => acc + (p.goals || 0), 0);

    expect(userGoals).toBe(3);
    expect(rivalGoals).toBe(1);
  });

  it("2. conserva los goles reales de la Bota de Oro en el resumen de gala tras reiniciar goles", () => {
    buildMinimalLeagueState({ userGoals: 18 });
    runEndOfSeasonTransition({ rng: createSeededRng(42) });

    const state = store.get();
    const gala = state.inbox.find(m => m.id?.startsWith("season_gala_"));

    expect(gala).toBeDefined();
    expect(gala.body).toContain("18 goles");
    expect(gala.body).not.toContain("0 goles");
    expect(state.players.u_10.goals).toBe(0);
  });

  it("3. otorga trofeo de liga al campeón y completa el objetivo league_rank cuando se cumple", () => {
    buildMinimalLeagueState({ userGoals: 10 });
    const completed = evaluateObjectivesProgress();
    expect(completed.some(o => o.type === "league_rank")).toBe(true);
    expect(store.get().seasonObjectives.find(o => o.id === "obj_rank_1")?.completed).toBe(true);

    runEndOfSeasonTransition({ rng: createSeededRng(42) });
    const titles = (store.get().trophies || []).map(t => t.title);
    expect(titles).toContain("Liga Test");
    expect(titles).toContain("Supercopa de Apertura");
  });

  it("4. permite empate en cont_1 fase de grupos y aplica eliminatoria en cont_challenge knockout", () => {
    buildMinimalLeagueState({ cont1Phase: "groups", contChallengePhase: "knockout" });
    const state = store.get();

    let drawSeed = null;
    for (let seed = 1; seed <= 300; seed += 1) {
      const probe = computeQuickMatchOutcome(
        state,
        { compId: "league_1", match: ["user", "rival"] },
        createSeededRng(seed)
      );
      if (probe.ok && probe.gh === probe.ga) {
        drawSeed = seed;
        break;
      }
    }
    expect(drawSeed).not.toBeNull();

    const cont1Groups = computeQuickMatchOutcome(
      state,
      { compId: "cont_1", match: ["user", "rival"] },
      createSeededRng(drawSeed)
    );
    expect(cont1Groups.ok).toBe(true);
    expect(cont1Groups.gh).toBe(cont1Groups.ga);
    expect(cont1Groups.msg).not.toContain("prórroga/penales");

    const challengeKnockout = computeQuickMatchOutcome(
      state,
      { compId: "cont_challenge", match: ["user", "rival"] },
      createSeededRng(drawSeed)
    );
    expect(challengeKnockout.ok).toBe(true);
    expect(challengeKnockout.gh).not.toBe(challengeKnockout.ga);
    expect(challengeKnockout.msg).toContain("prórroga/penales");
  });
});
