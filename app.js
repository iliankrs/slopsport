const FAV_TEAMS_KEY = "slopsport_fav_teams";

const LEAGUES = {
  bl1: { label: "1. BUNDESLIGA", season: "2026" },
  bl2: { label: "2. BUNDESLIGA", season: "2026" },
  bl3: { label: "3. LIGA", season: "2026" }
};

const menuBtn = document.getElementById("menuBtn");
const sideDrawer = document.getElementById("sideDrawer");
const onlyFavsBtn = document.getElementById("onlyFavsBtn");
const autoRefreshBtn = document.getElementById("autoRefreshBtn");
const reloadBtn = document.getElementById("reloadBtn");
const statusBadgeEl = document.getElementById("statusBadge");
const leagueLabelEl = document.getElementById("leagueLabel");
const matchdayLabelEl = document.getElementById("matchdayLabel");
const featuredMatchEl = document.getElementById("featuredMatch");
const statusTextEl = document.getElementById("statusText");
const searchInput = document.getElementById("searchInput");
const boardContainer = document.getElementById("boardContainer");
const footerStatusEl = document.getElementById("footerStatus");
const viewMatchesBtn = document.getElementById("viewMatchesBtn");
const viewTableBtn = document.getElementById("viewTableBtn");
const leagueButtons = document.querySelectorAll("[data-league]");

let activeLeague = "bl1";
let activeView = "matches"; // "matches" | "table"
let matches = [];
let tableRows = [];
let searchQuery = "";
let onlyFavorites = false;
let autoRefresh = true;
let favTeams = JSON.parse(localStorage.getItem(FAV_TEAMS_KEY) || "[]");

function toggleDrawer(forceState) {
  const nextOpen = typeof forceState === "boolean" ? forceState : sideDrawer.hidden;
  sideDrawer.hidden = !nextOpen;
  menuBtn.setAttribute("aria-expanded", String(nextOpen));
}

function updateDrawerButtons() {
  onlyFavsBtn.textContent = onlyFavorites ? "★ Nur Favoriten-Teams: AN" : "★ Nur Favoriten-Teams: AUS";
  onlyFavsBtn.classList.toggle("is-active", onlyFavorites);

  autoRefreshBtn.textContent = autoRefresh ? "↻ Auto-Refresh (60s): AN" : "↻ Auto-Refresh (60s): AUS";
  autoRefreshBtn.classList.toggle("is-active", autoRefresh);
}

function toggleFavTeam(teamName, event) {
  event.stopPropagation();
  if (favTeams.includes(teamName)) {
    favTeams = favTeams.filter((t) => t !== teamName);
  } else {
    favTeams.push(teamName);
  }
  localStorage.setItem(FAV_TEAMS_KEY, JSON.stringify(favTeams));
  render();
}

function isFavTeam(name) {
  return favTeams.includes(name);
}

function getScoreText(match) {
  const results = match.matchResults || [];
  if (results.length === 0) return "- : -";
  const endResult = results.find((r) => r.resultTypeID === 2) || results[results.length - 1];
  return `${endResult.pointsTeam1} : ${endResult.pointsTeam2}`;
}

