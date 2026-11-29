import { store } from "../core/state.js";
import { getNextUserEvent, initCompetitions } from "../engine/competitions.js";
import { startLiveMatch } from "../engine/match-live.js";
import { buyPlayer, sellPlayer, respondToTransferOffer } from "../engine/transfers.js";
import { makeLowballOffer, loanPlayer, resolveNegotiationCounter } from "../engine/market-advanced.js";
import { runEndOfSeasonTransition } from "../engine/season-transition.js";
import { autoPickBestXI } from "../engine/squad-manager.js";
import { simulateQuickMatch } from "../engine/quick-sim.js";
import {
  scoutYouthRegion,
  signProspectToAcademy,
  promoteAcademyPlayerToFirstTeam,
  releaseAcademyPlayer
} from "../engine/youth-scouting.js";
import { ensureFreeAgentsPool, signFreeAgent } from "../engine/player-development.js";
import {
  ensureCareerHooksState,
  grantManagerXp,
  unlockManagerPerk,
  evaluateObjectivesProgress
} from "../engine/career-hooks.js";
import { processSeasonRetirementsAndRegens } from "../engine/world-longevity.js";
import { switchActiveManager, syncCurrentManagerSnapshot } from "../engine/multiplayer-local.js";
import {
  createOnlineRoom,
  pushOnlineWorldState,
  pullOnlineWorldState,
  startOnlineAutoSync,
  stopOnlineAutoSync
} from "../engine/multiplayer-online.js";
import { injectCustomLegends } from "../data/custom-legends.js";
import { triggerPostMatchEvent, resolveInboxChoice } from "../ai/director.js";
import { renewPlayerContract } from "../engine/progression.js";
import { upgradeStaff } from "../engine/staff.js";
import { setTrainingPlan } from "../engine/training.js";
import { promoteYouthProspect } from "../engine/academy.js";
import { isPlayerUnavailable } from "../engine/medical.js";
import { buildWorldDatabase } from "../data/world-database.js";
import { renderEnhancedPitch } from "./pitch-renderer.js";
import { showToast } from "./toast.js";
import { renderTacticsExtrasUI } from "./tactics-extras.js";
import { renderWorldExpansionUI } from "./world-expansion-ui.js";
import { playAnimatedQuickSim } from "./match-cinematics.js";
import { renderClubSelection } from "./views/lobby-view.js";
import { renderLiveMatchView, updateLiveMatchDynamicParts } from "./views/match-view.js";
import { renderAppShell } from "./views/app-shell.js";
import { registerGlobalDelegates } from "./events/global-delegates.js";

let lastLiveLayoutKey = "";

const uiState = {
  selectedPreviewLeague: "esp_1",
  selectedStandingsView: "league_1",
  inspectedPlayerId: null,
  setupMode: "solo",
  mpDraftSlots: [
    { name: "Mánager 1", clubId: "" },
    { name: "Mánager 2", clubId: "" }
  ],
  joinRoomCodeInput: "",
  fetchedOnlineRoom: null
};

export function initUI() {
  const root = document.getElementById("view-root");
  if (!root) return;

  const s = store.get();
  const hasValidClubs =
    s.clubs &&
    Object.keys(s.clubs).length >= 100 &&
    Object.values(s.clubs).some(c => c && c.leagueId === "col_1");

  if (!hasValidClubs) {
    const world = buildWorldDatabase();
    store.update(["clubs", "players", "liveMatch", "competitions", "activeCompId"], draft => {
      draft.clubs = world.clubs;
      draft.players = world.players;
      draft.liveMatch = null;
      draft.competitions = initCompetitions(world.clubs, draft.userClubId);
      draft.activeCompId = "league_1";
    });
  } else if (s.liveMatch || !s.competitions?.league_1?.schedule?.length) {
    store.update(["liveMatch", "competitions", "activeCompId"], draft => {
      draft.liveMatch = null;
      if (!draft.competitions?.league_1?.schedule?.length) {
        draft.competitions = initCompetitions(draft.clubs, draft.userClubId);
        draft.activeCompId = "league_1";
      }
    });
  }

  ensureFreeAgentsPool();
  injectCustomLegends();
  ensureCareerHooksState();
  if (store.get().onlineRoomCode) {
    startOnlineAutoSync();
  }

  registerGlobalDelegates(uiState, {
    render,
    syncOnlineIfActive,
    handleSeasonEndHooks
  });

  store.subscribe(render);
  render();
}

