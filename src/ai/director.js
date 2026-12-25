/**
 * src/ai/director.js - Director Narrativo Contextual de Eventos y Ofertas de Banquillo
 */
import { store } from "../core/state.js";
import { chance, pickRandom } from "../core/rng.js";
import { selectClubSponsor } from "../engine/economy-market.js";

function analyzeClubContext(state) {
  const uid = state.userClubId;
  const club = state.clubs?.[uid] || { name: "el club", country: "España", flag: "🇪🇸", ovr: 76 };
  const squad = Object.values(state.players || {}).filter(p => p.clubId === uid);

  const unhappyPlayers = squad.filter(p => (p.morale ?? 80) < 68).sort((a, b) => b.ovr - a.ovr);
  const injuredPlayers = squad.filter(p => (p.injuredMatches || 0) > 0).sort((a, b) => b.ovr - a.ovr);
  const tiredStarters = squad.filter(p => p.starter && (p.stamina ?? 95) < 65);
  const topStar = [...squad].sort((a, b) => b.ovr - a.ovr)[0] || null;
  const youngProspect = squad.filter(p => p.age <= 20).sort((a, b) => b.ovr - a.ovr)[0] || null;

  const budget = state.budget ?? 0;
  const confidence = state.boardConfidence ?? 80;
  const streak = state.careerStats?.currentStreak ?? 0;

  return {
    uid,
    club,
    squad,
    unhappyPlayers,
    injuredPlayers,
    tiredStarters,
    topStar,
    youngProspect,
    budget,
    confidence,
    streak
  };
}

function buildContextualEventPool(ctx) {
  const clubName = ctx.club.name;
  const candidates = [];

  // 1. Crisis financiera o oportunidad de patrocinio
  if (ctx.budget < 12000000) {
    candidates.push({
      templateKey: "ev_emergency_sponsor",
      weight: 4,
      title: `💼 Inyección Comercial Urgente para ${clubName}`,
      body: `Con las arcas ajustadas (${(ctx.budget / 1e6).toFixed(1)} M€), un grupo inversor ofrece un adelanto de patrocinio inmediato a cambio de ceder derechos de imagen secundarios.`,
      choices: [
        {
          label: "Firmar liquidez inmediata (+6.5 M€, -3% Confianza)",
          effect: { budget: 6500000, confidence: -3 }
        },
        {
          label: "Priorizar independencia institucional (+4% Confianza)",
          effect: { budget: 0, confidence: 4 }
        }
      ]
    });
  } else {
    candidates.push({
      templateKey: "ev_sponsor",
      weight: 2,
      title: "🤝 Oferta de Patrocinio Regional",
      body: `Una empresa tecnológica quiere patrocinar las vallas del estadio de ${clubName} durante el resto de la temporada.`,
      choices: [
        {
          label: "Aceptar acuerdo (+4.5 M€ presupuesto, +3% Confianza)",
          effect: { budget: 4500000, confidence: 3 }
        },
        { label: "Rechazar para mantener exclusividad (+5% Confianza)", effect: { budget: 0, confidence: 5 } }
      ]
    });
  }

  // 2. Tensión real en el vestuario cuando hay jugadores descontentos o mala racha
  if (ctx.unhappyPlayers.length > 0 || ctx.streak <= -2) {
    const rebel = ctx.unhappyPlayers[0] || ctx.topStar;
    const rebelName = rebel?.name || "un referente del plantel";
    candidates.push({
      templateKey: "ev_star_unhappy",
      weight: 4,
      title: `🔥 Tensión en el Vestuario: ${rebelName}`,
      body: `${rebelName} ha trasladado al cuerpo técnico su malestar por la dinámica reciente y la exigencia de las sesiones semanales en ${clubName}.`,
      choices: [
        {
          label: "Imponer autoridad del Míster (-3% Confianza, +5 Moral plantel)",
          effect: { budget: 0, confidence: -3, moraleDelta: 5 }
        },
        {
          label: "Conceder prima y descanso (-1.2 M€, +4% Confianza, +8 Moral)",
          effect: { budget: -1200000, confidence: 4, moraleDelta: 8 }
        }
      ]
    });
  }

  // 3. Sobrecarga física o enfermería activa
  if (ctx.injuredPlayers.length > 0 || ctx.tiredStarters.length >= 3) {
    const injured = ctx.injuredPlayers[0];
    const focusName = injured?.name || "varios titulares";
    candidates.push({
      templateKey: "ev_medical_lab",
      weight: 3,
      title: "🩺 Informe del Departamento Médico",
      body: `El cuerpo médico advierte fatiga acumulada en ${focusName} y propone un protocolo de recuperación acelerada con especialistas externos.`,
      choices: [
        {
          label: "Financiar tratamiento intensivo (-1.8 M€, +12 Energía plantel)",
          effect: { budget: -1800000, staminaDelta: 12, confidence: 2 }
        },
        {
          label: "Mantener recuperación conservadora sin gasto (+1% Confianza)",
          effect: { budget: 0, confidence: 1 }
        }
      ]
    });
  }

  // 4. Euforia por buena racha o presión de directiva
  if (ctx.streak >= 3 || ctx.confidence < 55) {
    const isCrisis = ctx.confidence < 55;
    candidates.push({
      templateKey: isCrisis ? "ev_board_ultimatum" : "ev_press_momentum",
      weight: 4,
      title: isCrisis ? "⚠️ Reunión Extraordinaria con la Directiva" : "🎙️ Euforia en Sala de Prensa",
      body: isCrisis
        ? `La junta directiva de ${clubName} expresa preocupación por la irregularidad del equipo y exige un mensaje firme ante la afición.`
        : `Tras encadenar ${ctx.streak} victorias seguidas, la prensa pregunta si ${clubName} es el máximo candidato al título.`,
      choices: isCrisis
        ? [
            {
              label: "Comprometerse a revertir el rumbo (+6% Confianza, +4 Moral)",
              effect: { confidence: 6, moraleDelta: 4 }
            },
            { label: "Pedir paciencia y respaldo a largo plazo (+3% Confianza)", effect: { confidence: 3 } }
          ]
        : [
            {
              label: "Asumir el favoritismo (+6% Confianza, +4 Moral)",
              effect: { confidence: 6, moraleDelta: 4 }
            },
            {
              label: "Mantener perfil bajo partido a partido (+3% Confianza, +6 Energía)",
              effect: { confidence: 3, staminaDelta: 6 }
            }
          ]
    });
  }

  // 5. Cantera contextual
  candidates.push({
    templateKey: "ev_academy_gem",
    weight: ctx.youngProspect ? 1 : 2,
    title: "🌟 Informe del Ojeador Juvenil",
    body: `El director de cantera de ${clubName} destaca a un mediocampista de 17 años despuntando en el filial y solicita su ficha profesional.`,
    choices: [
      {
        label: "Promover al primer equipo (-2.5 M€ bono firma)",
        effect: { budget: -2500000, spawnYouth: true }
      },
      { label: "Dejarlo madurar en el filial (+2% Confianza)", effect: { budget: 0, confidence: 2 } }
    ]
  });

  return candidates;
}

