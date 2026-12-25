/**
 * src/ui/events/global-delegates.js - Delegación global de eventos (Lobby, Modal y Partido en Vivo)
 */

import { store } from "../../core/state.js";
import { initCompetitions, completeRoundWithUserResult } from "../../engine/competitions.js";
import { togglePauseMatch, setTactic, makeLiveSubstitution } from "../../engine/match-live.js";
import { buyPlayer, sellPlayer, maybeGenerateIncomingOffer } from "../../engine/transfers.js";
import { makeLowballOffer, loanPlayer, submitInteractiveOffer } from "../../engine/market-advanced.js";
import {
  ensureFreeAgentsPool,
  signFreeAgent,
  retrainPlayerPosition,
  applyIndividualFocus
} from "../../engine/player-development.js";
import {
  ensureCareerHooksState,
  grantManagerXp,
  evaluateObjectivesProgress
} from "../../engine/career-hooks.js";
import { startMultiplayerCareer, syncCurrentManagerSnapshot } from "../../engine/multiplayer-local.js";
import { fetchOnlineRoom, joinOnlineRoomAsManager } from "../../engine/multiplayer-online.js";
import { injectCustomLegends } from "../../data/custom-legends.js";
import { generateSeasonSponsorOffers } from "../../engine/economy-market.js";
import { triggerPostMatchEvent } from "../../ai/director.js";
import {
  processRoundProgression,
  renewPlayerContract,
  recordMatchInCareer
} from "../../engine/progression.js";
import { toggleMute } from "../../engine/audio.js";
import { applyPostMatchMedicalAndCards, advanceMedicalRecovery } from "../../engine/medical.js";
import { showToast } from "../toast.js";

let initialized = false;

