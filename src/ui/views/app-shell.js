/**
 * src/ui/views/app-shell.js - Estructura visual principal (Sidebar, Topbar y Workspace)
 */

import { getNextUserEvent, getClubLeagueObj } from "../../engine/competitions.js";
import { getClubStadium } from "../../engine/stadium.js";
import { renderClubBadge } from "../badges.js";
import { renderPlayerProfileModal } from "../player-modal.js";
import { renderMiniBar, renderTabBtn } from "../components/ui-helpers.js";
import { renderCompetitionsTab } from "./competitions-view.js";
import {
  renderHomeTab,
  renderSquadTab,
  renderStaffTab,
  renderTacticsTab,
  renderTransfersTab,
  renderInboxTab
} from "./manager-tabs.js";
import { escapeHtml } from "../utils/sanitize.js";

export function renderAppShell(state, { selectedStandingsView, inspectedPlayerId }) {
  const userClub = state.clubs[state.userClubId];
  const activeTab = state.activeTab || "home";
  const unreadCount = (state.inbox || []).filter(m => !m.resolved && m.choices?.length > 0).length;
  const userLeague = getClubLeagueObj(state.competitions, state.userClubId);
  const leagueRound = (userLeague?.currentRound || 0) + 1;
  const nextEvent = getNextUserEvent(state);
  const boardConf = state.boardConfidence || 85;
  const confColor = boardConf >= 75 ? "#10b981" : boardConf >= 50 ? "#f59e0b" : "#ef4444";
  const userStadium = getClubStadium(userClub, state.staff?.stadium || 1);
  const mp = state.managerProfile || { level: 1, xp: 0, nextLevelXp: 1000, skillPoints: 0 };

  const isMp = Boolean(state.isMultiplayer && state.mpManagers?.length > 1);
  const activeMgrIdx = state.activeManagerIndex || 0;
  const activeMgr = isMp ? state.mpManagers[activeMgrIdx] : null;
  const nextMgrIdx = isMp ? (activeMgrIdx + 1) % state.mpManagers.length : 0;
  const nextMgr = isMp ? state.mpManagers[nextMgrIdx] : null;
  const isOnline = Boolean(state.onlineRoomCode);
  const safeRoomCode = escapeHtml(state.onlineRoomCode || "");

  return `
    <div class="fm-app-shell">
      <aside class="fm-sidebar">
        <div>
          <div class="fm-sidebar-club" style="--club-accent: ${escapeHtml(userClub.colors[0])}; background: linear-gradient(165deg, ${escapeHtml(userClub.colors[0])}38, rgba(9,13,22,0.96) 65%);">
            ${
              isMp && activeMgr
                ? `
              <div style="background:rgba(59,130,246,0.22); border:1px solid rgba(59,130,246,0.45); color:#93c5fd; font-size:10.5px; font-weight:800; padding:3px 8px; border-radius:99px; margin-bottom:8px;">
                ${isOnline ? "🌐" : "🎮"} ${escapeHtml(activeMgr.name.toUpperCase())}
              </div>
            `
                : ""
            }
            <div style="margin: 0 auto 8px; display: flex; justify-content:center; filter: drop-shadow(0 6px 14px rgba(0,0,0,0.65));">
              ${renderClubBadge(userClub, 56)}
            </div>
            <h2 style="font-size: 16px; font-weight: 900; letter-spacing: -0.01em; margin-bottom: 2px;">${escapeHtml(userClub.name)}</h2>
            <div style="font-size: 11px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
              ${escapeHtml(userClub.flag || "")} ${escapeHtml(userClub.leagueName || "Primera División")} • T${state.season || 1} • J${Math.min(22, leagueRound)}/22
            </div>
            <div style="text-align:left; font-size:11px; color:var(--text-muted); margin-bottom:4px;">Confianza Directiva</div>
            ${renderMiniBar(boardConf, confColor)}
          </div>

          ${
            isMp
              ? `
            <div style="background:rgba(6,9,19,0.75); border:1px solid var(--panel-border); border-radius:12px; padding:8px; margin-bottom:10px;">
              ${
                isOnline
                  ? `
                <div style="background:rgba(16,185,129,0.16); border:1px solid rgba(16,185,129,0.4); border-radius:8px; padding:6px 8px; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-size:9.5px; color:#6ee7b7; font-weight:800; text-transform:uppercase;">Sala Online Activa</div>
                    <b style="font-size:13px; letter-spacing:0.08em; color:#fff;">${safeRoomCode}</b>
                  </div>
                  <div style="display:flex; gap:4px;">
                    <button id="btn-copy-room-code" class="fm-btn fm-btn-ghost" title="Copiar código" style="padding:4px 7px; font-size:11px;">📋</button>
                    <button id="btn-manual-sync-online" class="fm-btn fm-btn-ghost" title="Sincronizar ahora" style="padding:4px 7px; font-size:11px;">🔄</button>
                  </div>
                </div>
              `
                  : `
                <button id="btn-publish-online-room" class="fm-btn fm-btn-ghost" style="width:100%; padding:6px 8px; font-size:11px; margin-bottom:7px; border-color:rgba(16,185,129,0.5); color:#34d399; font-weight:800;">
                  🌐 Publicar Sala Online
                </button>
              `
              }

              <div style="font-size:10px; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:6px; padding:0 4px;">
                Mánagers (${state.mpManagers.length})
              </div>
              <div style="display:grid; gap:4px; margin-bottom:${isOnline ? "2px" : "7px"};">
                ${state.mpManagers
                  .map((m, i) => {
                    const mClub = state.clubs[m.clubId];
                    const mLg = getClubLeagueObj(state.competitions, m.clubId);
                    const doneRound = Boolean(mLg?.playedThisRound?.[m.clubId]);
                    const isCurrent = i === activeMgrIdx;
                    const shortClub = escapeHtml(mClub?.name?.split(" ")[0] || "");
                    return `
                    <button class="btn-switch-manager" data-midx="${i}" ${isOnline ? "disabled" : ""} style="display:flex; justify-content:space-between; align-items:center; background:${isCurrent ? "rgba(59,130,246,0.22)" : "rgba(15,23,42,0.85)"}; border:1px solid ${isCurrent ? "#3b82f6" : "rgba(255,255,255,0.07)"}; color:#fff; padding:5px 8px; border-radius:8px; font-size:11.5px; cursor:${isOnline ? "default" : "pointer"}; text-align:left;">
                      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <b>${escapeHtml(m.name)}</b> <small style="color:var(--text-muted);">(${shortClub})</small>
                      </span>
                      <span style="font-weight:800; color:${doneRound ? "#34d399" : "#fbbf24"};">${doneRound ? "✓" : "⏳"}</span>
                    </button>
                  `;
                  })
                  .join("")}
              </div>
              ${
                !isOnline
                  ? `
                <button id="btn-next-manager-turn" class="fm-btn fm-btn-primary" style="width:100%; padding:6px 8px; font-size:11px;">
                  🔄 Pasar Turno → ${escapeHtml(nextMgr?.name || "")}
                </button>
              `
                  : ""
              }
            </div>
          `
              : ""
          }

          <nav class="fm-sidebar-nav">
            ${renderTabBtn("home", "🏟️ Centro del Club", activeTab, userClub.colors[0], mp.skillPoints || 0)}
            ${renderTabBtn("squad", "👥 Plantilla", activeTab, userClub.colors[0])}
            ${renderTabBtn("tactics", "📋 Pizarra Táctica", activeTab, userClub.colors[0])}
            ${renderTabBtn("staff", "🏗️ Academia y Staff", activeTab, userClub.colors[0])}
            ${renderTabBtn("transfers", "💼 Mercado Global", activeTab, userClub.colors[0])}
            ${renderTabBtn("inbox", "📩 Despacho y Prensa", activeTab, userClub.colors[0], unreadCount)}
            ${renderTabBtn("table", "🏆 Competiciones", activeTab, userClub.colors[0])}
          </nav>
        </div>

        <div style="display: grid; gap: 7px; padding-top: 10px; border-top: 1px solid var(--panel-border);">
          ${
            nextEvent && !nextEvent.waitingForOthers
              ? `
            <button id="btn-sidebar-play" class="fm-btn fm-btn-play" style="padding: 10px 12px; font-size: 12.5px;">
              ⚽ Jugar en Vivo
            </button>
            <button id="btn-sidebar-quicksim" class="fm-btn fm-btn-ghost" style="padding: 8px 10px; font-size: 11.5px; border-color: rgba(56,189,248,0.4); color: #7dd3fc;">
              ⚡ Simular Partido
            </button>
          `
              : ""
          }
          <button id="btn-reset" class="fm-btn fm-btn-ghost" style="width: 100%; font-size: 11.5px; padding: 7px 10px;">
            Nueva Partida
          </button>
        </div>
      </aside>

      <main class="fm-workspace">
        <header class="fm-topbar">
          <div class="fm-kpi-group">
            ${
              isMp && activeMgr
                ? `
              <div class="fm-kpi-pill" style="border-color:rgba(59,130,246,0.45);">
                <span>${isOnline ? "🌐" : "🎮"}</span>
                <div>
                  <small>${isOnline ? `SALA ${safeRoomCode}` : "MÁNAGER ACTIVO"}</small><br>
                  <b style="color: #93c5fd;">${escapeHtml(activeMgr.name)}</b>
                </div>
              </div>
            `
                : ""
            }
            <div class="fm-kpi-pill">
              <span>💰</span>
              <div>
                <small>PRESUPUESTO</small><br>
                <b style="color: #34d399;">${((state.budget || 0) / 1e6).toFixed(2)} M€</b>
              </div>
            </div>
            <div class="fm-kpi-pill">
              <span>⭐</span>
              <div>
                <small>MEDIA CLUB</small><br>
                <b>OVR ${userClub.ovr}</b>
              </div>
            </div>
            <div class="fm-kpi-pill">
              <span>🎖️</span>
              <div>
                <small>NIVEL ${mp.level}</small><br>
                <b style="color: #60a5fa;">${mp.xp}/${mp.nextLevelXp} XP</b>
              </div>
            </div>
            <div class="fm-kpi-pill">
              <span>🏟️</span>
              <div>
                <small>${escapeHtml(userStadium.name.toUpperCase())}</small><br>
                <b>${userStadium.capacity.toLocaleString()} esp.</b>
              </div>
            </div>
          </div>
          <div style="font-size: 12px; color: var(--text-muted); font-weight: 700;">
            WORLD SOCCER WEB MANAGER <span style="color: #3b82f6;">26</span>
          </div>
        </header>

        <div id="tab-content">
          ${activeTab === "home" ? renderHomeTab(state) : ""}
          ${activeTab === "squad" ? renderSquadTab(state) : ""}
          ${activeTab === "tactics" ? renderTacticsTab(state) : ""}
          ${activeTab === "staff" ? renderStaffTab(state) : ""}
          ${activeTab === "transfers" ? renderTransfersTab(state) : ""}
          ${activeTab === "inbox" ? renderInboxTab(state) : ""}
          ${activeTab === "table" ? renderCompetitionsTab(state, selectedStandingsView) : ""}
        </div>
      </main>
    </div>
    ${inspectedPlayerId ? renderPlayerProfileModal(state, inspectedPlayerId) : ""}
  `;
}