function getMatchStatus(match) {
  if (match.matchIsFinished) return "BEENDET";
  const kickoff = new Date(match.matchDateTime);
  const now = new Date();
  if (kickoff <= now) return "LIVE";
  return kickoff.toLocaleString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function updateLcdHeader() {
  const cfg = LEAGUES[activeLeague];
  leagueLabelEl.textContent = cfg.label;

  const groupName = matches[0]?.group?.groupName || "AKTUELL";
  matchdayLabelEl.textContent = groupName.toUpperCase();

  const favMatch = matches.find(
    (m) => isFavTeam(m.team1.teamName) || isFavTeam(m.team2.teamName)
  );
  const highlight = favMatch || matches[0];

  if (highlight) {
    featuredMatchEl.textContent = `${highlight.team1.shortName || highlight.team1.teamName} ${getScoreText(highlight)} ${highlight.team2.shortName || highlight.team2.teamName}`;
    statusTextEl.textContent = `${groupName} • ${getMatchStatus(highlight)}`;
  } else {
    featuredMatchEl.textContent = "Keine Spiele geladen";
    statusTextEl.textContent = "Prüfe Verbindung oder Saison-Daten.";
  }
}

function renderMatches() {
  const q = searchQuery.trim().toLowerCase();

  const filtered = matches.filter((m) => {
    const t1 = m.team1.teamName;
    const t2 = m.team2.teamName;
    if (onlyFavorites && !isFavTeam(t1) && !isFavTeam(t2)) return false;
    if (!q) return true;
    return t1.toLowerCase().includes(q) || t2.toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    boardContainer.innerHTML = `<div class="slopsport-empty">Keine Spiele für den aktuellen Filter gefunden.</div>`;
    return;
  }

  boardContainer.innerHTML = "";
  filtered.forEach((m) => {
    const t1 = m.team1.teamName;
    const t2 = m.team2.teamName;
    const fav1 = isFavTeam(t1);
    const fav2 = isFavTeam(t2);

    const card = document.createElement("article");
    card.className = "match-card";
    if (fav1 || fav2) card.classList.add("is-fav");

    card.innerHTML = `
      <div class="match-card__team">
        <button type="button" class="team-fav-btn ${fav1 ? "is-fav" : ""}" data-team="${t1}" title="Team merken">
          ${fav1 ? "★" : "☆"}
        </button>
        ${teamLogo(m.team1)}
        <span>${m.team1.shortName || t1}</span>
      </div>

      <div class="match-card__scorebox">
        <span class="match-card__score">${getScoreText(m)}</span>
        <span class="match-card__time">${getMatchStatus(m)}</span>
      </div>

      <div class="match-card__team match-card__team--away">
        <span>${m.team2.shortName || t2}</span>
        ${teamLogo(m.team2)}
        <button type="button" class="team-fav-btn ${fav2 ? "is-fav" : ""}" data-team="${t2}" title="Team merken">
          ${fav2 ? "★" : "☆"}
        </button>
      </div>
    `;

    card.querySelectorAll(".team-fav-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => toggleFavTeam(btn.dataset.team, e));
    });

    boardContainer.appendChild(card);
  });
}

function renderTable() {
  const q = searchQuery.trim().toLowerCase();

  const filtered = tableRows.filter((row) => {
    const name = row.teamName;
    if (onlyFavorites && !isFavTeam(name)) return false;
    if (!q) return true;
    return name.toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    boardContainer.innerHTML = `<div class="slopsport-empty">Kein Verein in der Tabelle gefunden.</div>`;
    return;
  }

  const table = document.createElement("table");
  table.className = "standings-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Verein</th>
        <th class="num">Sp</th>
        <th class="num">Diff</th>
        <th class="num">Pkt</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");
  filtered.forEach((row) => {
    const originalRank = tableRows.indexOf(row) + 1;
    const fav = isFavTeam(row.teamName);
    const tr = document.createElement("tr");
    if (fav) tr.classList.add("is-fav");

    tr.innerHTML = `
      <td class="num">${originalRank}</td>
      <td>
        <button type="button" class="team-fav-btn ${fav ? "is-fav" : ""}" title="Team merken">
          ${fav ? "★" : "☆"}
        </button>
        ${teamLogo(row)}
        ${row.shortName || row.teamName}
      </td>
      <td class="num">${row.matches}</td>
      <td class="num">${row.goalDiff > 0 ? "+" + row.goalDiff : row.goalDiff}</td>
      <td class="num"><strong>${row.points}</strong></td>
    `;

    tr.querySelector(".team-fav-btn").addEventListener("click", (e) => toggleFavTeam(row.teamName, e));
    tbody.appendChild(tr);
  });

  boardContainer.innerHTML = "";
  boardContainer.appendChild(table);
}

function render() {
  updateLcdHeader();
  if (activeView === "matches") {
    renderMatches();
  } else {
    renderTable();
  }
}

async function fetchLeagueData() {
  const cfg = LEAGUES[activeLeague];
  statusBadgeEl.textContent = "SYNCING";
  footerStatusEl.textContent = `Lade ${cfg.label}...`;

  try {
    const [matchRes, tableRes] = await Promise.all([
      fetch(`https://api.openligadb.de/getmatchdata/${activeLeague}`),
      fetch(`https://api.openligadb.de/getbltable/${activeLeague}/${cfg.season}`)
    ]);

    if (!matchRes.ok || !tableRes.ok) {
      throw new Error(`OpenLigaDB HTTP ${matchRes.status}/${tableRes.status}`);
    }
    const matchData = await matchRes.json();
    const tableData = await tableRes.json();
    if (!Array.isArray(matchData) || !Array.isArray(tableData)) {
      throw new Error("Unerwartetes OpenLigaDB-Datenformat");
    }

    matches = matchData;
    tableRows = tableData;

    const nowStr = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    statusBadgeEl.textContent = "LIVE DATA";
    footerStatusEl.textContent = `Aktualisiert um ${nowStr} Uhr (${cfg.label})`;
    render();
  } catch (err) {
    matches = [];
    tableRows = [];
    statusBadgeEl.textContent = "OFFLINE";
    statusTextEl.textContent = "OpenLigaDB gerade nicht erreichbar. Bitte später erneut laden.";
    featuredMatchEl.textContent = "Keine Live-Daten verfügbar";
    footerStatusEl.textContent = "Fehler beim Laden der Sportdaten";
    render();
  }
}

function setLeague(leagueKey) {
  activeLeague = leagueKey;
  leagueButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.league === leagueKey);
  });
  fetchLeagueData();
}

