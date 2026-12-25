import { describe, it, expect, beforeEach, vi } from "vitest";
import { store } from "../../src/core/state.js";
import { respondToTransferOffer } from "../../src/engine/transfers.js";
import * as seasonTransition from "../../src/engine/season-transition.js";

function setupTransferState({ playerClubId = "other_club", budget = 10000000, squadSize = 15 } = {}) {
  store.updateMemory(["userClubId", "clubs", "players", "budget", "inbox", "season"], draft => {
    draft.season = 1;
    draft.userClubId = "user";
    draft.budget = budget;
    draft.clubs = {
      user: { id: "user", name: "User FC", ovr: 80 },
      other_club: { id: "other_club", name: "Already Bought FC", ovr: 79 },
      buyer_2: { id: "buyer_2", name: "Late Bidder FC", ovr: 81 }
    };
    const players = {};
    for (let i = 0; i < squadSize; i += 1) {
      players[`p_${i}`] = {
        id: `p_${i}`,
        clubId: "user",
        name: `Jugador ${i}`,
        pos: "MED",
        ovr: 76,
        starter: i < 11
      };
    }
    players.p_sold = {
      id: "p_sold",
      clubId: playerClubId,
      name: "Jugador Vendido",
      pos: "DEL",
      ovr: 82,
      starter: false
    };
    draft.players = players;
    draft.inbox = [
      {
        id: "offer_stale_1",
        type: "transfer_offer",
        playerId: "p_sold",
        buyerId: "buyer_2",
        offerAmount: 15000000,
        title: "Oferta Formal",
        resolved: false,
        choices: [{ label: "Aceptar" }, { label: "Rechazar" }]
      }
    ];
  });
}

describe("Regresión Micro-bloque 3: doble venta y recuperación de fin de temporada", () => {
  beforeEach(() => {
    setupTransferState();
  });

  it("no suma presupuesto ni modifica la plantilla al aceptar una oferta obsoleta de un jugador ya vendido", () => {
    const budgetBefore = store.get().budget;
    const clubBefore = store.get().players.p_sold.clubId;

    const res = respondToTransferOffer("offer_stale_1", 0);

    const stateAfter = store.get();
    const offerAfter = stateAfter.inbox.find(m => m.id === "offer_stale_1");

    expect(res.ok).toBe(false);
    expect(stateAfter.budget).toBe(budgetBefore);
    expect(stateAfter.players.p_sold.clubId).toBe(clubBefore);
    expect(offerAfter).toBeDefined();
    expect(offerAfter.resolved).toBe(true);
  });

  it("no suma presupuesto ni falla si el jugador ofertado ya no existe en el registro", () => {
    store.updateMemory(["players"], draft => {
      delete draft.players.p_sold;
    });
    const budgetBefore = store.get().budget;

    const res = respondToTransferOffer("offer_stale_1", 0);

    const stateAfter = store.get();
    const offerAfter = stateAfter.inbox.find(m => m.id === "offer_stale_1");

    expect(res.ok).toBe(false);
    expect(stateAfter.budget).toBe(budgetBefore);
    expect(offerAfter.resolved).toBe(true);
  });

  it("detecta temporada sin partidos pendientes y solicita la transición en recuperación", () => {
    expect(typeof seasonTransition.isSeasonPendingTransition).toBe("function");
    expect(typeof seasonTransition.recoverPendingSeasonTransition).toBe("function");

    const finishedState = {
      userClubId: "user",
      season: 3,
      liveMatch: null,
      competitions: {
        league_1: {
          currentRound: 22,
          schedule: Array.from({ length: 22 }, () => [])
        }
      }
    };
    const activeState = {
      userClubId: "user",
      season: 3,
      liveMatch: null,
      competitions: {
        league_1: {
          currentRound: 10,
          schedule: Array.from({ length: 22 }, () => [])
        }
      }
    };
    const liveMatchState = {
      ...finishedState,
      liveMatch: { homeId: "user", awayId: "other_club" }
    };

    expect(seasonTransition.isSeasonPendingTransition(finishedState)).toBe(true);
    expect(seasonTransition.isSeasonPendingTransition(activeState)).toBe(false);
    expect(seasonTransition.isSeasonPendingTransition(liveMatchState)).toBe(false);

    const onSeasonEnd = vi.fn();
    expect(seasonTransition.recoverPendingSeasonTransition(activeState, onSeasonEnd)).toBe(false);
    expect(onSeasonEnd).not.toHaveBeenCalled();

    expect(seasonTransition.recoverPendingSeasonTransition(finishedState, onSeasonEnd)).toBe(true);
    expect(onSeasonEnd).toHaveBeenCalledTimes(1);
    expect(onSeasonEnd).toHaveBeenCalledWith(3);
  });
});
