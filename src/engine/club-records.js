/**
 * src/engine/club-records.js - Gestión pura del Museo de Récords Históricos (RN-32)
 * Almacena cadenas siempre en texto crudo; escapeHtml() se aplica exclusivamente en src/ui/.
 */

export function createEmptyClubRecords() {
  return {
    biggestWin: null,
    unbeatenStreak: 0,
    currentUnbeaten: 0,
    recordSigning: null,
    recordSale: null,
    topSeasonScorer: null,
    ballonDorWinners: []
  };
}

export function ensureClubRecords(draft) {
  if (!draft.clubRecords || typeof draft.clubRecords !== "object") {
    draft.clubRecords = createEmptyClubRecords();
    return draft.clubRecords;
  }
  const base = createEmptyClubRecords();
  draft.clubRecords = {
    ...base,
    ...draft.clubRecords,
    ballonDorWinners: Array.isArray(draft.clubRecords.ballonDorWinners)
      ? draft.clubRecords.ballonDorWinners
      : []
  };
  return draft.clubRecords;
}

export function recordMatchInClubRecords(draft, userGoals, rivalGoals, { season = 1, clubName = "" } = {}) {
  const records = ensureClubRecords(draft);

  if (userGoals >= rivalGoals) {
    records.currentUnbeaten = (records.currentUnbeaten || 0) + 1;
    records.unbeatenStreak = Math.max(records.unbeatenStreak || 0, records.currentUnbeaten);
  } else {
    records.currentUnbeaten = 0;
  }

  const diff = userGoals - rivalGoals;
  if (diff > 0 && (!records.biggestWin || diff > records.biggestWin.diff)) {
    records.biggestWin = {
      score: `${userGoals}-${rivalGoals}`,
      diff,
      season,
      clubName
    };
  }
}

export function recordTransferInClubRecords(draft, kind, { playerName = "", amount = 0, season = 1 } = {}) {
  const records = ensureClubRecords(draft);
  const safeAmount = Number(amount) || 0;
  if (safeAmount <= 0) return;

  if (kind === "signing") {
    if (!records.recordSigning || safeAmount > records.recordSigning.amount) {
      records.recordSigning = { playerName, amount: safeAmount, season };
    }
  } else if (kind === "sale") {
    if (!records.recordSale || safeAmount > records.recordSale.amount) {
      records.recordSale = { playerName, amount: safeAmount, season };
    }
  }
}

export function updateTopSeasonScorerRecord(draft, playerSnapshot, season = 1) {
  const records = ensureClubRecords(draft);
  if (!playerSnapshot || (playerSnapshot.goals || 0) <= 0) return;

  if (!records.topSeasonScorer || playerSnapshot.goals > records.topSeasonScorer.goals) {
    records.topSeasonScorer = {
      playerName: playerSnapshot.name,
      goals: playerSnapshot.goals,
      season
    };
  }
}

export function computeBallonDorPodium(
  players,
  { wonContinentalIds = new Set(), wonLeagueIds = new Set() } = {}
) {
  return [...(players || [])]
    .map(p => {
      const goals = p.goals || 0;
      const ovr = p.ovr || 0;
      const bonus = wonContinentalIds.has(p.clubId) ? 4.5 : wonLeagueIds.has(p.clubId) ? 2.5 : 0;
      const score = Number((ovr + goals * 0.45 + bonus).toFixed(2));
      return {
        id: p.id,
        name: p.name,
        clubId: p.clubId,
        ovr,
        goals,
        score
      };
    })
    .sort((a, b) => b.score - a.score || b.ovr - a.ovr)
    .slice(0, 3);
}

export function recordBallonDorWinner(draft, winner, { season = 1, clubName = "" } = {}) {
  if (!winner) return;
  const records = ensureClubRecords(draft);
  records.ballonDorWinners.push({
    season,
    name: winner.name,
    clubName,
    ovr: winner.ovr,
    goals: winner.goals,
    score: winner.score
  });
}