export function maybeGenerateManagerJobOffer(state, { rng = Math.random, now = Date.now } = {}) {
  const trophiesCount = (state.trophies || []).length;
  const mgrLevel = state.managerProfile?.level || 1;
  const currentClub = state.clubs?.[state.userClubId];
  if (!currentClub) return null;

  if (trophiesCount === 0 && mgrLevel < 2) return null;
  if (!chance(0.14, rng)) return null;

  const humanClubIds = new Set([state.userClubId, ...(state.mpManagers || []).map(m => m.clubId)]);

  const minOvr = Math.min(84, (currentClub.ovr || 75) + 1);
  const suitors = Object.values(state.clubs || {}).filter(
    c => !humanClubIds.has(c.id) && c.ovr >= minOvr && c.leagueId !== currentClub.leagueId
  );
  if (!suitors.length) return null;

  const targetClub = pickRandom(suitors, rng);
  const clubName = targetClub.name;
  const leagueName = targetClub.leagueName;
  const country = targetClub.country;

  return {
    id: `job_offer_${targetClub.id}_${now()}`,
    type: "manager_job_offer",
    targetClubId: targetClub.id,
    title: `💼 Oferta de Banquillo Internacional: ${targetClub.flag || ""} ${clubName}`,
    body: `La directiva de ${clubName} (${leagueName}, OVR ${targetClub.ovr}) está impresionada con tu palmarés y te ofrece tomar las riendas del club de inmediato con un presupuesto de ${((targetClub.budget || 45000000) / 1e6).toFixed(1)} M€.\n\n⚠️ Si aceptas, abandonarás tu club actual y te trasladarás a ${country}.`,
    date: `Temporada ${state.season || 1}`,
    choices: [
      { label: `✍️ Firmar por ${clubName} (${leagueName})` },
      { label: "Rechazar oferta y seguir en mi club actual (+4% Confianza)" }
    ],
    resolved: false
  };
}

/**
 * Construye de forma pura el próximo evento narrativo contextual (sin mutar el store).
 */
export function buildContextualEvent(state, { rng = Math.random, now = Date.now } = {}) {
  const jobOffer = maybeGenerateManagerJobOffer(state, { rng, now });
  if (jobOffer) return jobOffer;

  const ctx = analyzeClubContext(state);
  const recentKeys = new Set(
    (state.inbox || [])
      .slice(0, 3)
      .map(item => item.templateKey)
      .filter(Boolean)
  );
  let pool = buildContextualEventPool(ctx).filter(c => !recentKeys.has(c.templateKey));
  if (pool.length === 0) {
    pool = buildContextualEventPool(ctx);
  }

  const expanded = [];
  pool.forEach(item => {
    for (let i = 0; i < (item.weight || 1); i++) expanded.push(item);
  });

  const chosen = pickRandom(expanded, rng) || pool[0];
  return {
    id: `ev_${now()}`,
    templateKey: chosen.templateKey,
    title: chosen.title,
    body: chosen.body,
    date: `Temporada ${state.season || 1}`,
    choices: chosen.choices,
    resolved: false
  };
}

