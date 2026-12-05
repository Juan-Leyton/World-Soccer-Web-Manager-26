/**
 * src/ui/views/tabs/staff-transfers-tabs.js - Pestañas de Cuerpo Técnico/Academia y Mercado
 */

import { SCOUTING_REGIONS } from "../../../engine/youth-scouting.js";
import { getFreeAgentSignBonus } from "../../../engine/player-development.js";
import { STAFF_CATALOG, getStaffUpgradeCost } from "../../../engine/staff.js";
import { TRAINING_PLANS } from "../../../engine/training.js";
import { getPlayerAttributes } from "../../../engine/academy.js";
import { getClubStadium } from "../../../engine/stadium.js";
import { LEAGUES_CATALOG } from "../../../data/world-database.js";
import { renderClubBadge } from "../../badges.js";
import { renderOvrBadge } from "../../components/ui-helpers.js";
import { calculateMarketValue, getDynamicValuationBreakdown } from "../../../engine/transfers.js";
import { escapeHtml } from "../../utils/sanitize.js";

export function renderStaffTab(state) {
  const staff = state.staff || { fitness: 1, scout: 1, youth: 1, stadium: 1 };
  const activePlan = state.trainingPlan || "balanced";
  const youthPromotedThisSeason = (state.lastYouthSeason || 0) >= (state.season || 1);
  const userClub = state.clubs[state.userClubId];
  const stadium = getClubStadium(userClub, staff.stadium || 1);
  const youthReports = state.youthReports || [];
  const youthAcademy = state.youthAcademy || [];

  return `
    <div class="fm-card">
      <div style="display: flex; flex-wrap:wrap; justify-content: space-between; align-items: center; gap:8px; margin-bottom: 12px;">
        <div>
          <h3 style="margin: 0;">🔭 Red de Ojeadores Juveniles y Academia Sub-18 (${youthAcademy.length}/8)</h3>
          <small style="color:var(--text-muted);">Envía ojeadores a países clave, ficha promesas con alto Potencial (POT) y súbelas al primer equipo</small>
        </div>
        <span style="background:rgba(59,130,246,0.2); border: 1px solid rgba(59,130,246,0.4); padding:4px 10px; border-radius:8px; font-size:12px; color:#60a5fa; font-weight:800;">
          Academia Nvl ${staff.youth || 1}
        </span>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:8px; margin-bottom:16px;">
        ${SCOUTING_REGIONS.map(
          reg => `
          <button class="btn-scout-region fm-btn fm-btn-ghost" data-region="${escapeHtml(reg.id)}" style="text-align: left; padding: 10px 12px; display: flex; flex-direction: column; gap: 3px; border-color:${state.lastScoutRegion === reg.id ? "#3b82f6" : "var(--panel-border)"};">
            <div style="display: flex; justify-content:space-between; width: 100%; font-weight:800; font-size:13px;">
              <span>${escapeHtml(reg.flag)} ${escapeHtml(reg.name)}</span>
              <span style="color:#34d399;">${(reg.cost / 1e6).toFixed(2)}M</span>
            </div>
            <small style="color:var(--text-muted); font-size:11px;">${escapeHtml(reg.specialty)}</small>
          </button>
        `
        ).join("")}
      </div>

      ${
        youthReports.length > 0
          ? `
        <div style="background:rgba(6,9,19,0.72); border:1px solid rgba(59,130,246,0.35); border-radius:12px; padding: 12px; margin-bottom:14px;">
          <div style="font-size: 11.5px; font-weight:800; color:#60a5fa; text-transform:uppercase; margin-bottom:10px;">📋 Informe Actual de Ojeadores (Fichar para Academia)</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px;">
            ${youthReports
              .map(
                rep => `
              <div style="background:rgba(15,23,42,0.9); border:1px solid var(--panel-border); border-radius:10px; padding:10px; display: flex; flex-direction:column; justify-content:space-between; gap:8px;">
                <div>
                  <div style="display: flex; justify-content:space-between; align-items:center;">
                    <b>${escapeHtml(rep.countryFlag)} ${escapeHtml(rep.name)}</b>
                    <span class="fm-badge-pos">${escapeHtml(rep.pos)}</span>
                  </div>
                  <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">
                    ${rep.age} años · OVR <b style="color:#fff;">${rep.ovr}</b> • POT <b style="color:#fde047;">${rep.potMin}-${rep.potMax}</b>
                  </div>
                </div>
                <button class="btn-sign-academy fm-btn fm-btn-primary" data-repid="${escapeHtml(rep.id)}" style="width:100%; padding:6px 10px; font-size:11.5px;">
                  Fichar Beca (${(rep.signFee / 1e6).toFixed(2)} M€)
                </button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }

      ${
        youthAcademy.length > 0
          ? `
        <div style="background:rgba(6,9,19,0.72); border:1px solid rgba(16,185,129,0.35); border-radius:12px; padding: 12px; margin-bottom:12px;">
          <div style="font-size: 11.5px; font-weight:800; color:#34d399; text-transform:uppercase; margin-bottom: 10px;">🎓 Plantilla Juvenil Sub-18 en Formación</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:10px;">
            ${youthAcademy
              .map(
                ac => `
              <div style="background:rgba(15,23,42,0.9); border:1px solid var(--panel-border); border-radius: 10px; padding:10px;">
                <div style="display: flex; justify-content:space-between; align-items:center;">
                  <b>${escapeHtml(ac.countryFlag)} ${escapeHtml(ac.name)}</b>
                  <span class="fm-badge-pos">${escapeHtml(ac.pos)}</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin:5px 0 9px;">
                  ${ac.age} años · OVR <b style="color:#fff;">${ac.ovr}</b> · POT <b style="color:#34d399;">${ac.potMin}-${ac.potMax}</b>
                </div>
                <div style="display: flex; gap:6px;">
                  <button class="btn-promote-academy-player fm-btn fm-btn-primary" data-acid="${escapeHtml(ac.id)}" style="flex: 1; padding:5px 8px; font-size:11px;">
                    ↑ Subir al 1er Equipo
                  </button>
                  <button class="btn-release-academy-player fm-btn fm-btn-ghost" data-acid="${escapeHtml(ac.id)}" style="padding:5px 8px; font-size:11px; color:#fca5a5;">
                    ×
                  </button>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }

      <div style="padding-top:10px; border-top: 1px solid var(--panel-border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <span style="font-size:12px; color:var(--text-muted);">Promoción directa rápida de cantera local (1 por temporada):</span>
        <button id="btn-promote-youth" class="fm-btn fm-btn-ghost" ${youthPromotedThisSeason ? 'disabled style="opacity:0.45; cursor:not-allowed;"' : ""} style="font-size:12px; padding:6px 12px;">
          ${youthPromotedThisSeason ? "✓ Promoción directa usada esta temporada" : "⚡ Promoción Directa Rápida (1.50 M€)"}
        </button>
      </div>
    </div>

    <div class="fm-card">
      <h3>Plan de Entrenamiento Semanal</h3>
      <p style="color: var(--text-muted); font-size: 13px; margin-bottom: 14px;">Selecciona el enfoque de trabajo de esta semana para moldear el desarrollo y físico de tu plantilla:</p>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px;">
        ${Object.values(TRAINING_PLANS)
          .map(plan => {
            const isSelected = activePlan === plan.key;
            return `
            <button class="btn-training-plan" data-plan="${escapeHtml(plan.key)}" style="text-align: left; background: ${isSelected ? "linear-gradient(135deg, rgba(59,130,246,0.22), rgba(30,41,59,0.85))" : "rgba(6,9,19,0.75)"}; border: 2px solid ${isSelected ? "var(--primary)" : "var(--panel-border)"}; border-radius: 12px; padding: 14px; color: #fff; cursor: pointer; transition: all 0.15s ease;">
              <div style="font-weight: 800; margin-bottom: 6px; color: ${isSelected ? "#60a5fa" : "#fff"};">
                ${isSelected ? "✓ " : ""}${escapeHtml(plan.name)}
              </div>
              <div style="font-size: 12px; color: var(--text-muted); line-height: 1.4;">${escapeHtml(plan.desc)}</div>
            </button>
          `;
          })
          .join("")}
      </div>
    </div>

    <div class="fm-card">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap; gap:8px; margin-bottom: 16px;">
        <h3 style="margin: 0;">Cuerpo Técnico e Infraestructura (${escapeHtml(stadium.name)}: ${stadium.capacity.toLocaleString()} localidades)</h3>
        <span>Presupuesto: <b style="color: var(--success);">${((state.budget || 0) / 1e6).toFixed(2)} M€</b></span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
        ${Object.values(STAFF_CATALOG)
          .map(item => {
            const lvl = staff[item.key] || 1;
            const cost = getStaffUpgradeCost(item.key, lvl);
            const canAfford = cost && (state.budget || 0) >= cost;
            return `
            <div style="background: rgba(6,9,19,0.75); border: 1px solid var(--panel-border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
              <div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                  <b>${escapeHtml(item.name)}</b>
                  <span style="background: rgba(59,130,246,0.2); color: #60a5fa; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 700;">
                    Nvl ${lvl}/${item.maxLevel}
                  </span>
                </div>
                <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px;">${escapeHtml(item.desc)}</p>
              </div>
              ${
                cost
                  ? `
                <button class="btn-upgrade-staff fm-btn ${canAfford ? "fm-btn-primary" : ""}" data-key="${escapeHtml(item.key)}" ${!canAfford ? "disabled" : ""} style="width: 100%; ${!canAfford ? "background:#334155; opacity:0.5; cursor:not-allowed;" : ""}">
                  Mejorar (${(cost / 1e6).toFixed(2)} M€)
                </button>
              `
                  : `<button class="fm-btn" disabled style="width: 100%; background: rgba(16,185,129,0.2); color: var(--success);">✓ Nivel Máximo</button>`
              }
            </div>
          `;
          })
          .join("")}
      </div>
    </div>
  `;
}

export function renderTransfersTab(state) {
  const scoutLvl = state.staff?.scout || 1;
  const posFilter = state.marketPosFilter || "ALL";
  const leagueFilter = state.marketLeagueFilter || "ALL";
  const ageFilter = state.marketAgeFilter || "ALL";
  const minOvrFilter = Number(state.marketMinOvr || 0);
  const searchQuery = (state.marketSearchQuery || "").trim();
  const queryLower = searchQuery.toLowerCase();

  const allExternal = Object.values(state.players || {}).filter(
    p => p.clubId !== state.userClubId && p.clubId !== "legend_vault"
  );
  const filtered = allExternal.filter(p => {
    if (posFilter !== "ALL" && p.pos !== posFilter) return false;
    if (leagueFilter === "FREE") {
      if (p.clubId !== "free_agent") return false;
    } else if (leagueFilter !== "ALL") {
      if (state.clubs[p.clubId]?.leagueId !== leagueFilter) return false;
    }
    if (ageFilter === "U21" && p.age > 21) return false;
    if (ageFilter === "PRIME" && (p.age < 22 || p.age > 28)) return false;
    if (ageFilter === "VET" && p.age < 29) return false;
    if (minOvrFilter > 0 && p.ovr < minOvrFilter) return false;
    if (queryLower) {
      const cName =
        p.clubId === "free_agent" ? "agente libre" : (state.clubs[p.clubId]?.name || "").toLowerCase();
      if (!p.name.toLowerCase().includes(queryLower) && !cName.includes(queryLower)) return false;
    }
    return true;
  });

  const marketPlayers = filtered.sort((a, b) => b.ovr - a.ovr).slice(0, 35);
  const humanManagers = state.mpManagers || [];

  return `
    <div class="fm-card">
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px;">
        <div>
          <h3 style="margin: 0;">Mercado Mundial y Agentes Libres (${filtered.length} resultados)</h3>
          <small style="color: var(--text-muted);">Descuento Ojeador Nvl ${scoutLvl}: <b>-${(scoutLvl - 1) * 6}%</b> · Haz clic en un jugador para abrir su ficha</small>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          <button class="btn-filter-league fm-btn ${leagueFilter === "ALL" ? "fm-btn-primary" : "fm-btn-ghost"}" data-league="ALL" style="padding: 5px 9px; font-size: 11px;">Todas</button>
          <button class="btn-filter-league fm-btn ${leagueFilter === "FREE" ? "fm-btn-primary" : "fm-btn-ghost"}" data-league="FREE" style="padding: 5px 9px; font-size: 11px; border-color:rgba(16,185,129,0.5); color:#34d399;">🆓 Libres</button>
          ${LEAGUES_CATALOG.map(
            l => `
            <button class="btn-filter-league fm-btn ${leagueFilter === l.id ? "fm-btn-primary" : "fm-btn-ghost"}" data-league="${escapeHtml(l.id)}" style="padding: 5px 9px; font-size: 11px;">
              ${escapeHtml(l.flag)} ${escapeHtml(l.country)}
            </button>
          `
          ).join("")}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-bottom: 14px; background: rgba(6,9,19,0.68); padding: 12px; border-radius: 12px; border: 1px solid var(--panel-border);">
        <div>
          <label style="display:block; font-size:10.5px; font-weight:700; color:var(--text-muted); margin-bottom:4px; text-transform:uppercase;">🔍 Buscar Jugador o Club</label>
          <input id="market-search-input" type="text" value="${escapeHtml(searchQuery)}" placeholder="Ej: Leyton, Gutierrez, Rave, Galvis..." style="width:100%; background:#0f172a; color:#fff; border:1px solid var(--panel-border); border-radius:8px; padding:7px 10px; font-size:12.5px;">
        </div>
        <div>
          <label style="display:block; font-size:10.5px; font-weight:700; color:var(--text-muted); margin-bottom:4px; text-transform:uppercase;">🎂 Rango de Edad</label>
          <select id="market-age-select" style="width: 100%; background:#0f172a; color:#fff; border:1px solid var(--panel-border); border-radius:8px; padding:7px 10px; font-size:12.5px;">
            <option value="ALL" ${ageFilter === "ALL" ? "selected" : ""}>Todas las edades</option>
            <option value="U21" ${ageFilter === "U21" ? "selected" : ""}>Sub-21 (Promesas ≤ 21a)</option>
            <option value="PRIME" ${ageFilter === "PRIME" ? "selected" : ""}>Plenitud (22 - 28 años)</option>
            <option value="VET" ${ageFilter === "VET" ? "selected" : ""}>Veteranos (29+ años)</option>
          </select>
        </div>
        <div>
          <label style="display:block; font-size:10.5px; font-weight:700; color:var(--text-muted); margin-bottom:4px; text-transform:uppercase;">⭐ Media Mínima (OVR)</label>
          <select id="market-ovr-select" style="width:100%; background:#0f172a; color:#fff; border:1px solid var(--panel-border); border-radius:8px; padding:7px 10px; font-size:12.5px;">
            <option value="0" ${minOvrFilter === 0 ? "selected" : ""}>Cualquier OVR</option>
            <option value="75" ${minOvrFilter === 75 ? "selected" : ""}>OVR 75+ (Titular Liga)</option>
            <option value="80" ${minOvrFilter === 80 ? "selected" : ""}>OVR 80+ (Estrella Continental)</option>
            <option value="84" ${minOvrFilter === 84 ? "selected" : ""}>OVR 84+ (Clase Mundial)</option>
          </select>
        </div>
      </div>

      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 14px;">
        <div style="display: flex; gap: 6px;">
          ${["ALL", "POR", "DEF", "MED", "DEL"]
            .map(
              pos => `
            <button class="btn-filter-pos fm-btn ${posFilter === pos ? "fm-btn-primary" : "fm-btn-ghost"}" data-pos="${pos}" style="padding: 5px 10px; font-size: 12px;">
              ${pos === "ALL" ? "Todas las Posiciones" : pos}
            </button>
          `
            )
            .join("")}
        </div>
        ${
          posFilter !== "ALL" ||
          leagueFilter !== "ALL" ||
          ageFilter !== "ALL" ||
          minOvrFilter > 0 ||
          searchQuery
            ? `
          <button id="btn-clear-market-filters" class="fm-btn fm-btn-ghost" style="padding: 5px 10px; font-size: 11.5px; color: #fca5a5;">
            ✕ Limpiar Filtros
          </button>
        `
            : ""
        }
      </div>

      <div style="overflow-x:auto;">
        <table class="fm-table">
          <thead>
            <tr>
              <th>Jugador y Atributos</th>
              <th>Club / Situación</th>
              <th>Pos</th>
              <th>Edad</th>
              <th>OVR</th>
              <th>Coste</th>
              <th>Negociación</th>
            </tr>
          </thead>
          <tbody>
            ${
              marketPlayers.length === 0
                ? `
              <tr><td colspan="7" style="text-align:center; padding:24px; color:var(--text-muted);">No hay futbolistas que coincidan con esos filtros.</td></tr>
            `
                : marketPlayers
                    .map(p => {
                      const baseAttrs = getPlayerAttributes(p);
                      const boosts = p.customBoosts || {};
                      const attrs = {
                        RIT: Math.min(99, baseAttrs.RIT + (boosts.RIT || 0)),
                        TIR: Math.min(99, baseAttrs.TIR + (boosts.TIR || 0)),
                        PAS: Math.min(99, baseAttrs.PAS + (boosts.PAS || 0)),
                        DEF: Math.min(99, baseAttrs.DEF + (boosts.DEF || 0))
                      };
                      const isFree = p.clubId === "free_agent";
                      const breakdown = isFree ? null : getDynamicValuationBreakdown(p, scoutLvl, state);
                      const val = isFree
                        ? getFreeAgentSignBonus(p)
                        : (breakdown?.finalPrice ?? calculateMarketValue(p, scoutLvl));
                      const lowVal = Math.round(val * 0.82);
                      const loanVal = Math.max(400000, Math.round(val * 0.25));
                      const canBuy = (state.budget || 0) >= val;
                      const canLow = !isFree && (state.budget || 0) >= lowVal;
                      const canLoan = !isFree && (state.budget || 0) >= loanVal && !p.isLoaned;
                      const c = state.clubs[p.clubId];
                      const friendOwner = humanManagers.find(m => m.clubId === p.clubId);

                      return `
                <tr>
                  <td>
                    <span class="btn-inspect-player" data-pid="${escapeHtml(p.id)}" style="cursor: pointer; font-weight: 800; text-decoration: underline; text-decoration-color: rgba(96,165,250,0.5);">${escapeHtml(p.name)}</span>
                    ${p.isCustomLegend ? `<span style="background:rgba(250,204,21,0.22); color:#fde047; font-size: 10px; padding:1px 6px; border-radius: 4px; font-weight:800; margin-left:4px;">★ LEYENDA</span>` : p.isRegen ? `<span style="background:rgba(16,185,129,0.22); color:#34d399; font-size: 10px; padding:1px 6px; border-radius:4px; font-weight:800; margin-left:4px;">REGEN</span>` : ""}
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 3px; display: flex; gap:8px;">
                      <span>RIT <b style="color:#e2e8f0;">${attrs.RIT}</b></span>
                      <span>TIR <b style="color:#e2e8f0;">${attrs.TIR}</b></span>
                      <span>PAS <b style="color:#e2e8f0;">${attrs.PAS}</b></span>
                      <span>DEF <b style="color:#e2e8f0;">${attrs.DEF}</b></span>
                    </div>
                  </td>
                  <td style="color: var(--text-muted);">
                    ${
                      isFree
                        ? `<span style="background:rgba(16,185,129,0.2); color:#34d399; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:800;">🆓 Agente Libre</span>`
                        : `${renderClubBadge(c, 20)} <b>${escapeHtml(c?.name || "-")}</b> ${friendOwner ? `<span style="background:rgba(249,115,22,0.22); color:#fdba74; font-size: 10px; padding:1px 6px; border-radius:4px; font-weight:800;">👤 ${escapeHtml(friendOwner.name)}</span>` : `<small>(${escapeHtml(c?.flag || "")})</small>`}`
                    }
                  </td>
                  <td><span class="fm-badge-pos">${escapeHtml(p.pos)}</span></td>
                  <td>${p.age}a</td>
                  <td>${renderOvrBadge(p.ovr)}</td>
                  <td>
                    <b>${(val / 1e6).toFixed(2)} M€</b>
                    ${isFree ? `<small style="color:#34d399; display:block; font-size: 10px;">Prima firma</small>` : ""}
                    <div>
                      ${
                        breakdown?.modifiers
                          ?.slice(0, 2)
                          .map(
                            m => `
                        <span style="display:inline-block; font-size:9.5px; font-weight:800; padding:1px 5px; border-radius:4px; margin-top:2px; background:${m.tone === "down" ? "rgba(16,185,129,0.18)" : "rgba(245,158,11,0.18)"}; color:${m.tone === "down" ? "#34d399" : "#fbbf24"};">
                          ${escapeHtml(m.label)} ${escapeHtml(m.pct)}
                        </span>
                      `
                          )
                          .join(" ") || ""
                      }
                    </div>
                  </td>
                  <td>
                    ${
                      isFree
                        ? `
                      <button class="btn-sign-free-agent fm-btn ${canBuy ? "fm-btn-primary" : ""}" data-pid="${escapeHtml(p.id)}" ${!canBuy ? "disabled" : ""} style="padding: 5px 11px; font-size: 11px; ${!canBuy ? "background:#334155; opacity:0.45; cursor:not-allowed;" : ""}">
                        🆓 Fichar Libre
                      </button>
                    `
                        : `
                      <div style="display: flex; flex-wrap:wrap; gap:5px;">
                        <button class="btn-buy-player fm-btn ${canBuy ? "fm-btn-primary" : ""}" data-pid="${escapeHtml(p.id)}" ${!canBuy ? "disabled" : ""} title="Compra inmediata" style="padding: 5px 9px; font-size: 11px; ${!canBuy ? "background:#334155; opacity:0.45; cursor:not-allowed;" : ""}">
                          Fichar
                        </button>
                        <button class="btn-lowball-player fm-btn fm-btn-ghost" data-pid="${escapeHtml(p.id)}" ${!canLow ? "disabled" : ""} title="Oferta a la baja (-18%)" style="padding: 5px 8px; font-size: 11px; border-color: rgba(245, 158, 11, 0.45); color: #fde047; ${!canLow ? "opacity:0.4; cursor:not-allowed;" : ""}">
                          ${(lowVal / 1e6).toFixed(1)}M
                        </button>
                        <button class="btn-loan-player fm-btn fm-btn-ghost" data-pid="${escapeHtml(p.id)}" ${!canLoan ? "disabled" : ""} title="Cesión 1 temporada (25%)" style="padding: 5px 8px; font-size: 11px; border-color: rgba(168,85,247,0.45); color: #d8b4fe; ${!canLoan ? "opacity:0.4; cursor:not-allowed;" : ""}">
                          Ceder (${(loanVal / 1e6).toFixed(1)}M)
                        </button>
                      </div>
                    `
                    }
                  </td>
                </tr>
              `;
                    })
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}