function syncOnlineIfActive() {
  if (store.get().onlineRoomCode) {
    pushOnlineWorldState();
  }
}

function render() {
  const state = store.get();
  const root = document.getElementById("view-root");
  if (!root) return;

  if (!state.userClubId) {
    lastLiveLayoutKey = "";
    root.innerHTML = renderClubSelection(state, uiState);
    renderWorldExpansionUI();
    return;
  }

  ensureCareerHooksState();

  if (state.liveMatch) {
    const m = state.liveMatch;
    const isUserHome = m.homeId === state.userClubId;
    const activeTactic = isUserHome ? (m.homeTactic || "Equilibrado") : (m.awayTactic || "Equilibrado");
    const layoutKey = `${m.homeId}_${m.awayId}_${m.paused}_${m.finished}_${activeTactic}_${m.subsUsed || 0}_${Boolean(m.shootout)}`;

    if (layoutKey !== lastLiveLayoutKey || !document.getElementById("pitch-canvas")) {
      lastLiveLayoutKey = layoutKey;
      root.innerHTML = renderLiveMatchView(state);
    } else {
      updateLiveMatchDynamicParts(state);
    }
    renderTacticsExtrasUI();
    renderEnhancedPitch(document.getElementById("pitch-canvas"), state.liveMatch, state.clubs);
    return;
  }

  lastLiveLayoutKey = "";
  const activeEl = document.activeElement;
  const wasSearching = activeEl && activeEl.id === "market-search-input";
  const cursorPos = wasSearching ? activeEl.selectionStart : null;

  root.innerHTML = renderAppShell(state, {
    selectedStandingsView: uiState.selectedStandingsView,
    inspectedPlayerId: uiState.inspectedPlayerId
  });

  renderTacticsExtrasUI();
  renderWorldExpansionUI();
  bindEvents(state);

  if (wasSearching) {
    const newInput = document.getElementById("market-search-input");
    if (newInput) {
      newInput.focus();
      if (typeof cursorPos === "number") newInput.setSelectionRange(cursorPos, cursorPos);
    }
  }
}

function handleSeasonEndHooks(seasonNum) {
  syncCurrentManagerSnapshot();
  processSeasonRetirementsAndRegens();
  runEndOfSeasonTransition();
  grantManagerXp(500, `Temporada ${seasonNum} completada`);
  ensureCareerHooksState();
  syncCurrentManagerSnapshot();
  syncOnlineIfActive();
  showToast(`🏆 ¡Temporada ${seasonNum} Finalizada! Revisa Despacho y Prensa (Gala y Regens) y Salón de la Fama.`, "success", 5800);
}

function runQuickSimulationFlow() {
  const stBefore = store.get();
  const nextEv = getNextUserEvent(stBefore);
  const res = simulateQuickMatch();
  if (!res.ok) {
    showToast(res.msg, "warning");
    if (res.needsLineup) store.update(["activeTab"], draft => { draft.activeTab = "squad"; });
    return;
  }
  const stAfter = store.get();
  const won = res.outcome === "success";
  grantManagerXp(won ? 180 : res.outcome === "info" ? 90 : 40, "Partido jugado");
  evaluateObjectivesProgress({ wonMatch: won });
  syncCurrentManagerSnapshot();
  syncOnlineIfActive();

  const scoreMatch = res.msg.match(/(\d+)\s*-\s*(\d+)/);
  const gh = scoreMatch ? Number(scoreMatch[1]) : (won ? 2 : 1);
  const ga = scoreMatch ? Number(scoreMatch[2]) : (won ? 1 : 2);
  const homeClub = nextEv?.match ? stAfter.clubs[nextEv.match[0]] : stAfter.clubs[stAfter.userClubId];
  const awayClub = nextEv?.match ? stAfter.clubs[nextEv.match[1]] : { name: "Rival", ovr: 76 };

  playAnimatedQuickSim(homeClub, awayClub, gh, ga, () => {
    showToast(res.msg, res.outcome || "info", 4500);
    if (res.seasonFinished) {
      const seasonNum = store.get().season || 1;
      setTimeout(() => handleSeasonEndHooks(seasonNum), 350);
    }
  });
}