export function triggerPostMatchEvent(options = {}) {
  const state = store.get();
  if (!state.userClubId) return null;

  const newEvent = buildContextualEvent(state, options);
  store.update(["inbox"], draft => {
    draft.inbox = [newEvent, ...(draft.inbox || [])];
  });
  return newEvent;
}

function switchManagerClub(draft, newClubId) {
  const oldClubId = draft.userClubId;
  const newClub = draft.clubs?.[newClubId];
  if (!newClub || oldClubId === newClubId) return;

  if (draft.clubs[oldClubId]) {
    draft.clubs[oldClubId].budget = draft.budget;
  }

  draft.userClubId = newClubId;
  draft.budget = newClub.budget || 40000000;
  draft.boardConfidence = 85;

  if (Array.isArray(draft.mpManagers)) {
    const activeMgr = draft.mpManagers.find(m => m.clubId === oldClubId);
    if (activeMgr) {
      activeMgr.clubId = newClubId;
      activeMgr.budget = draft.budget;
    }
  }

  const comps = draft.competitions;
  if (comps && comps.otherLeagues?.[newClub.leagueId]) {
    const prevPrimary = comps.league_1;
    const nextPrimary = comps.otherLeagues[newClub.leagueId];

    delete comps.otherLeagues[newClub.leagueId];
    if (prevPrimary?.realId) {
      comps.otherLeagues[prevPrimary.realId] = { ...prevPrimary, id: prevPrimary.realId };
    }
    comps.league_1 = { ...nextPrimary, id: "league_1" };
  }
}

export function resolveInboxChoice(eventId, choiceIdx, options = {}) {
  const { now = Date.now } = options;
  const state = store.get();
  const ev = (state.inbox || []).find(item => item.id === eventId);
  if (!ev || ev.resolved) return;

  const choice = ev.choices[choiceIdx];
  if (!choice) return;

  if (ev.type === "sponsor_selection") {
    if (choice.sponsorOfferId) {
      selectClubSponsor(choice.sponsorOfferId);
    }
    store.update(["inbox"], draft => {
      const target = draft.inbox.find(item => item.id === eventId);
      if (target) {
        target.resolved = true;
        target.chosenLabel = choice.label;
      }
    });
    return;
  }

  if (ev.type === "manager_job_offer") {
    store.update(
      ["inbox", "userClubId", "budget", "boardConfidence", "clubs", "competitions", "mpManagers"],
      draft => {
        const target = draft.inbox.find(item => item.id === eventId);
        target.resolved = true;
        target.chosenLabel = choice.label;

        if (choiceIdx === 0 && ev.targetClubId && draft.clubs[ev.targetClubId]) {
          switchManagerClub(draft, ev.targetClubId);
        } else {
          draft.boardConfidence = Math.min(100, (draft.boardConfidence || 80) + 4);
        }
      }
    );
    return;
  }

  store.update(["inbox", "budget", "boardConfidence", "players"], draft => {
    const target = draft.inbox.find(item => item.id === eventId);
    target.resolved = true;
    target.chosenLabel = choice.label;

    if (choice.effect?.budget) {
      draft.budget = Math.max(0, (draft.budget || 0) + choice.effect.budget);
    }
    if (choice.effect?.confidence) {
      draft.boardConfidence = Math.min(
        100,
        Math.max(0, (draft.boardConfidence || 80) + choice.effect.confidence)
      );
    }
    if (choice.effect?.moraleDelta) {
      Object.values(draft.players || {}).forEach(p => {
        if (p.clubId === draft.userClubId) {
          p.morale = Math.min(100, Math.max(30, (p.morale ?? 80) + choice.effect.moraleDelta));
        }
      });
    }
    if (choice.effect?.staminaDelta) {
      Object.values(draft.players || {}).forEach(p => {
        if (p.clubId === draft.userClubId) {
          p.stamina = Math.min(100, Math.max(30, (p.stamina ?? 90) + choice.effect.staminaDelta));
        }
      });
    }
    if (choice.effect?.spawnYouth) {
      const userClub = draft.clubs?.[draft.userClubId];
      const yId = `p_youth_${now()}`;
      draft.players[yId] = {
        id: yId,
        clubId: draft.userClubId,
        name: "Hugo Promesa",
        nationality: userClub?.country || "España",
        flag: userClub?.flag || "🇪🇸",
        pos: "MED",
        age: 17,
        ovr: 76,
        stamina: 100,
        morale: 95,
        starter: false,
        contractYears: 4,
        wage: 8000
      };
    }
  });
}
