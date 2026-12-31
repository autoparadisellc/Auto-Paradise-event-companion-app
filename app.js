
const API_URL = "https://script.google.com/macros/s/AKfycbwZtKYooTuZ7n_1NE3SOBNDCnrIINkadIVwiSOROtoeW_FzUKkWZXr4T7jCW7lxWyXZ/exec";

const GROUP_COLORS = {
  Green: "#22c55e",
  Yellow: "#facc15",
  Blue: "#3b82f6"
};

let EVENT = {
  name: "Auto Paradise",
  track: "Track location to be confirmed",
  date: "Schedule loading...",
  groups: [],
  sessions: [],
  announcements: []
};

const $ = id => document.getElementById(id);

let selectedGroup = localStorage.getItem("ap_run_group") || "";
let pendingGroup = selectedGroup;
let activeView = "home";
let countdownTimer;
let refreshTimer;

function apiRequest(action) {
  return new Promise((resolve, reject) => {
    const callback = "apCallback" + Date.now() +
      Math.floor(Math.random() * 1000);

    const script = document.createElement("script");

    const timeout = setTimeout(
      () => finish(new Error("Request timed out")),
      15000
    );

    function finish(error, data) {
      clearTimeout(timeout);
      delete window[callback];
      script.remove();

      if (error) reject(error);
      else resolve(data);
    }

    window[callback] = data => finish(null, data);

    script.onerror = () =>
      finish(new Error("Could not contact Google Sheets"));

    script.src = API_URL +
      "?action=" + encodeURIComponent(action) +
      "&callback=" + callback +
      "&_=" + Date.now();

    document.head.appendChild(script);
  });
}

function parseDate(value) {
  if (!value) return null;

  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (match) {
    return new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    );
  }

  const d = new Date(value);
  return isNaN(d) ? null : d;
}


function parseTime(value, date) {
  if (!value || !date) return null;

  const text = String(value);

  // Extract the clock time directly from the
  // Google Sheets timestamp without UTC conversion.
  const match = text.match(
    /T(\d{2}):(\d{2})(?::(\d{2}))?/
  );

  if (match) {
    const d = new Date(date);

    d.setHours(
      Number(match[1]),
      Number(match[2]),
      Number(match[3] || 0),
      0
    );

    return d;
  }

  // Handle simple time values such as 11:00 or 11:00 AM.
  const simpleMatch = text.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i
  );

  if (simpleMatch) {
    let hours = Number(simpleMatch[1]);
    const minutes = Number(simpleMatch[2]);
    const seconds = Number(simpleMatch[3] || 0);
    const meridiem = (simpleMatch[4] || "").toUpperCase();

    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;

    const d = new Date(date);
    d.setHours(hours, minutes, seconds, 0);

    return d;
  }

  return null;
}


function isActive(value) {
  return value === true ||
    String(value).trim().toLowerCase() === "true" ||
    String(value).trim() === "1" ||
    String(value).trim().toLowerCase() === "yes";
}

function groupInfo(id) {
  return EVENT.groups.find(g =>
    g.id.toLowerCase() === String(id).trim().toLowerCase()
  ) || {
    id,
    name: id,
    level: "",
    color: "#a68bd7"
  };
}

function sessionIncludesGroup(session, group) {
  const groups = session.group
    .split(",")
    .map(g => g.trim().toLowerCase());

  return groups.includes(group.toLowerCase()) ||
    groups.includes("all");
}

function sessionGroupLabel(session) {
  if (session.group.trim().toUpperCase() === "ALL") {
    return "ALL GROUPS";
  }

  return session.group
    .split(",")
    .map(g => g.trim())
    .filter(Boolean)
    .map(g => g.toUpperCase())
    .join(" + ");
}