function bindEvents(state) {
  document.getElementById("btn-reset")?.addEventListener("click", async () => {
    stopOnlineAutoSync();
    await store.reset();
  });

  document.getElementById("btn-publish-online-room")?.addEventListener("click", async () => {
    showToast("🌐 Creando sala online en la nube...", "info", 2000);
    const res = await createOnlineRoom();
    showToast(res.msg, res.ok ? "success" : "warning", 6000);
  });

  document.getElementById("btn-copy-room-code")?.addEventListener("click", () => {
    const code = store.get().onlineRoomCode;
    if (code && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      showToast(`📋 Código ${code} copiado al portapapeles.`, "success");
    }
  });

  document.getElementById("btn-manual-sync-online")?.addEventListener("click", async () => {
    const updated = await pullOnlineWorldState();
    showToast(updated ? "✅ Sala sincronizada con los últimos movimientos." : "✔️ Tu sala ya está al día.", "info");
  });

  document.getElementById("btn-home-check-sync")?.addEventListener("click", async () => {
    const updated = await pullOnlineWorldState();
    showToast(updated ? "✅ ¡Estado actualizado!" : "⏳ Tus amigos aún no terminan su partido.", "info");
  });

  document.querySelectorAll(".nav-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      store.update(["activeTab"], draft => { draft.activeTab = btn.dataset.tab; });
    });
  });

  document.querySelectorAll(".btn-switch-manager").forEach(btn => {
    btn.addEventListener("click", () => {
      if (store.get().onlineRoomCode) return;
      const res = switchActiveManager(Number(btn.dataset.midx));
      if (res.ok) showToast(res.msg, "info");
    });
  });

  document.getElementById("btn-next-manager-turn")?.addEventListener("click", () => {
    const st = store.get();
    if (st.onlineRoomCode) return;
    const nextIdx = ((st.activeManagerIndex || 0) + 1) % (st.mpManagers?.length || 1);
    const res = switchActiveManager(nextIdx);
    if (res.ok) showToast(res.msg, "info");
  });

  const launchNextMatch = () => {
    const nextEvent = getNextUserEvent(state);
    if (nextEvent && !nextEvent.waitingForOthers && nextEvent.match) {
      const userSquad = Object.values(state.players || {}).filter(p => p.clubId === state.userClubId);
      const validStarters = userSquad.filter(p => p.starter && !isPlayerUnavailable(p)).length;
      if (validStarters !== 11) {
        showToast(`Necesitas 11 titulares disponibles (tienes ${validStarters}). Usa "Mejor XI" o ajusta tu plantilla.`, "warning");
        store.update(["activeTab"], draft => { draft.activeTab = "squad"; });
        return;
      }
      const isKnockout = nextEvent.compId === "cup_1" || nextEvent.compId === "cont_1";
      store.update(["activeCompId"], draft => { draft.activeCompId = nextEvent.compId; });
      startLiveMatch(nextEvent.match[0], nextEvent.match[1], null, isKnockout);
    }
  };

  document.getElementById("btn-play-match")?.addEventListener("click", launchNextMatch);
  document.getElementById("btn-sidebar-play")?.addEventListener("click", launchNextMatch);
  document.getElementById("btn-quick-sim")?.addEventListener("click", runQuickSimulationFlow);
  document.getElementById("btn-sidebar-quicksim")?.addEventListener("click", runQuickSimulationFlow);

  document.querySelectorAll(".btn-auto-best-xi").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = autoPickBestXI();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-unlock-perk").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = unlockManagerPerk(btn.dataset.perk);
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.getElementById("btn-gen-event")?.addEventListener("click", () => triggerPostMatchEvent());

  document.getElementById("btn-promote-youth")?.addEventListener("click", () => {
    const res = promoteYouthProspect();
    if (res.ok) {
      grantManagerXp(120, "Canterano ascendido");
      evaluateObjectivesProgress({ signedU21: true });
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
    }
    showToast(res.msg, res.ok ? "success" : "warning");
  });

  document.querySelectorAll(".btn-scout-region").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = scoutYouthRegion(btn.dataset.region);
      syncCurrentManagerSnapshot();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-sign-academy").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = signProspectToAcademy(btn.dataset.repid);
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-promote-academy-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = promoteAcademyPlayerToFirstTeam(btn.dataset.acid);
      if (res.ok) {
        grantManagerXp(140, "Promesa juvenil ascendida");
        evaluateObjectivesProgress({ signedU21: true });
        syncCurrentManagerSnapshot();
        syncOnlineIfActive();
      }
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-release-academy-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = releaseAcademyPlayer(btn.dataset.acid);
      showToast(res.msg, "info");
    });
  });

  document.querySelectorAll(".btn-toggle-starter").forEach(btn => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.pid;
      const p = store.get().players[pid];
      if (!p || isPlayerUnavailable(p)) return;
      store.update(["players"], draft => {
        draft.players[pid].starter = !draft.players[pid].starter;
      });
      syncOnlineIfActive();
    });
  });

  document.querySelectorAll(".btn-renew-contract").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = renewPlayerContract(btn.dataset.pid);
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-sell-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = sellPlayer(btn.dataset.pid);
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-training-plan").forEach(btn => {
    btn.addEventListener("click", () => {
      setTrainingPlan(btn.dataset.plan);
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast("Plan de entrenamiento semanal actualizado.", "info");
    });
  });

  document.querySelectorAll(".btn-upgrade-staff").forEach(btn => {
    btn.addEventListener("click", () => {
      const res = upgradeStaff(btn.dataset.key);
      if (res.ok) {
        grantManagerXp(100, "Mejora de club");
        syncCurrentManagerSnapshot();
        syncOnlineIfActive();
      }
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-filter-pos").forEach(btn => {
    btn.addEventListener("click", () => {
      store.update(["marketPosFilter"], draft => { draft.marketPosFilter = btn.dataset.pos; });
    });
  });

  document.querySelectorAll(".btn-filter-league").forEach(btn => {
    btn.addEventListener("click", () => {
      store.update(["marketLeagueFilter"], draft => { draft.marketLeagueFilter = btn.dataset.league; });
    });
  });

  document.getElementById("market-search-input")?.addEventListener("input", e => {
    const val = e.target.value;
    store.update(["marketSearchQuery"], draft => { draft.marketSearchQuery = val; });
  });

  document.getElementById("market-age-select")?.addEventListener("change", e => {
    const val = e.target.value;
    store.update(["marketAgeFilter"], draft => { draft.marketAgeFilter = val; });
  });

  document.getElementById("market-ovr-select")?.addEventListener("change", e => {
    const val = Number(e.target.value);
    store.update(["marketMinOvr"], draft => { draft.marketMinOvr = val; });
  });

  document.getElementById("btn-clear-market-filters")?.addEventListener("click", () => {
    store.update(["marketPosFilter", "marketLeagueFilter", "marketAgeFilter", "marketMinOvr", "marketSearchQuery"], draft => {
      draft.marketPosFilter = "ALL";
      draft.marketLeagueFilter = "ALL";
      draft.marketAgeFilter = "ALL";
      draft.marketMinOvr = 0;
      draft.marketSearchQuery = "";
    });
  });

  document.querySelectorAll(".btn-select-standings").forEach(btn => {
    btn.addEventListener("click", () => {
      uiState.selectedStandingsView = btn.dataset.lid;
      render();
    });
  });

  document.querySelectorAll(".btn-formation").forEach(btn => {
    btn.addEventListener("click", () => {
      const form = btn.dataset.form;
      store.update(["clubs"], draft => {
        draft.clubs[state.userClubId].formation = form;
      });
      syncOnlineIfActive();
    });
  });

  document.querySelectorAll(".btn-kit-mode").forEach(btn => {
    btn.addEventListener("click", () => {
      const kit = btn.dataset.kit;
      store.update(["clubs"], draft => {
        draft.clubs[state.userClubId].kitMode = kit;
      });
      syncOnlineIfActive();
    });
  });

  document.querySelectorAll(".btn-buy-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.pid;
      const targetPlayer = store.get().players?.[pid];
      const res = buyPlayer(pid, false);
      if (!res.ok) {
        if (res.needsCounter && confirm(`${res.msg}\n\n¿Deseas aceptar la contraoferta y ficharlo ahora?`)) {
          const retry = buyPlayer(pid, true);
          if (retry.ok && (targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          showToast(retry.msg, retry.ok ? "success" : "error");
        } else if (!res.needsCounter) {
          showToast(res.msg, "warning");
        }
      } else {
        if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
        syncCurrentManagerSnapshot();
        syncOnlineIfActive();
        showToast(res.msg, "success");
      }
    });
  });

  document.querySelectorAll(".btn-sign-free-agent").forEach(btn => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.pid;
      const targetPlayer = store.get().players?.[pid];
      const res = signFreeAgent(pid);
      if (res.ok && (targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-lowball-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.pid;
      const targetPlayer = store.get().players?.[pid];
      const res = makeLowballOffer(pid);
      if (res.ok && (targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-loan-player").forEach(btn => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.pid;
      const targetPlayer = store.get().players?.[pid];
      const res = loanPlayer(pid);
      if (res.ok && (targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
      showToast(res.msg, res.ok ? "success" : "warning");
    });
  });

  document.querySelectorAll(".btn-event-choice").forEach(btn => {
    btn.addEventListener("click", () => {
      const evId = btn.dataset.evid;
      const idx = Number(btn.dataset.idx);
      if (btn.dataset.type === "transfer_offer") {
        respondToTransferOffer(evId, idx);
      } else if (btn.dataset.type === "negotiation_counter") {
        const res = resolveNegotiationCounter(evId, idx);
        if (res?.msg) showToast(res.msg, res.ok ? "success" : "warning");
      } else {
        resolveInboxChoice(evId, idx);
      }
      syncCurrentManagerSnapshot();
      syncOnlineIfActive();
    });
  });

  document.querySelectorAll(".tactic-slider").forEach(slider => {
    slider.addEventListener("input", () => {
      const key = slider.dataset.key;
      const val = Number(slider.value);
      const labelEl = document.getElementById(`val-${key}`);
      if (labelEl) labelEl.textContent = `${val}%`;

      if (key === "mentality") {
        const shift = ((val - 50) / 50) * 16;
        document.querySelectorAll(".tactic-node").forEach(node => {
          if (node.dataset.isGk === "1") return;
          const base = Number(node.dataset.baseX);
          node.style.left = `${Math.max(12, Math.min(92, base + shift))}%`;
        });
      }
    });

    slider.addEventListener("change", () => {
      const key = slider.dataset.key;
      const val = Number(slider.value);
      store.update(["clubs"], draft => {
        if (!draft.clubs[state.userClubId].tactics) {
          draft.clubs[state.userClubId].tactics = { mentality: 55, tempo: 55, press: 55 };
        }
        draft.clubs[state.userClubId].tactics[key] = val;
      });
      syncOnlineIfActive();
    });
  });
}