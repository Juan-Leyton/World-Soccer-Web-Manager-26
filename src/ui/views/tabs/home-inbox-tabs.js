/**
 * src/ui/views/tabs/home-inbox-tabs.js - Pestañas de Inicio e Inbox del mánager
 */

import { getNextUserEvent, getClubLeagueObj } from "../../../engine/competitions.js";
import { MANAGER_PERKS } from "../../../engine/career-hooks.js";
import { calculateMatchAttendance } from "../../../engine/stadium.js";
import { isPlayerUnavailable } from "../../../engine/medical.js";
import { renderClubBadge } from "../../badges.js";
import { renderLeagueTableCard } from "../competitions-view.js";
import { escapeHtml } from "../../utils/sanitize.js";

export function renderHomeTab(state) {
  const nextEvent = getNextUserEvent(state);
  const userPlayers = Object.values(state.players || {}).filter(p => p.clubId === state.userClubId);
  const startersCount = userPlayers.filter(p => p.starter && !isPlayerUnavailable(p)).length;
  const unavailableCount = userPlayers.filter(p => isPlayerUnavailable(p)).length;
  const fin = state.lastFinanceReport;
  const trophies = state.trophies || [];
  const cs = state.careerStats || { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
  const season = state.season || 1;
  const objectives = (state.seasonObjectives || []).filter(o => o.season === season);
  const mp = state.managerProfile || { level: 1, xp: 0, nextLevelXp: 1000, skillPoints: 0, perks: {} };
  const userLeague = getClubLeagueObj(state.competitions, state.userClubId);
  const isOnline = Boolean(state.onlineRoomCode);

  let matchTitle = "Fin de Temporada";
  let matchCard = `<p><b>¡Temporada Finalizada!</b> Has completado los 22 partidos de Liga.</p>`;

  if (nextEvent?.waitingForOthers) {
    const pendingMgrs = (state.mpManagers || []).filter(m => {
      const mLg = getClubLeagueObj(state.competitions, m.clubId);
      return !mLg?.playedThisRound?.[m.clubId];
    });
    matchTitle = escapeHtml(nextEvent.compName);
    matchCard = `
      <div style="background:rgba(59,130,246,0.14); border:1px solid rgba(59,130,246,0.4); border-radius:12px; padding: 16px; text-align:center;">
        <div style="font-size:22px; margin-bottom:6px;">⏳</div>
        <b style="display:block; font-size:15px; margin-bottom: 6px;">Ya disputaste tu partido de esta jornada</b>
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
          Esperando a que jueguen su turno: <b style="color:#fff;">${pendingMgrs.map(m => `${escapeHtml(m.name)} (${escapeHtml(state.clubs[m.clubId]?.name)})`).join(", ")}</b>
        </p>
        ${
          isOnline
            ? `
          <button id="btn-home-check-sync" class="fm-btn fm-btn-primary">
            🔄 Comprobar si ya jugaron
          </button>
        `
            : pendingMgrs[0]
              ? `
          <button class="btn-switch-manager fm-btn fm-btn-primary" data-midx="${state.mpManagers.findIndex(x => x.id === pendingMgrs[0].id)}">
            Pasar Turno a ${escapeHtml(pendingMgrs[0].name)}
          </button>
        `
              : ""
        }
      </div>
    `;
  } else if (nextEvent && nextEvent.match) {
    const [hId, aId] = nextEvent.match;
    const home = state.clubs[hId];
    const away = state.clubs[aId];
    const isCup = nextEvent.compId === "cup_1";
    const isCont = nextEvent.compId === "cont_1";
    const isUserHome = hId === state.userClubId;
    const humanManagers = state.mpManagers || [];
    const homeMgr = humanManagers.find(m => m.clubId === hId);
    const awayMgr = humanManagers.find(m => m.clubId === aId);
    const isPvpDuel = Boolean(homeMgr && awayMgr);
    const attInfo = calculateMatchAttendance(
      home,
      isUserHome ? state.boardConfidence || 80 : 82,
      nextEvent.compId,
      isUserHome ? state.staff?.stadium || 1 : 1
    );

    matchTitle = escapeHtml(nextEvent.compName);
    matchCard = `
      <div style="display: flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom: 10px;">
        <div style="display: flex; flex-wrap:wrap; gap:6px;">
          ${isPvpDuel ? `<span style="display:inline-block; background: linear-gradient(90deg, #ef4444, #f97316); color:#fff; font-weight:900; font-size:11px; padding:3px 10px; border-radius:6px; letter-spacing:0.04em;">🔥 DUELO PvP: ${escapeHtml(homeMgr.name)} vs ${escapeHtml(awayMgr.name)}</span>` : ""}
          ${isCont ? `<span style="display:inline-block; background: linear-gradient(90deg, #2563eb, #3b82f6); color:#fff; font-weight:800; font-size:11px; padding:3px 10px; border-radius:6px; letter-spacing:0.04em;">🌍 COPA CONTINENTAL ÉLITE</span>` : ""}
          ${isCup ? `<span style="display:inline-block; background: linear-gradient(90deg, #d97706, #f59e0b); color:#000; font-weight:800; font-size:11px; padding:3px 10px; border-radius:6px; letter-spacing:0.04em;">🏆 ELIMINATORIA DE COPA</span>` : ""}
        </div>
        <span style="font-size: 11.5px; color:var(--text-muted); font-weight:700;">
          🏟️ ${escapeHtml(attInfo.stadiumName)} · <b style="color:#e2e8f0;">${attInfo.attendance.toLocaleString()}</b> esp. (${attInfo.fillPct}%)
        </span>
      </div>
      <div class="fm-match-box" style="display: flex; align-items: center; justify-content: space-around; gap: 12px;">
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center;">
          ${renderClubBadge(home, 44)}
          <b style="font-size: 14px;">${escapeHtml(home.name)}</b>
          <span style="font-size: 11px; color: var(--text-muted);">${homeMgr ? `👤 ${escapeHtml(homeMgr.name)}` : `${escapeHtml(home.flag || "")} OVR ${home.ovr}`}</span>
        </div>
        <div style="text-align: center;">
          <div style="font-size: 13px; font-weight: 900; color: var(--text-muted); letter-spacing: 0.14em;">VS</div>
        </div>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center;">
          ${renderClubBadge(away, 44)}
          <b style="font-size: 14px;">${escapeHtml(away.name)}</b>
          <span style="font-size: 11px; color: var(--text-muted);">${awayMgr ? `👤 ${escapeHtml(awayMgr.name)}` : `${escapeHtml(away.flag || "")} OVR ${away.ovr}`}</span>
        </div>
      </div>
      <div style="display:grid; grid-template-columns: 1.4fr 1fr; gap:8px; margin-top:10px;">
        <button id="btn-play-match" data-comp="${escapeHtml(nextEvent.compId)}" class="fm-btn fm-btn-play" style="margin-top:0;">
          ⚽ Jugar en Vivo
        </button>
        <button id="btn-quick-sim" class="fm-btn fm-btn-ghost" style="border-color:rgba(56,189,248,0.45); color:#7dd3fc; font-weight:800;">
          ⚡ Simulación Rápida
        </button>
      </div>
    `;
  }

  return `
    <div class="fm-grid-2">
      <div class="fm-card">
        <h3>${matchTitle}</h3>
        ${matchCard}
        ${
          fin
            ? `
          <div style="margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--panel-border); font-size: 12px;">
            <div style="color: var(--text-muted); margin-bottom: 6px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;">Balance Última Jornada</div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; background: rgba(6,9,19,0.65); padding: 9px 11px; border-radius: 10px;">
              <div>Taquilla<br><b style="color: var(--success); font-size: 13px;">+${(fin.ticketRevenue / 1e6).toFixed(2)}M</b></div>
              <div>Salarios<br><b style="color: var(--danger); font-size: 13px;">-${(fin.weeklyWages / 1e6).toFixed(2)}M</b></div>
              <div>Neto<br><b style="color: ${fin.netBalance >= 0 ? "var(--success)" : "var(--danger)"}; font-size: 13px;">${fin.netBalance >= 0 ? "+" : ""}${(fin.netBalance / 1e6).toFixed(2)}M</b></div>
            </div>
          </div>
        `
            : ""
        }
      </div>

      <div class="fm-card">
        <h3>Historial de Mánager y Enfermería</h3>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: rgba(6, 9, 19, 0.78); padding: 12px; border-radius: 12px; border: 1px solid var(--panel-border); text-align: center; margin-bottom: 14px;">
          <div><small style="color: var(--text-muted); display:block; font-size:10.5px;">PJ</small><b style="font-size:19px;">${cs.played}</b></div>
          <div><small style="color: var(--text-muted); display:block; font-size:10.5px;">GANADOS</small><b style="color: var(--success); font-size:19px;">${cs.wins}</b></div>
          <div><small style="color: var(--text-muted); display:block; font-size:10.5px;">EMPATADOS</small><b style="font-size:19px;">${cs.draws}</b></div>
          <div><small style="color: var(--text-muted); display:block; font-size:10.5px;">PERDIDOS</small><b style="color: var(--danger); font-size:19px;">${cs.losses}</b></div>
        </div>
        <div style="display: flex; justify-content:space-between; align-items:center; font-size:13px; margin-bottom:6px;">
          <span>Titulares Disponibles:</span>
          <div style="display: flex; align-items:center; gap:8px;">
            <b style="color: ${startersCount === 11 ? "var(--success)" : "var(--danger)"};">${startersCount} / 11 ${startersCount === 11 ? "" : "⚠️"}</b>
            ${startersCount !== 11 ? `<button class="btn-auto-best-xi fm-btn fm-btn-primary" style="padding:3px 8px; font-size: 11px;">⚡ Mejor XI</button>` : ""}
          </div>
        </div>
        <div style="display: flex; justify-content:space-between; align-items:center; font-size:13px; margin-bottom:8px;">
          <span>Enfermería / Sancionados:</span>
          <b style="color: ${unavailableCount > 0 ? "#f59e0b" : "var(--text-muted)"};">${unavailableCount} ${unavailableCount === 1 ? "baja" : "bajas"}</b>
        </div>
        <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--panel-border);">
          <small style="color: var(--text-muted); display: block; margin-bottom: 8px; font-weight: 700; text-transform: uppercase;">Vitrina de Trofeos (${trophies.length})</small>
          ${
            trophies.length === 0
              ? `<small style="color: #64748b;">Aún no has conquistado títulos oficiales.</small>`
              : `
            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
              ${trophies.map(t => `<span style="background: linear-gradient(135deg, rgba(245,158,11,0.24), rgba(217,119,6,0.12)); border: 1px solid rgba(251,191,36,0.35); color: #fde047; padding: 4px 10px; border-radius: 8px; font-size: 12px; font-weight: 800;">🏆 ${escapeHtml(t.title)} (T${t.season})</span>`).join("")}
            </div>
          `
          }
        </div>
      </div>
    </div>

    <div class="fm-grid-2">
      <div class="fm-card">
        <h3>🎯 Objetivos de Directiva (Temporada ${season})</h3>
        <div style="display:grid; gap:10px;">
          ${objectives
            .map(obj => {
              const progText =
                obj.type === "league_rank"
                  ? `Meta: Top ${obj.target}`
                  : `${Math.min(obj.target, obj.current || 0)} / ${obj.target}`;
              return `
              <div style="background:rgba(6,9,19,0.75); border:1px solid ${obj.completed ? "rgba(16,185,129,0.45)" : "var(--panel-border)"}; border-radius: 11px; padding:11px 13px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                <div>
                  <div style="font-size: 13px; font-weight:800; color:${obj.completed ? "#34d399" : "#f8fafc"};">
                    ${obj.completed ? "✅ " : ""}${escapeHtml(obj.title)}
                  </div>
                  <small style="color:var(--text-muted);">Recompensa: <b style="color:#34d399;">+${(obj.rewardCash / 1e6).toFixed(1)}M€</b> • <b style="color:#60a5fa;">+${obj.rewardXp} XP</b></small>
                </div>
                <span style="font-size: 11.5px; font-weight:800; padding:4px 9px; border-radius:7px; background:${obj.completed ? "rgba(16, 185, 129, 0.2)" : "rgba(30, 41, 59, 0.9)"}; color:${obj.completed ? "#34d399" : "#cbd5e1"}; white-space:nowrap;">
                  ${obj.completed ? "Cumplido" : escapeHtml(progText)}
                </span>
              </div>
            `;
            })
            .join("")}
        </div>
      </div>

      <div class="fm-card">
        <div style="display: flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0;">🎖️ Perks de Mánager (Nivel ${mp.level})</h3>
          <span style="background:${(mp.skillPoints || 0) > 0 ? "rgba(250, 204, 21, 0.22)" : "rgba(30, 41, 59, 0.85)"}; color:${(mp.skillPoints || 0) > 0 ? "#fde047" : "var(--text-muted)"}; border:1px solid ${(mp.skillPoints || 0) > 0 ? "rgba(250,204,21,0.5)" : "var(--panel-border)"}; padding:3px 10px; border-radius:99px; font-size:11.5px; font-weight:800;">
            ${mp.skillPoints || 0} Puntos disp.
          </span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:9px;">
          ${Object.values(MANAGER_PERKS)
            .map(pk => {
              const cur = mp.perks?.[pk.key] || 0;
              const canUnlock = (mp.skillPoints || 0) > 0 && cur < pk.maxLevel;
              return `
              <div style="background:rgba(6,9,19,0.75); border:1px solid var(--panel-border); border-radius:10px; padding: 10px; display: flex; flex-direction:column; justify-content:space-between; gap:7px;">
                <div>
                  <div style="display: flex; justify-content:space-between; font-size:12.5px; font-weight:800;">
                    <span>${escapeHtml(pk.name)}</span>
                    <span style="color:#60a5fa;">${cur}/${pk.maxLevel}</span>
                  </div>
                  <small style="color:var(--text-muted); font-size: 11px; line-height:1.35; display:block; margin-top:3px;">${escapeHtml(pk.desc)}</small>
                </div>
                <button class="btn-unlock-perk fm-btn ${canUnlock ? "fm-btn-primary" : "fm-btn-ghost"}" data-perk="${escapeHtml(pk.key)}" ${!canUnlock ? "disabled" : ""} style="padding:5px 8px; font-size:11px; ${!canUnlock ? "opacity:0.48; cursor:not-allowed;" : ""}">
                  ${cur >= pk.maxLevel ? "✓ Al Máximo" : "+ Mejorar (1 pt)"}
                </button>
              </div>
            `;
            })
            .join("")}
        </div>
      </div>
    </div>

    ${renderLeagueTableCard(state, userLeague?.id || "league_1")}
  `;
}

export function renderInboxTab(state) {
  const messages = state.inbox || [];
  return `
    <div class="fm-card">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0;">Despacho del Mánager y Sala de Prensa</h3>
        <button id="btn-gen-event" class="fm-btn fm-btn-ai">📰 Nuevo Comunicado / Evento</button>
      </div>
      ${messages.length === 0 ? `<p style="color: var(--text-muted);">No hay mensajes nuevos. Juega un partido o genera un evento.</p>` : ""}
      <div style="display: grid; gap: 14px;">
        ${messages
          .map(
            m => `
          <div class="fm-event-item">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
              <b>${escapeHtml(m.title)}</b>
              <small style="color: var(--text-muted);">${escapeHtml(m.date)}</small>
            </div>
            <p style="margin-bottom: 12px; color: #cbd5e1; line-height: 1.55;">${escapeHtml(m.body)}</p>
            ${
              m.choices && m.choices.length > 0 && !m.resolved
                ? `
              <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                ${m.choices
                  .map(
                    (c, idx) => `
                  <button class="btn-event-choice fm-btn fm-btn-primary" data-evid="${escapeHtml(m.id)}" data-type="${escapeHtml(m.type || "narrative")}" data-idx="${idx}" style="font-size: 13px;">
                    ${escapeHtml(c.label)}
                  </button>
                `
                  )
                  .join("")}
              </div>
            `
                : m.chosenLabel
                  ? `<small style="color: var(--success); font-weight: 600;">✓ Decisión tomada: ${escapeHtml(m.chosenLabel)}</small>`
                  : ""
            }
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `;
}
