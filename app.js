const EVENT = {
  name: "Auto Paradise Track Day",
  track: "Track location to be confirmed",
  date: "Sample event schedule",
  groups: [
    { id: "A", name: "Group A", level: "Advanced", color: "#ff3548" },
    { id: "B", name: "Group B", level: "Intermediate", color: "#55d6e8" },
    { id: "C", name: "Group C", level: "Novice", color: "#e5b45b" }
  ],
  // Demonstration data only. Replace with the real event schedule later.
  sessions: [
    { id: 1, group: "A", title: "Session 1", start: "08:30", end: "08:50", type: "Track session" },
    { id: 2, group: "B", title: "Session 1", start: "08:55", end: "09:15", type: "Track session" },
    { id: 3, group: "C", title: "Session 1", start: "09:20", end: "09:40", type: "Track session" },
    { id: 4, group: "A", title: "Session 2", start: "09:45", end: "10:05", type: "Track session" },
    { id: 5, group: "B", title: "Session 2", start: "10:10", end: "10:30", type: "Track session" },
    { id: 6, group: "C", title: "Session 2", start: "10:35", end: "10:55", type: "Track session" },
    { id: 7, group: "ALL", title: "Lunch break", start: "12:00", end: "13:00", type: "Event activity" },
    { id: 8, group: "A", title: "Session 3", start: "13:00", end: "13:20", type: "Track session" },
    { id: 9, group: "B", title: "Session 3", start: "13:25", end: "13:45", type: "Track session" },
    { id: 10, group: "C", title: "Session 3", start: "13:50", end: "14:10", type: "Track session" }
  ]
};

const $ = (id) => document.getElementById(id);
let selectedGroup = localStorage.getItem("ap_run_group") || "B";
let pendingGroup = selectedGroup;
let activeView = "home";
let countdownTimer;

function groupInfo(id) { return EVENT.groups.find(g => g.id === id) || EVENT.groups[1]; }
// Keep the demonstration schedule usable at any time of day:
 // if today's sample sessions have all passed, show the same sample day tomorrow.
const lastSampleEnd = EVENT.sessions.map(s => s.end).sort().at(-1);
const [lastH, lastM] = lastSampleEnd.split(":").map(Number);
const demoAnchor = new Date();
demoAnchor.setHours(lastH, lastM, 0, 0);
if (new Date() > demoAnchor) demoAnchor.setDate(demoAnchor.getDate() + 1);

function dateAt(time) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(demoAnchor);
  d.setHours(h, m, 0, 0);
  return d;
}
function formatTime(time) {
  return dateAt(time).toLocaleTimeString([], {hour:"numeric", minute:"2-digit"});
}
function getUpcoming(group) {
  const now = new Date();
  return EVENT.sessions
    .filter(s => (s.group === group || s.group === "ALL") && dateAt(s.start) > now)
    .sort((a,b) => dateAt(a.start)-dateAt(b.start))[0] || null;
}
function renderHeader() {
  $("eventName").textContent = EVENT.name;
  $("trackName").textContent = EVENT.track;
  $("eventDate").textContent = EVENT.date;
}
function renderGroup() {
  const g = groupInfo(selectedGroup);
  $("selectedGroupName").textContent = g.name;
  $("selectedGroupLevel").textContent = g.level;
}
function renderSchedule() {
  const relevant = EVENT.sessions.filter(s => s.group === selectedGroup || s.group === "ALL");
  $("schedulePreview").innerHTML = relevant.map(s => {
    const g = s.group === "ALL" ? {color:"#a68bd7",name:"ALL GROUPS"} : groupInfo(s.group);
    return `<div class="schedule-row" style="--group-color:${g.color}">
      <div class="schedule-time">${formatTime(s.start)}</div><div class="schedule-bar"></div>
      <div><div class="schedule-title">${s.title}</div><div class="schedule-sub">${s.type} · ${formatTime(s.start)}–${formatTime(s.end)}</div></div>
      <div class="group-chip">${s.group === "ALL" ? "ALL" : g.name.toUpperCase()}</div>
    </div>`;
  }).join("") || `<div class="notice-card"><p>No sessions are currently listed for this group.</p></div>`;
}
function renderCountdown() {
  const next = getUpcoming(selectedGroup);
  if (!next) {
    $("nextSessionTitle").textContent = "No upcoming sessions";
    $("countdown").textContent = "00:00:00";
    $("countdownCaption").textContent = "SCHEDULE COMPLETE";
    $("nextSessionTime").textContent = "—";
    $("nextSessionDuration").textContent = "—";
    $("sessionStatus").textContent = "COMPLETE";
    $("progressFill").style.width = "100%";
    return;
  }
  const start = dateAt(next.start);
  const ms = Math.max(0, start - new Date());
  const totalSeconds = Math.floor(ms / 1000);
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2,"0");
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2,"0");
  const ss = String(totalSeconds % 60).padStart(2,"0");
  $("nextSessionTitle").textContent = `${next.group === "ALL" ? "All groups" : groupInfo(next.group).name} • ${next.title}`;
  $("countdown").textContent = `${hh}:${mm}:${ss}`;
  $("countdownCaption").textContent = "UNTIL YOUR SESSION";
  $("nextSessionTime").textContent = formatTime(next.start);
  const duration = Math.round((dateAt(next.end) - start) / 60000);
  $("nextSessionDuration").textContent = `${duration} MIN`;
  $("sessionStatus").textContent = "UP NEXT";
  $("progressFill").style.width = `${Math.min(100, Math.max(0, (1 - ms / (2*60*60*1000)) * 100))}%`;
}
function openGroupModal() {
  pendingGroup = selectedGroup;
  $("groupChoices").innerHTML = EVENT.groups.map(g => `
    <button class="group-choice ${g.id === pendingGroup ? "selected" : ""}" data-group="${g.id}">
      <strong>${g.name}</strong><span>${g.level}</span>
    </button>`).join("");
  $("groupChoices").querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => {
    pendingGroup = btn.dataset.group;
    $("groupChoices").querySelectorAll("button").forEach(b => b.classList.toggle("selected", b.dataset.group === pendingGroup));
  }));
  $("groupModal").classList.remove("hidden");
}
function closeGroupModal() { $("groupModal").classList.add("hidden"); }
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2200);
}
function showView(view) {
  activeView = view;
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "group") openGroupModal();
  else if (view === "schedule") {
    $("schedulePreview").scrollIntoView({behavior:"smooth",block:"start"});
    showToast("Showing your group's schedule");
  } else window.scrollTo({top:0,behavior:"smooth"});
}
function init() {
  renderHeader(); renderGroup(); renderSchedule(); renderCountdown();
  countdownTimer = setInterval(renderCountdown, 1000);
  $("changeGroupButton").addEventListener("click", openGroupModal);
  $("closeModal").addEventListener("click", closeGroupModal);
  $("saveGroupButton").addEventListener("click", () => {
    selectedGroup = pendingGroup;
    localStorage.setItem("ap_run_group", selectedGroup);
    renderGroup(); renderSchedule(); renderCountdown(); closeGroupModal();
    showToast(`${groupInfo(selectedGroup).name} saved on this phone`);
  });
  $("viewScheduleButton").addEventListener("click", () => showView("schedule"));
  document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
}
document.addEventListener("DOMContentLoaded", init);
