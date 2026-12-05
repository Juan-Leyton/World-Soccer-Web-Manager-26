/**
 * src/ui/views/tabs/squad-tactics-tabs.js - Pestañas de Plantilla y Pizarra Táctica
 */

import { FORMATIONS, assignPlayersToSlots } from "../../../engine/match-live.js";
import { getPlayerAttributes } from "../../../engine/academy.js";
import { isPlayerUnavailable, getPlayerStatusBadge } from "../../../engine/medical.js";
import { calculateMarketValue } from "../../../engine/transfers.js";
import { renderOvrBadge, renderJerseySvg, renderMiniBar } from "../../components/ui-helpers.js";
import { escapeHtml } from "../../utils/sanitize.js";

export function renderSquadTab(state) {
  const squad = Object.values(state.players || {})
    .filter(p => p.clubId === state.userClubId)
    .sort((a, b) => (b.starter === a.starter ? b.ovr - a.ovr : b.starter ? 1 : -1));
  const startersCount = squad.filter(p => p.starter && !isPlayerUnavailable(p)).length;

  return `
    <div class="fm-card">
      <div style="display: flex; flex-wrap:wrap; justify-content: space-between; align-items: center; gap:10px; margin-bottom: 14px;">
        <div>
          <h3 style="margin: 0;">Plantilla y Contratos (${squad.length} jugadores)</h3>
          <small style="color:var(--text-muted);">Haz clic en un jugador para entrenarlo, cambiar su posición o renovar</small>
        </div>
        <div style="display: flex; align-items:center; gap:8px;">
          <button class="btn-auto-best-xi fm-btn fm-btn-primary" style="padding: 6px 12px; font-size: 12px;">
            ⚡ Mejor XI Disponible
          </button>
          <span style="padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 800; background: ${startersCount === 11 ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)"}; border: 1px solid ${startersCount === 11 ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)"}; color: ${startersCount === 11 ? "var(--success)" : "var(--danger)"};">
            Titulares: ${startersCount} / 11 ${startersCount === 11 ? "" : "⚠️"}
          </span>
        </div>
      </div>

      <div style="overflow-x:auto;">
        <table class="fm-table">
          <thead>
            <tr>
              <th>Rol / Estado</th>
              <th>Jugador y Atributos</th>
              <th>Pos</th>
              <th>OVR</th>
              <th>Moral</th>
              <th>Físico</th>
              <th>Contrato</th>
              <th>Gestión</th>
            </tr>
          </thead>
          <tbody>
            ${squad
              .map(p => {
                const baseAttrs = getPlayerAttributes(p);
                const boosts = p.customBoosts || {};
                const attrs = {
                  RIT: Math.min(99, baseAttrs.RIT + (boosts.RIT || 0)),
                  TIR: Math.min(99, baseAttrs.TIR + (boosts.TIR || 0)),
                  PAS: Math.min(99, baseAttrs.PAS + (boosts.PAS || 0)),
                  DEF: Math.min(99, baseAttrs.DEF + (boosts.DEF || 0))
                };
                const unavail = isPlayerUnavailable(p);
                const statusBadge = getPlayerStatusBadge(p);
                const stamColor = p.stamina > 70 ? "#10b981" : p.stamina > 45 ? "#f59e0b" : "#ef4444";
                const morale = p.morale ?? 85;
                const moraleColor = morale >= 80 ? "#10b981" : morale < 55 ? "#ef4444" : "#38bdf8";
                const years = p.contractYears ?? 2;
                const contractColor = years <= 1 ? "var(--danger)" : "var(--text-muted)";
                const sellVal = Math.round(calculateMarketValue(p, 1) * 0.85);

                return `
                <tr class="${p.starter && !unavail ? "highlight-row" : ""}" style="${unavail ? "opacity:0.78;" : ""}">
                  <td>
                    ${
                      unavail
                        ? statusBadge
                        : `
                      <button class="btn-toggle-starter fm-btn" data-pid="${escapeHtml(p.id)}" style="padding: 5px 10px; font-size: 11px; background: ${p.starter ? "linear-gradient(135deg, #10b981, #059669)" : "rgba(51,65,85,0.85)"};">
                        ${p.starter ? "★ Titular" : "Suplente"}
                      </button>
                    `
                    }
                  </td>
                  <td>
                    <span class="btn-inspect-player" data-pid="${escapeHtml(p.id)}" style="cursor: pointer; font-weight: 800; text-decoration: underline; text-decoration-color: rgba(96,165,250,0.5);">${escapeHtml(p.name)}</span>
                    ${p.isCustomLegend ? `<span style="background:rgba(250,204,21,0.22); color:#fde047; font-size: 10px; padding:1px 6px; border-radius:4px; font-weight:800;">★ LEYENDA</span>` : p.isRegen ? `<span style="background:rgba(16,185,129,0.22); color:#34d399; font-size: 10px; padding:1px 6px; border-radius:4px; font-weight:800;">REGEN</span>` : p.isYouth ? `<span style="background:rgba(59,130,246,0.25); color:#60a5fa; font-size:10px; padding:1px 6px; border-radius:4px; font-weight:800;">CANTERA</span>` : ""}
                    ${p.isLoaned ? `<span style="background:rgba(168,85,247,0.25); color:#d8b4fe; font-size: 10px; padding:1px 6px; border-radius:4px; font-weight:800;">CEDIDO</span>` : ""}
                    <small style="color: var(--text-muted);">(${p.age}a)</small>
                    ${(p.yellowCardsSeason || 0) > 0 ? `<span style="margin-left:4px; font-size:10px; color:#facc15; font-weight:700;">🟨 ${p.yellowCardsSeason}/5</span>` : ""}
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 3px; display:flex; gap:8px;">
                      <span>RIT <b style="color:#e2e8f0;">${attrs.RIT}</b></span>
                      <span>TIR <b style="color:#e2e8f0;">${attrs.TIR}</b></span>
                      <span>PAS <b style="color:#e2e8f0;">${attrs.PAS}</b></span>
                      <span>DEF <b style="color:#e2e8f0;">${attrs.DEF}</b></span>
                    </div>
                  </td>
                  <td><span class="fm-badge-pos">${escapeHtml(p.pos)}</span></td>
                  <td>${renderOvrBadge(p.ovr)}</td>
                  <td style="min-width:95px;">${renderMiniBar(morale, moraleColor)}</td>
                  <td style="min-width:95px;">${renderMiniBar(p.stamina, stamColor)}</td>
                  <td style="color: ${contractColor}; font-weight: 700; white-space: nowrap;">
                    ${p.isLoaned ? "Cesión 1a" : `${years} ${years === 1 ? "año ⚠️" : "años"}`}
                  </td>
                  <td style="display: flex; gap: 6px; white-space:nowrap;">
                    ${
                      !p.isLoaned && years < 4
                        ? `
                      <button class="btn-renew-contract fm-btn fm-btn-primary" data-pid="${escapeHtml(p.id)}" style="padding: 5px 9px; font-size: 11px;">
                        ✓ Renovar
                      </button>
                    `
                        : ""
                    }
                    ${
                      !p.isLoaned
                        ? `
                      <button class="btn-sell-player fm-btn fm-btn-ghost" data-pid="${escapeHtml(p.id)}" style="padding: 5px 9px; font-size: 11px;">
                        Vender (${(sellVal / 1e6).toFixed(1)}M)
                      </button>
                    `
                        : `<span style="font-size:11px; color:var(--text-muted);">En préstamo</span>`
                    }
                  </td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export function renderTacticsTab(state) {
  const club = state.clubs[state.userClubId];
  const t = club.tactics || { mentality: 55, tempo: 55, press: 55 };
  const formation = club.formation || "4-3-3";
  const kitMode = club.kitMode || "home";
  const starters = Object.values(state.players || {})
    .filter(p => p.clubId === state.userClubId && p.starter && !isPlayerUnavailable(p))
    .slice(0, 11);
  const assigned = assignPlayersToSlots(starters, formation);
  const outOfPosCount = assigned.filter(a => a.outOfPosition).length;
  const shiftPreview = ((t.mentality - 50) / 50) * 16;

  const primaryKit = kitMode === "away" ? club.colors[1] || "#f8fafc" : club.colors[0] || "#2563eb";
  const secondaryKit = kitMode === "away" ? club.colors[0] || "#1e293b" : club.colors[1] || "#ffffff";
  const gkPrimary = kitMode === "away" ? "#10b981" : "#facc15";
  const gkSecondary = "#0f172a";

  return `
    <div class="fm-grid-2">
      <div class="fm-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;">
          <h3 style="margin: 0;">Pizarra Táctica (${escapeHtml(formation)})</h3>
          <div style="display: flex; align-items:center; gap:8px;">
            <button class="btn-auto-best-xi fm-btn fm-btn-primary" style="padding:4px 10px; font-size:11px;">⚡ Mejor XI</button>
            ${
              outOfPosCount > 0
                ? `<span style="color: #fbbf24; font-size: 12px; font-weight: 700;">⚠️ ${outOfPosCount} fuera de puesto</span>`
                : `<span style="color: var(--success); font-size: 12px; font-weight: 700;">✓ Roles cubiertos</span>`
            }
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 16px;">
          <div style="display: flex; gap: 6px;">
            ${Object.keys(FORMATIONS)
              .map(
                f => `
              <button class="btn-formation fm-btn ${f === formation ? "fm-btn-primary" : "fm-btn-ghost"}" data-form="${escapeHtml(f)}" style="padding: 6px 12px; font-size: 12px;">
                ${escapeHtml(f)}
              </button>
            `
              )
              .join("")}
          </div>
          <div style="display: flex; gap: 6px; background: rgba(6,9,19,0.75); padding: 4px; border-radius: 10px; border: 1px solid var(--panel-border);">
            <button class="btn-kit-mode fm-btn ${kitMode === "home" ? "fm-btn-primary" : "fm-btn-ghost"}" data-kit="home" style="padding: 4px 10px; font-size: 11px;">
              1ª Equipación
            </button>
            <button class="btn-kit-mode fm-btn ${kitMode === "away" ? "fm-btn-primary" : "fm-btn-ghost"}" data-kit="away" style="padding: 4px 10px; font-size: 11px;">
              2ª Equipación
            </button>
          </div>
        </div>

        <div style="position: relative; width: 100%; height: 365px; background: repeating-linear-gradient(90deg, #134e2a 0px, #134e2a 38px, #165b31 38px, #165b31 76px); border: 2px solid rgba(255,255,255,0.55); border-radius: 14px; overflow: hidden; box-shadow: inset 0 0 42px rgba(0,0,0,0.55);">
          <div style="position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,0.45);"></div>
          <div style="position: absolute; left: 50%; top: 50%; width: 78px; height: 78px; transform: translate(-50%, -50%); border: 2px solid rgba(255,255,255,0.45); border-radius: 50%;"></div>
          <div style="position: absolute; left: 0; top: 24%; width: 13%; height: 52%; border: 2px solid rgba(255,255,255,0.4); border-left: none;"></div>
          <div style="position: absolute; right: 0; top: 24%; width: 13%; height: 52%; border: 2px solid rgba(255,255,255,0.4); border-right: none;"></div>

          ${assigned
            .map(({ slot, player, outOfPosition }, idx) => {
              const isGK = idx === 0;
              const px = isGK ? slot.x * 140 : Math.max(13, Math.min(91, slot.x * 140 + shiftPreview));
              const label = escapeHtml(player ? player.name.split(" ").pop() : slot.pos);
              const ovr = player ? (outOfPosition ? Math.max(55, player.ovr - 12) : player.ovr) : "--";
              const jerseyNum = isGK ? 1 : idx + 1;
              const c1 = isGK ? gkPrimary : primaryKit;
              const c2 = isGK ? gkSecondary : secondaryKit;

              return `
              <div class="tactic-node" data-base-x="${slot.x * 140}" data-is-gk="${isGK ? "1" : "0"}" style="position: absolute; left: ${px}%; top: ${slot.y * 100}%; transform: translate(-50%, -50%); text-align: center; transition: left 0.12s ease; z-index: ${isGK ? 2 : 3};">
                ${renderJerseySvg(c1, c2, jerseyNum, outOfPosition, 42)}
                <div style="display:inline-flex; align-items:center; gap:4px; background: rgba(6,9,19,0.92); border: 1px solid ${outOfPosition ? "#facc15" : "rgba(255,255,255,0.16)"}; color: ${outOfPosition ? "#fde047" : "#fff"}; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 5px; margin-top: 2px; white-space: nowrap; box-shadow: 0 3px 8px rgba(0,0,0,0.6);">
                  <span style="color:#38bdf8;">${ovr}</span>
                  <span>${label}</span>
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      </div>

      <div class="fm-card">
        <h3>Instrucciones del Equipo</h3>
        <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 18px;">
          Define la altura del bloque, el ritmo de pase y la presión en campo rival.
        </p>
        <div style="display: grid; gap: 22px;">
          <div>
            <label style="display: flex; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
              <span>Mentalidad (Defensiva ↔ Ofensiva)</span>
              <span id="val-mentality" style="color: var(--primary); font-weight: 800;">${t.mentality}%</span>
            </label>
            <input type="range" class="tactic-slider" data-key="mentality" min="10" max="95" value="${t.mentality}" style="width: 100%;">
          </div>
          <div>
            <label style="display: flex; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
              <span>Ritmo de Circulación (Lento ↔ Vertiginoso)</span>
              <span id="val-tempo" style="color: var(--primary); font-weight: 800;">${t.tempo}%</span>
            </label>
            <input type="range" class="tactic-slider" data-key="tempo" min="10" max="95" value="${t.tempo}" style="width: 100%;">
          </div>
          <div>
            <label style="display: flex; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
              <span>Intensidad de Presión (Bloque Bajo ↔ Presión Alta)</span>
              <span id="val-press" style="color: var(--primary); font-weight: 800;">${t.press}%</span>
            </label>
            <input type="range" class="tactic-slider" data-key="press" min="10" max="95" value="${t.press}" style="width: 100%;">
          </div>
        </div>
      </div>
    </div>
  `;
}
