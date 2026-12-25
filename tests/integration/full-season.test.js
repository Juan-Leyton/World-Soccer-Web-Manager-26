import { describe, it, expect } from "vitest";
import { store } from "../../src/core/state.js";
import { createSeededRng } from "../../src/core/rng.js";
import { buildWorldDatabase } from "../../src/data/world-database.js";
import { injectCustomLegends } from "../../src/data/custom-legends.js";
import { initCompetitions, getNextUserEvent } from "../../src/engine/competitions.js";
import { ensureFreeAgentsPool } from "../../src/engine/player-development.js";
import { ensureCareerHooksState } from "../../src/engine/career-hooks.js";
import { autoPickBestXI } from "../../src/engine/squad-manager.js";
import { simulateQuickMatch } from "../../src/engine/quick-sim.js";
import { isSeasonPendingTransition, runEndOfSeasonTransition } from "../../src/engine/season-transition.js";

function getSortedStandings(leagueObj) {
  return Object.entries(leagueObj?.standings || {})
    .map(([cid, st]) => ({ cid, ...st }))
    .sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga));
}

function assertNumericInvariants(state, contextLabel = "") {
  if (!Number.isFinite(state.budget)) {
    throw new Error(`budget inválido (${state.budget}) ${contextLabel}`);
  }

  for (const p of Object.values(state.players || {})) {
    if (!Number.isFinite(p.ovr)) {
      throw new Error(`OVR inválido (${p.ovr}) para ${p.id} ${contextLabel}`);
    }
    if (p.goals !== undefined && !Number.isFinite(p.goals)) {
      throw new Error(`goals inválido (${p.goals}) para ${p.id} ${contextLabel}`);
    }
  }

  const allLeagues = [
    state.competitions?.league_1,
    ...Object.values(state.competitions?.otherLeagues || {})
  ].filter(Boolean);

  for (const lg of allLeagues) {
    for (const [cid, st] of Object.entries(lg.standings || {})) {
      if (
        !Number.isFinite(st.pj) ||
        !Number.isFinite(st.pts) ||
        !Number.isFinite(st.gf) ||
        !Number.isFinite(st.ga)
      ) {
        throw new Error(`Standings inválidos para ${cid} en ${lg.id} ${contextLabel}`);
      }
    }
  }
}

describe("Integración determinista: temporada completa", () => {
  it("simula la temporada 1 completa con semilla fija y ejecuta la transición a la temporada 2", () => {
    const rng = createSeededRng(42);
    const { clubs, players } = buildWorldDatabase();
    const userClub = Object.values(clubs).find(c => c.leagueId === "esp_1" && (c.tier ?? 1) === 1);
    expect(userClub).toBeDefined();
    const userClubId = userClub.id;
    const competitions = initCompetitions(clubs, userClubId);

    store.updateMemory(
      [
        "clubs",
        "players",
        "competitions",
        "activeCompId",
        "season",
        "budget",
        "boardConfidence",
        "staff",
        "inbox",
        "trophies",
        "activeTab",
        "userClubId",
        "liveMatch",
        "careerStats",
        "isMultiplayer",
        "mpManagers"
      ],
      draft => {
        draft.clubs = clubs;
        draft.players = players;
        draft.competitions = competitions;
        draft.activeCompId = "league_1";
        draft.season = 1;
        draft.budget = userClub.budget || 50000000;
        draft.boardConfidence = 85;
        draft.staff = { fitness: 1, scout: 1, youth: 1, stadium: 1 };
        draft.inbox = [];
        draft.trophies = [];
        draft.activeTab = "home";
        draft.userClubId = userClubId;
        draft.liveMatch = null;
        draft.careerStats = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
        draft.isMultiplayer = false;
        draft.mpManagers = [];
      }
    );

    ensureFreeAgentsPool();
    injectCustomLegends();
    ensureCareerHooksState();
    autoPickBestXI();

    let steps = 0;
    const maxSteps = 120;
    let nextEvent = getNextUserEvent(store.get());

    while (nextEvent && steps < maxSteps) {
      let res = simulateQuickMatch({ rng });
      if (!res.ok && res.needsLineup) {
        autoPickBestXI();
        res = simulateQuickMatch({ rng });
      }
      expect(res.ok, `Fallo en paso ${steps} (${nextEvent.compId}): ${res.msg}`).toBe(true);
      assertNumericInvariants(store.get(), `tras paso ${steps} (${nextEvent.compId})`);
      steps += 1;
      nextEvent = getNextUserEvent(store.get());
    }

    expect(steps).toBeGreaterThan(0);
    expect(steps).toBeLessThan(maxSteps);

    const endSeasonState = store.get();
    expect(getNextUserEvent(endSeasonState)).toBeNull();
    expect(isSeasonPendingTransition(endSeasonState)).toBe(true);

    const league1 = endSeasonState.competitions.league_1;
    const league1Name = league1.name;
    const userStanding = league1.standings[userClubId];
    const sortedBefore = getSortedStandings(league1);
    const wonLeague = sortedBefore[0]?.cid === userClubId;

    const userPlayerGoals = Object.values(endSeasonState.players)
      .filter(p => p.clubId === userClubId)
      .reduce((sum, p) => sum + (p.goals || 0), 0);
    if ((userStanding?.gf || 0) > 0) {
      expect(userPlayerGoals).toBeGreaterThan(0);
    }

    const totalGoalsAllPlayers = Object.values(endSeasonState.players)
      .filter(p => p.clubId !== "legend_vault")
      .reduce((sum, p) => sum + (p.goals || 0), 0);

    runEndOfSeasonTransition({ rng });

    const nextSeasonState = store.get();
    assertNumericInvariants(nextSeasonState);
    expect(nextSeasonState.season).toBe(2);

    const gala = (nextSeasonState.inbox || []).find(m => m.id?.startsWith("season_gala_"));
    expect(gala).toBeDefined();
    expect(gala.body).toContain("Balón de Oro:");
    expect(gala.body).toContain("Bota de Oro:");
    if (totalGoalsAllPlayers > 0) {
      const gbMatch = gala.body.match(/Bota de Oro:<\/b>.*?\(([^)]+),\s*(\d+)\s*goles\)/);
      expect(gbMatch).not.toBeNull();
      expect(Number(gbMatch[2])).toBeGreaterThan(0);
    }

    const bdMatch = gala.body.match(/Balón de Oro:<\/b>\s*([^<(]+?)\s*\(/);
    expect(bdMatch).not.toBeNull();
    expect(bdMatch[1].trim()).not.toBe("-");
    expect(bdMatch[1].trim().length).toBeGreaterThan(0);

    expect(nextSeasonState.competitions.league_1.currentRound).toBe(0);
    expect(nextSeasonState.competitions.league_1.schedule.length).toBeGreaterThan(0);

    if (wonLeague) {
      const hasLeagueTrophy = (nextSeasonState.trophies || []).some(
        t => t.title === league1Name && t.season === 1
      );
      expect(hasLeagueTrophy).toBe(true);
    }
  }, 30000);
});