function formatTime(date) {
  if (!date) return "—";

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatDate(date) {
  if (!date) return "Event schedule";

  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function processData(data) {
  if (!data || !data.success) {
    throw new Error(
      data && data.error
        ? data.error
        : "Invalid server response"
    );
  }

  const settings = data.settings || {};

  EVENT.name = settings["Event Name"] || "Auto Paradise";

  EVENT.track = settings["Event Location"] ||
    "Track location to be confirmed";

  const groups = (data.runGroups || [])
    .filter(row => isActive(row.Active))
    .sort((a, b) =>
      Number(a["Display Order"] || 999) -
      Number(b["Display Order"] || 999)
    );

  EVENT.groups = groups.map(row => {
    const name = String(row["Run Group"]).trim();

    const colorKey = Object.keys(GROUP_COLORS).find(
      key => key.toLowerCase() === name.toLowerCase()
    );

    return {
      id: name,
      name: name,
      level: "",
      color: GROUP_COLORS[colorKey] || "#a68bd7"
    };
  });

  EVENT.sessions = (data.events || [])
    .map((row, index) => {
      const date = parseDate(row.Date);

      const start = parseTime(row["Start Time"], date);
      const end = parseTime(row["End Time"], date);

      return {
        id: index + 1,
        date,
        start,
        end,
        group: String(row["Run Group"] || "").trim(),
        title: String(
          row.Description ||
          row["Session Type"] ||
          "Session"
        ),
        type: String(
          row["Session Type"] || "Track session"
        ),
        status: String(row.Status || "")
      };
    })
    .filter(s =>
      s.date &&
      s.start &&
      s.end &&
      s.group &&
      (!s.status ||
        s.status.toLowerCase() !== "cancelled")
    )
    .sort((a, b) => a.start - b.start);

  EVENT.announcements = (data.announcements || [])
    .filter(row => isActive(row.Active));

  const startDate = parseDate(settings["Event Start Date"]);
  const endDate = parseDate(settings["Event End Date"]);

  EVENT.date = startDate
    ? (
        endDate &&
        endDate.toDateString() !== startDate.toDateString()
          ? formatDate(startDate) + " – " + formatDate(endDate)
          : formatDate(startDate)
      )
    : (
        EVENT.sessions.length
          ? formatDate(EVENT.sessions[0].date)
          : "Schedule coming soon"
      );

  if (!EVENT.groups.some(g => g.id === selectedGroup)) {
    selectedGroup = EVENT.groups.length
      ? EVENT.groups[0].id
      : "";

    localStorage.setItem("ap_run_group", selectedGroup);
  }

  pendingGroup = selectedGroup;
}

function getUpcoming(group) {
  const now = new Date();

  return EVENT.sessions
    .filter(s =>
      sessionIncludesGroup(s, group) &&
      s.start > now
    )
    .sort((a, b) => a.start - b.start)[0] || null;
}

function renderHeader() {
  $("eventName").textContent = EVENT.name;
  $("trackName").textContent = EVENT.track;
  $("eventDate").textContent = EVENT.date;
}

function renderGroup() {
  const g = groupInfo(selectedGroup);

  $("selectedGroupName").textContent =
    g.name || "Select a group";

  $("selectedGroupLevel").textContent =
    g.level || "Your run group";
}

function renderSchedule() {
  const relevant = EVENT.sessions.filter(s =>
    sessionIncludesGroup(s, selectedGroup)
  );

  $("schedulePreview").innerHTML = relevant.map(s => {
    const names = s.group.trim().toUpperCase() === "ALL"
      ? ["ALL"]
      : s.group.split(",")
          .map(g => g.trim())
          .filter(Boolean);

    const colors = names.map(name =>
      name === "ALL"
        ? "#a68bd7"
        : groupInfo(name).color
    );

    const chips = names.map((name, index) => `
      <span class="group-chip"
        style="background:${colors[index]};color:#111">
        ${escapeHTML(name.toUpperCase())}
      </span>
    `).join(" ");

    return `
      <div class="schedule-row"
        style="--group-color:${colors[0]}">

        <div class="schedule-time">
          ${formatTime(s.start)}
        </div>

        <div class="schedule-bar"></div>

        <div>
          <div class="schedule-title">
            ${escapeHTML(s.title)}
          </div>

          <div class="schedule-sub">
            ${escapeHTML(s.type)} ·
            ${formatTime(s.start)}–${formatTime(s.end)}
          </div>
        </div>

        <div>${chips}</div>

      </div>
    `;
  }).join("") ||
    `<div class="notice-card">
      <p>No sessions are currently listed for this group.</p>
    </div>`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderCountdown() {
  const next = getUpcoming(selectedGroup);

  if (!next) {
    $("nextSessionTitle").textContent =
      EVENT.sessions.length
        ? "No upcoming sessions"
        : "Schedule coming soon";

    $("countdown").textContent = "--:--:--";

    $("countdownCaption").textContent =
      EVENT.sessions.length
        ? "SCHEDULE COMPLETE"
        : "WAITING FOR SCHEDULE";

    $("nextSessionTime").textContent = "—";
    $("nextSessionDuration").textContent = "—";
    $("sessionStatus").textContent = "—";
    $("progressFill").style.width = "0%";

    return;
  }

  const ms = Math.max(0, next.start - new Date());

  const totalSeconds = Math.floor(ms / 1000);

  const hh = String(
    Math.floor(totalSeconds / 3600)
  ).padStart(2, "0");

  const mm = String(
    Math.floor((totalSeconds % 3600) / 60)
  ).padStart(2, "0");

  const ss = String(
    totalSeconds % 60
  ).padStart(2, "0");

  $("nextSessionTitle").textContent =
    `${sessionGroupLabel(next)} • ${next.title}`;

  $("countdown").textContent = `${hh}:${mm}:${ss}`;

  $("countdownCaption").textContent =
    "UNTIL YOUR SESSION";

  $("nextSessionTime").textContent =
    formatTime(next.start);

  const duration = Math.round(
    (next.end - next.start) / 60000
  );

  $("nextSessionDuration").textContent =
    `${duration} MIN`;

  $("sessionStatus").textContent = "UP NEXT";

  $("progressFill").style.width =
    `${Math.min(
      100,
      Math.max(0, (1 - ms / (2 * 60 * 60 * 1000)) * 100)
    )}%`;
}

function openGroupModal() {
  pendingGroup = selectedGroup;

  $("groupChoices").innerHTML = EVENT.groups.map(g => `
    <button class="group-choice
      ${g.id === pendingGroup ? "selected" : ""}"
      data-group="${escapeHTML(g.id)}">

      <strong>${escapeHTML(g.name)}</strong>
      <span>${escapeHTML(g.level)}</span>

    </button>
  `).join("");

  $("groupChoices")
    .querySelectorAll("button")
    .forEach(btn => {
      btn.addEventListener("click", () => {
        pendingGroup = btn.dataset.group;

        $("groupChoices")
          .querySelectorAll("button")
          .forEach(b =>
            b.classList.toggle(
              "selected",
              b.dataset.group === pendingGroup
            )
          );
      });
    });

  $("groupModal").classList.remove("hidden");
}

function closeGroupModal() {
  $("groupModal").classList.add("hidden");
}

function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");

  setTimeout(
    () => $("toast").classList.remove("show"),
    2200
  );
}

function showView(view) {
  activeView = view;

  document.querySelectorAll(".nav-item").forEach(b =>
    b.classList.toggle("active", b.dataset.view === view)
  );

  if (view === "group") {
    openGroupModal();
  } else if (view === "schedule") {
    $("schedulePreview").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    showToast("Showing your group's schedule");
  } else {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }
}

async function loadSchedule(showMessage = false) {
  try {
    const data = await apiRequest("all");

    processData(data);

    renderHeader();
    renderGroup();
    renderSchedule();
    renderCountdown();

    if (showMessage) {
      showToast("Schedule updated");
    }

  } catch (error) {
    console.error("Schedule loading error:", error);

    if (showMessage) {
      showToast("Could not refresh schedule");
    }
  }
}

function init() {
  renderHeader();
  renderGroup();
  renderSchedule();
  renderCountdown();

  loadSchedule(true);

  countdownTimer = setInterval(renderCountdown, 1000);

  refreshTimer = setInterval(
    () => loadSchedule(false),
    60000
  );

  $("changeGroupButton").addEventListener(
    "click",
    openGroupModal
  );

  $("closeModal").addEventListener(
    "click",
    closeGroupModal
  );

  $("saveGroupButton").addEventListener("click", () => {
    if (!pendingGroup) {
      closeGroupModal();
      return;
    }

    selectedGroup = pendingGroup;

    localStorage.setItem(
      "ap_run_group",
      selectedGroup
    );

    renderGroup();
    renderSchedule();
    renderCountdown();

    closeGroupModal();

    showToast(
      `${groupInfo(selectedGroup).name} saved on this phone`
    );
  });

  $("viewScheduleButton").addEventListener(
    "click",
    () => showView("schedule")
  );

  document.querySelectorAll(".nav-item").forEach(b =>
    b.addEventListener(
      "click",
      () => showView(b.dataset.view)
    )
  );
}

document.addEventListener("DOMContentLoaded", init);