export function registerGlobalDelegates(uiState, { render, syncOnlineIfActive, handleSeasonEndHooks }) {
  if (initialized) return;
  initialized = true;

  document.addEventListener(
    "click",
    async e => {
      const previewLeagueBtn = e.target.closest(".btn-preview-league");
      if (previewLeagueBtn) {
        e.preventDefault();
        e.stopImmediatePropagation();
        uiState.selectedPreviewLeague = previewLeagueBtn.dataset.lid;
        render();
        return;
      }

      const modeBtn = e.target.closest(".btn-setup-mode");
      if (modeBtn) {
        e.preventDefault();
        e.stopImmediatePropagation();
        uiState.setupMode = modeBtn.dataset.mode;
        render();
        return;
      }

      if (e.target.id === "btn-search-online-room") {
        const res = await fetchOnlineRoom(uiState.joinRoomCodeInput);
        if (!res.ok) {
          uiState.fetchedOnlineRoom = null;
          showToast(res.msg, "warning");
        } else {
          uiState.fetchedOnlineRoom = res.room;
          showToast(`🌐 Sala ${res.room.room_code} cargada.`, "success");
        }
        render();
        return;
      }

      const joinMgrBtn = e.target.closest(".btn-join-as-manager");
      if (joinMgrBtn && uiState.fetchedOnlineRoom) {
        const res = joinOnlineRoomAsManager(uiState.fetchedOnlineRoom, joinMgrBtn.dataset.mgrid);
        if (res.ok) {
          uiState.selectedStandingsView = "league_1";
          showToast(res.msg, "success", 5000);
        } else {
          showToast(res.msg, "warning");
        }
        return;
      }

      if (e.target.id === "btn-mp-add-slot") {
        if (uiState.mpDraftSlots.length < 6) {
          uiState.mpDraftSlots.push({ name: `Mánager ${uiState.mpDraftSlots.length + 1}`, clubId: "" });
          render();
        }
        return;
      }

      const removeSlotBtn = e.target.closest(".btn-mp-remove-slot");
      if (removeSlotBtn) {
        const idx = Number(removeSlotBtn.dataset.idx);
        if (uiState.mpDraftSlots.length > 2) {
          uiState.mpDraftSlots.splice(idx, 1);
          render();
        }
        return;
      }

      if (e.target.id === "btn-start-mp-career") {
        const res = startMultiplayerCareer(uiState.mpDraftSlots);
        if (!res.ok) {
          showToast(res.msg, "warning");
        } else {
          uiState.selectedStandingsView = "league_1";
          showToast(res.msg, "success");
        }
        return;
      }

      const inspectEl = e.target.closest(".btn-inspect-player");
      if (inspectEl) {
        uiState.inspectedPlayerId = inspectEl.dataset.pid;
        render();
        return;
      }

      if (e.target.id === "btn-close-player-modal" || e.target.id === "player-modal-backdrop") {
        uiState.inspectedPlayerId = null;
        render();
        return;
      }

      const submitNegBtn = e.target.closest("#btn-submit-negotiation");
      if (submitNegBtn) {
        const pid = submitNegBtn.dataset.pid;
        const targetPlayer = store.get().players?.[pid];
        const offerVal = Number(document.getElementById("neg-offer-slider")?.value || 0);
        const res = submitInteractiveOffer(pid, offerVal, 4);
        showToast(res.msg, res.ok ? "success" : "warning", 5000);
        if (res.ok) {
          if (!res.isCounter && (targetPlayer?.age || 25) <= 21) {
            evaluateObjectivesProgress({ signedU21: true });
          }
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          uiState.inspectedPlayerId = null;
          render();
        }
        return;
      }

      const modalRetrainBtn = e.target.closest(".btn-modal-retrain");
      if (modalRetrainBtn) {
        const res = retrainPlayerPosition(modalRetrainBtn.dataset.pid, modalRetrainBtn.dataset.pos);
        syncOnlineIfActive();
        showToast(res.msg, res.ok ? "success" : "warning");
        render();
        return;
      }

      const modalFocusBtn = e.target.closest(".btn-modal-focus");
      if (modalFocusBtn) {
        const res = applyIndividualFocus(modalFocusBtn.dataset.pid, modalFocusBtn.dataset.focus);
        syncOnlineIfActive();
        showToast(res.msg, res.ok ? "success" : "warning");
        render();
        return;
      }

      const modalFreeBtn = e.target.closest(".btn-modal-free-agent");
      if (modalFreeBtn) {
        const pid = modalFreeBtn.dataset.pid;
        const targetPlayer = store.get().players?.[pid];
        const res = signFreeAgent(pid);
        showToast(res.msg, res.ok ? "success" : "warning");
        if (res.ok) {
          if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          uiState.inspectedPlayerId = null;
        }
        render();
        return;
      }

      const modalBuyBtn = e.target.closest(".btn-modal-buy");
      if (modalBuyBtn) {
        const pid = modalBuyBtn.dataset.pid;
        const targetPlayer = store.get().players?.[pid];
        const res = buyPlayer(pid, false);
        if (!res.ok) {
          if (
            res.needsCounter &&
            confirm(`${res.msg}\n\n¿Deseas aceptar la contraoferta y ficharlo ahora?`)
          ) {
            const retry = buyPlayer(pid, true);
            showToast(retry.msg, retry.ok ? "success" : "error");
            if (retry.ok) {
              if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
              syncCurrentManagerSnapshot();
              syncOnlineIfActive();
              uiState.inspectedPlayerId = null;
            }
          } else if (!res.needsCounter) {
            showToast(res.msg, "warning");
          }
        } else {
          showToast(res.msg, "success");
          if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          uiState.inspectedPlayerId = null;
        }
        render();
        return;
      }

      const modalLowBtn = e.target.closest(".btn-modal-lowball");
      if (modalLowBtn) {
        const pid = modalLowBtn.dataset.pid;
        const targetPlayer = store.get().players?.[pid];
        const res = makeLowballOffer(pid);
        showToast(res.msg, res.ok ? "success" : "warning");
        if (res.ok) {
          if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          uiState.inspectedPlayerId = null;
        }
        render();
        return;
      }

      const modalLoanBtn = e.target.closest(".btn-modal-loan");
      if (modalLoanBtn) {
        const pid = modalLoanBtn.dataset.pid;
        const targetPlayer = store.get().players?.[pid];
        const res = loanPlayer(pid);
        showToast(res.msg, res.ok ? "success" : "warning");
        if (res.ok) {
          if ((targetPlayer?.age || 25) <= 21) evaluateObjectivesProgress({ signedU21: true });
          syncCurrentManagerSnapshot();
          syncOnlineIfActive();
          uiState.inspectedPlayerId = null;
        }
        render();
        return;
      }

      const modalRenewBtn = e.target.closest(".btn-modal-renew");
      if (modalRenewBtn) {
        const res = renewPlayerContract(modalRenewBtn.dataset.pid);
        syncCurrentManagerSnapshot();
        syncOnlineIfActive();
        showToast(res.msg, res.ok ? "success" : "warning");
        render();
        return;
      }

      const modalSellBtn = e.target.closest(".btn-modal-sell");
      if (modalSellBtn) {
        const res = sellPlayer(modalSellBtn.dataset.pid);
        syncCurrentManagerSnapshot();
        syncOnlineIfActive();
        showToast(res.msg, res.ok ? "success" : "warning");
        if (res.ok) uiState.inspectedPlayerId = null;
        render();
        return;
      }

      const selectBtn = e.target.closest(".btn-select-club");
      if (selectBtn) {
        const clubId = selectBtn.dataset.id;
        uiState.selectedStandingsView = "league_1";
        store.update(
          [
            "isMultiplayer",
            "mpManagers",
            "onlineRoomCode",
            "userClubId",
            "budget",
            "competitions",
            "activeCompId"
          ],
          draft => {
            draft.isMultiplayer = false;
            draft.mpManagers = [];
            draft.onlineRoomCode = null;
            draft.userClubId = clubId;
            draft.budget = draft.clubs[clubId]?.budget || 50000000;
            draft.competitions = initCompetitions(draft.clubs, clubId);
            draft.activeCompId = "league_1";
          }
        );
        ensureFreeAgentsPool();
        injectCustomLegends();
        ensureCareerHooksState();
        generateSeasonSponsorOffers();
        return;
      }

      const audioBtn = e.target.closest("#btn-toggle-audio");
      if (audioBtn) {
        const muted = toggleMute();
        audioBtn.textContent = muted ? "🔇" : "🔊";
        return;
      }

      const pauseBtn = e.target.closest("#btn-pause-match");
      if (pauseBtn) {
        togglePauseMatch();
        return;
      }

      const subBtn = e.target.closest("#btn-confirm-sub");
      if (subBtn) {
        const outIdx = Number(document.getElementById("sub-out-select")?.value);
        const inPid = document.getElementById("sub-in-select")?.value;
        const res = makeLiveSubstitution(outIdx, inPid);
        showToast(res.msg, res.ok ? "success" : "warning");
        return;
      }

      const liveMentBtn = e.target.closest(".btn-live-mentality");
      if (liveMentBtn) {
        const tactic = liveMentBtn.dataset.tactic;
        const state = store.get();
        const isUserHome = state.liveMatch?.homeId === state.userClubId;
        setTactic(isUserHome, tactic);
        return;
      }

      const finishBtn = e.target.closest("#btn-finish-match");
      if (finishBtn) {
        const stateBefore = store.get();
        const m = stateBefore.liveMatch;
        if (m) {
          const compId = stateBefore.activeCompId || "league_1";
          const wasUserHome = m.homeId === stateBefore.userClubId;
          const userGoals = wasUserHome ? m.gh : m.ga;
          const rivalGoals = wasUserHome ? m.ga : m.gh;
          const won = userGoals > rivalGoals;

          try {
            advanceMedicalRecovery();
            applyPostMatchMedicalAndCards(m);
            completeRoundWithUserResult(m.homeId, m.awayId, m.gh, m.ga, compId);
            recordMatchInCareer(userGoals, rivalGoals);
            processRoundProgression(wasUserHome);
            triggerPostMatchEvent();
            maybeGenerateIncomingOffer();
            grantManagerXp(won ? 240 : userGoals === rivalGoals ? 110 : 50, "Partido en vivo");
            evaluateObjectivesProgress({ wonMatch: won });
            syncCurrentManagerSnapshot();
            syncOnlineIfActive();
          } catch (err) {
            console.error("Error procesando post-partido:", err);
          }

          store.update(["liveMatch", "activeTab"], draft => {
            draft.liveMatch = null;
            draft.activeTab = "home";
          });

          const stateAfter = store.get();
          const league = stateAfter.competitions?.league_1;
          if (league && league.currentRound >= league.schedule.length) {
            setTimeout(() => handleSeasonEndHooks(stateAfter.season || 1), 300);
          }
        }
      }
    },
    true
  );

  document.addEventListener("input", e => {
    if (e.target.id === "input-join-room-code") uiState.joinRoomCodeInput = e.target.value;
    if (e.target.classList.contains("mp-slot-name")) {
      const idx = Number(e.target.dataset.idx);
      if (uiState.mpDraftSlots[idx]) uiState.mpDraftSlots[idx].name = e.target.value;
    }
    if (e.target.id === "neg-offer-slider") {
      const disp = document.getElementById("neg-offer-display");
      if (disp) disp.textContent = `${(Number(e.target.value) / 1e6).toFixed(2)} M€`;
    }
  });

  document.addEventListener("change", e => {
    if (e.target.classList.contains("mp-slot-club")) {
      const idx = Number(e.target.dataset.idx);
      if (uiState.mpDraftSlots[idx]) uiState.mpDraftSlots[idx].clubId = e.target.value;
    }
  });
}
