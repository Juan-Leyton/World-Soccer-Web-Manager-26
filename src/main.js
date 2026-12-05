import "./style.css";
import { store, hydrationReady } from "./core/state.js";
import { buildWorldDatabase } from "./data/world-database.js";
import { injectCustomLegends } from "./data/custom-legends.js";
import { initCompetitions } from "./engine/competitions.js";
import { ensureFreeAgentsPool } from "./engine/player-development.js";
import { ensureCareerHooksState } from "./engine/career-hooks.js";
import { initUI } from "./ui/dom-manager.js";

function ensureWorldInitialized() {
  const current = store.get();
  const hasValidClubs =
    current?.clubs &&
    Object.keys(current.clubs).length >= 100 &&
    Object.values(current.clubs).some(c => c && c.leagueId === "col_1");
  const hasValidLeague = Boolean(current?.competitions?.league_1?.schedule?.length);

  if (!hasValidClubs) {
    const { clubs, players } = buildWorldDatabase();
    const competitions = initCompetitions(clubs, current?.userClubId || null);

    store.update(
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
        "activeTab",
        "userClubId",
        "liveMatch"
      ],
      draft => {
        draft.clubs = clubs;
        draft.players = players;
        draft.competitions = competitions;
        draft.activeCompId = "league_1";
        draft.season = draft.season || 1;
        draft.budget = draft.budget || 50000000;
        draft.boardConfidence = draft.boardConfidence ?? 85;
        draft.staff = draft.staff || { fitness: 1, scout: 1, youth: 1, stadium: 1 };
        draft.inbox = Array.isArray(draft.inbox) ? draft.inbox : [];
        draft.activeTab = "home";
        draft.userClubId = null;
        draft.liveMatch = null;
      }
    );
  } else if (current.liveMatch || !hasValidLeague) {
    store.update(["liveMatch", "competitions", "activeCompId"], draft => {
      draft.liveMatch = null;
      if (!hasValidLeague) {
        draft.competitions = initCompetitions(draft.clubs, draft.userClubId);
        draft.activeCompId = "league_1";
      }
    });
  }

  ensureFreeAgentsPool();
  injectCustomLegends();
  ensureCareerHooksState();
}

async function bootstrap() {
  await hydrationReady;
  ensureWorldInitialized();
  initUI();

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
}

bootstrap();
