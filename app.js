
const API_URL = "https://script.google.com/macros/s/AKfycbwZtKYooTuZ7n_1NE3SOBNDCnrIINkadIVwiSOROtoeW_FzUKkWZXr4T7jCW7lxWyXZ/exec";

const GROUP_COLORS = {
  Green: "#22c55e",
  Yellow: "#facc15",
  Blue: "#3b82f6",
  "Taste of the Track": "#a855f7"
};

let EVENT = {
  name: "Auto Paradise",
  track: "",
  date: "Schedule loading...",
  startDate: null,
  endDate: null,
  days: [],
  groups: [],
  sessions: [],
  announcements: []
};

const $ = id => document.getElementById(id);

let selectedGroup = localStorage.getItem("ap_run_group") || "";
let pendingGroup = selectedGroup;
let selectedEventDay = null;
let activeView = "home";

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

  const match = String(value).match(
    /(\d{1,2}):(\d{2})(?::(\d{2}))?/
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

  const parsed = new Date(value);

  if (!isNaN(parsed)) {
    const d = new Date(date);
    d.setHours(
      parsed.getHours(),
      parsed.getMinutes(),
      parsed.getSeconds(),
      0
    );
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

function dateKey(date) {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sameDay(a, b) {
  return !!a && !!b && dateKey(a) === dateKey(b);
}

function startOfDay(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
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

function formatDayName(date) {
  return date.toLocaleDateString([], {
    weekday: "long"
  });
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

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function buildEventDays(startDate, endDate) {
  if (!startDate) {
    const unique = [];

    EVENT.sessions.forEach(session => {
      if (!unique.some(d => sameDay(d, session.date))) {
        unique.push(startOfDay(session.date));
      }
    });

    return unique.sort((a, b) => a - b);
  }

  const end = endDate || startDate;
  const days = [];
  let cursor = startOfDay(startDate);
  const finalDay = startOfDay(end);

  while (cursor <= finalDay && days.length < 31) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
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
  EVENT.track = settings["Event Location"] || "";

  EVENT.groups = (data.runGroups || [])
    .filter(row => isActive(row.Active))
    .sort((a, b) =>
      Number(a["Display Order"] || 999) -
      Number(b["Display Order"] || 999)
    )
    .map(row => {
      const name = String(row["Run Group"]).trim();
      const colorKey = Object.keys(GROUP_COLORS).find(
        key => key.toLowerCase() === name.toLowerCase()
      );

      return {
        id: name,
        name,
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
        type: String(row["Session Type"] || "Track session"),
        status: String(row.Status || "")
      };
    })
    .filter(s =>
      s.date &&
      s.start &&
      s.end &&
      s.group &&
      (!s.status || s.status.toLowerCase() !== "cancelled")
    )
    .sort((a, b) => a.start - b.start);

  EVENT.announcements = (data.announcements || [])
    .filter(row => isActive(row.Active));

  EVENT.startDate = parseDate(settings["Event Start Date"]);
  EVENT.endDate = parseDate(settings["Event End Date"]);

  if (!EVENT.startDate && EVENT.sessions.length) {
    EVENT.startDate = startOfDay(EVENT.sessions[0].date);
  }

  if (!EVENT.endDate && EVENT.sessions.length) {
    EVENT.endDate = startOfDay(
      EVENT.sessions[EVENT.sessions.length - 1].date
    );
  }

  EVENT.days = buildEventDays(EVENT.startDate, EVENT.endDate);

  EVENT.date = EVENT.startDate
    ? (
        EVENT.endDate &&
        !sameDay(EVENT.startDate, EVENT.endDate)
          ? formatDate(EVENT.startDate) + " – " +
            formatDate(EVENT.endDate)
          : formatDate(EVENT.startDate)
      )
    : "Schedule coming soon";

  if (!EVENT.groups.some(g => g.id === selectedGroup)) {
    selectedGroup = EVENT.groups.length
      ? EVENT.groups[0].id
      : "";
    localStorage.setItem("ap_run_group", selectedGroup);
  }

  pendingGroup = selectedGroup;

  if (
    selectedEventDay &&
    !EVENT.days.some(d => sameDay(d, selectedEventDay))
  ) {
    selectedEventDay = null;
  }
}

function renderHome() {
  $("homeEventName").textContent = EVENT.name;
  $("homeEventLocation").textContent = EVENT.track;
  $("homeEventDate").textContent = EVENT.date;

  const choices = $("eventDayChoices");

  if (!EVENT.days.length) {
    choices.innerHTML = `
      <div class="notice-card">
        <p>Event dates will appear here when they are added to the event settings.</p>
      </div>`;
    return;
  }

  choices.innerHTML = EVENT.days.map((day, index) => {
    const today = sameDay(day, new Date());
    const past = startOfDay(day) < startOfDay(new Date());
    const sessions = EVENT.sessions.filter(s => sameDay(s.date, day));

    let status = "UPCOMING";
    if (today) status = "TODAY";
    else if (past) status = "COMPLETED";

    return `
      <button class="event-day-card"
        data-day="${dateKey(day)}">

        <span class="event-day-number">
          DAY ${index + 1}
        </span>

        <span class="event-day-name">
          ${escapeHTML(formatDayName(day))}
        </span>

        <span class="event-day-date">
          ${escapeHTML(day.toLocaleDateString([], {
            month: "long",
            day: "numeric"
          }))}
        </span>

        <span class="event-day-footer">
          <span>${sessions.length} SCHEDULED SESSIONS</span>
          <span class="event-day-status">${status}</span>
        </span>

      </button>
    `;
  }).join("");

  choices.querySelectorAll("[data-day]").forEach(button => {
    button.addEventListener("click", () => {
      const day = parseDate(button.dataset.day);
      openEventDay(day);
    });
  });
}

function renderHeader() {
  $("eventName").textContent = EVENT.name;
  $("trackName").textContent = EVENT.track;
  $("eventDate").textContent = selectedEventDay
    ? formatDate(selectedEventDay)
    : EVENT.date;

  $("trackName").classList.toggle("hidden", !EVENT.track);
  $("trackDateDot").classList.toggle("hidden", !EVENT.track);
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
    sameDay(s.date, selectedEventDay) &&
    sessionIncludesGroup(s, selectedGroup)
  );

  $("dailyScheduleHeading").textContent =
    selectedEventDay && sameDay(selectedEventDay, new Date())
      ? "Today's schedule"
      : formatDayName(selectedEventDay) + "'s schedule";

  $("schedulePreview").innerHTML = relevant.map(s => {
    const names = s.group.trim().toUpperCase() === "ALL"
      ? ["ALL"]
      : s.group.split(",").map(g => g.trim()).filter(Boolean);

    const colors = names.map(name =>
      name === "ALL" ? "#a68bd7" : groupInfo(name).color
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
  }).join("") || `
    <div class="notice-card">
      <p>No sessions are currently listed for this group on this day.</p>
    </div>`;
}

function setCountdownDisplay(title, caption, timeLabel, durationLabel, status) {
  $("nextSessionTitle").textContent = title;
  $("countdownCaption").textContent = caption;
  $("nextSessionTimeLabel").textContent = timeLabel;
  $("nextSessionDurationLabel").textContent = durationLabel;
  $("nextSessionTime").textContent = "—";
  $("nextSessionDuration").textContent = "—";
  $("sessionStatus").textContent = status;
  $("progressFill").style.width = "0%";
}

function renderCountdown() {
  if (!selectedEventDay) return;

  const now = new Date();
  const today = startOfDay(now);
  const selected = startOfDay(selectedEventDay);

  if (selected > today) {
    const target = selected;
    const ms = Math.max(0, target - now);
    renderTimer(ms);

    $("countdownHeading").textContent = "UPCOMING EVENT DAY";
    setCountdownDisplay(
      formatDayName(selectedEventDay),
      "UNTIL EVENT DAY",
      "EVENT DATE",
      "RUN GROUP",
      "UPCOMING"
    );
    $("countdown").textContent = formatDuration(ms);
    $("nextSessionTime").textContent =
      selectedEventDay.toLocaleDateString([], {
        month: "short",
        day: "numeric"
      });
    $("nextSessionDuration").textContent = selectedGroup || "—";
    return;
  }

  if (selected < today) {
    $("countdownHeading").textContent = "EVENT DAY";
    setCountdownDisplay(
      "Event day completed",
      "THIS EVENT DAY HAS PASSED",
      "DATE",
      "STATUS",
      "COMPLETE"
    );
    $("countdown").textContent = "00:00:00";
    return;
  }

  const next = EVENT.sessions
    .filter(s =>
      sameDay(s.date, selectedEventDay) &&
      sessionIncludesGroup(s, selectedGroup) &&
      s.start > now
    )
    .sort((a, b) => a.start - b.start)[0];

  $("countdownHeading").textContent = "NEXT SESSION";

  if (!next) {
    const todaysSessions = EVENT.sessions.filter(s =>
      sameDay(s.date, selectedEventDay) &&
      sessionIncludesGroup(s, selectedGroup)
    );

    setCountdownDisplay(
      todaysSessions.length ? "No upcoming sessions" : "No sessions listed",
      todaysSessions.length ? "SCHEDULE COMPLETE" : "WAITING FOR SCHEDULE",
      "START TIME",
      "DURATION",
      todaysSessions.length ? "COMPLETE" : "—"
    );
    $("countdown").textContent = "00:00:00";
    return;
  }

  const ms = Math.max(0, next.start - now);

  $("nextSessionTitle").textContent =
    `${sessionGroupLabel(next)} • ${next.title}`;

  $("countdown").textContent = formatDuration(ms);
  $("countdownCaption").textContent = "UNTIL YOUR SESSION";
  $("nextSessionTimeLabel").textContent = "START TIME";
  $("nextSessionDurationLabel").textContent = "DURATION";
  $("nextSessionTime").textContent = formatTime(next.start);

  const duration = Math.round(
    (next.end - next.start) / 60000
  );

  $("nextSessionDuration").textContent = `${duration} MIN`;
  $("sessionStatus").textContent = "UP NEXT";

  $("progressFill").style.width =
    `${Math.min(100, Math.max(0,
      (1 - ms / (2 * 60 * 60 * 1000)) * 100
    ))}%`;
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const ss = String(totalSeconds % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function renderTimer(ms) {
  $("countdown").textContent = formatDuration(ms);
}

function openEventDay(day) {
  selectedEventDay = startOfDay(day);
  localStorage.setItem("ap_event_day", dateKey(selectedEventDay));

  activeView = "dashboard";
  $("homeView").classList.add("hidden");
  $("dashboardView").classList.remove("hidden");
  $("dashboardNav").classList.remove("hidden");

  renderHeader();
  renderGroup();
  renderSchedule();
  renderCountdown();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function returnHome() {
  activeView = "home";
  $("dashboardView").classList.add("hidden");
  $("homeView").classList.remove("hidden");
  $("dashboardNav").classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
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

  $("groupChoices").querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      pendingGroup = btn.dataset.group;

      $("groupChoices").querySelectorAll("button").forEach(b =>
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
  if (view === "home") {
    returnHome();
  } else if (view === "group") {
    openGroupModal();
  } else if (view === "schedule") {
    $("schedulePreview").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
    showToast("Showing your group's schedule");
  }

  document.querySelectorAll(".nav-item").forEach(b =>
    b.classList.toggle("active", b.dataset.view === view)
  );
}

async function loadSchedule(showMessage = false) {
  try {
    const data = await apiRequest("all");
    processData(data);

    renderHome();

    if (selectedEventDay) {
      renderHeader();
      renderGroup();
      renderSchedule();
      renderCountdown();
    }

    if (showMessage) showToast("Schedule updated");

  } catch (error) {
    console.error("Schedule loading error:", error);
    if (showMessage) showToast("Could not refresh schedule");
  }
}

function init() {
  renderHome();

  $("homeView").classList.remove("hidden");
  $("dashboardView").classList.add("hidden");
  $("dashboardNav").classList.add("hidden");

  loadSchedule(false);

  setInterval(renderCountdown, 1000);
  setInterval(() => loadSchedule(false), 60000);

  $("backToHomeButton").addEventListener("click", returnHome);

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
    localStorage.setItem("ap_run_group", selectedGroup);

    renderGroup();
    renderSchedule();
    renderCountdown();

    closeGroupModal();
    showToast(`${groupInfo(selectedGroup).name} saved on this phone`);
  });

  $("viewScheduleButton").addEventListener(
    "click",
    () => showView("schedule")
  );

  document.querySelectorAll(".nav-item").forEach(b =>
    b.addEventListener("click", () => showView(b.dataset.view))
  );
}

document.addEventListener("DOMContentLoaded", init);