function setView(viewName) {
  activeView = viewName;
  viewMatchesBtn.classList.toggle("is-active", viewName === "matches");
  viewTableBtn.classList.toggle("is-active", viewName === "table");
  render();
}

menuBtn.addEventListener("click", () => toggleDrawer());

onlyFavsBtn.addEventListener("click", () => {
  onlyFavorites = !onlyFavorites;
  updateDrawerButtons();
  render();
});

autoRefreshBtn.addEventListener("click", () => {
  autoRefresh = !autoRefresh;
  updateDrawerButtons();
});

reloadBtn.addEventListener("click", () => fetchLeagueData());

leagueButtons.forEach((btn) => {
  btn.addEventListener("click", () => setLeague(btn.dataset.league));
});

viewMatchesBtn.addEventListener("click", () => setView("matches"));
viewTableBtn.addEventListener("click", () => setView("table"));

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  render();
});

document.addEventListener("keydown", (e) => {
  const isTyping = document.activeElement === searchInput;

  if (e.key === "Escape") {
    if (isTyping) searchInput.blur();
    else if (!sideDrawer.hidden) toggleDrawer(false);
    return;
  }

  if (isTyping) return;

  if (e.key === "/") {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key === "1") {
    setLeague("bl1");
  } else if (e.key === "2") {
    setLeague("bl2");
  } else if (e.key === "3") {
    setLeague("bl3");
  } else if (e.key.toLowerCase() === "t") {
    setView(activeView === "matches" ? "table" : "matches");
  } else if (e.key.toLowerCase() === "r") {
    fetchLeagueData();
  }
});

setInterval(() => {
  if (autoRefresh) fetchLeagueData();
}, 60000);

updateDrawerButtons();
fetchLeagueData();

function getTeamInitials(team) {
  const words = (team.teamName || team.shortName || "Team")
    .replace(/[^A-Za-zÄÖÜäöüß0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function teamLogo(team) {
  const initials = getTeamInitials(team);
  const url = team.teamIconUrl || team.iconUrl;
  if (!url) return `<span class="team-logo team-logo--fallback">${initials}</span>`;
  return `<span class="team-logo"><img src="${url}" alt="" loading="lazy" onerror="this.style.display='none';this.parentElement.insertAdjacentHTML('afterbegin','<b>${initials}</b>')"></span>`;
}
