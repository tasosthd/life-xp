"use strict";

const STORAGE_KEY = "life-xp-state-v1";
const SETTINGS_KEY = "life-xp-settings-v1";
const CATEGORY_META = {
  career: { label: "Career", icon: "◫" },
  money: { label: "Money", icon: "€" },
  health: { label: "Health", icon: "♥" },
  skills: { label: "Skills", icon: "✦" },
  social: { label: "Social", icon: "◎" },
  discipline: { label: "Discipline", icon: "◆" }
};

const LEVEL_TITLES = [
  "Rookie Builder", "Momentum Maker", "Focused Operator", "Consistency Hunter",
  "Disciplined Creator", "High-Agency Player", "Execution Machine", "Elite Builder",
  "Master of Momentum", "Legend in Progress"
];

const els = {};
let state = loadState();
let settings = loadSettings();
let toastTimer;

function initialState() {
  return {
    entries: [],
    bonusDates: [],
    createdAt: new Date().toISOString()
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.entries)) return initialState();
    return { ...initialState(), ...saved };
  } catch {
    return initialState();
  }
}

function loadSettings() {
  try {
    return { useAI: false, displayName: "You", ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { useAI: false, displayName: "You" };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function cacheElements() {
  [
    "todayLabel", "engineStatus", "resetDemo", "heroLevel", "levelTitle", "levelXpLabel",
    "nextLevelLabel", "levelProgress", "orbitProgress", "orbitPercent", "todayXp", "todayDelta",
    "streakCount", "streakCopy", "composer-card", "dayEntry", "charCount", "privacyNote",
    "analyzeButton", "questTitle", "questDescription", "questState", "questCheck", "skillsList",
    "weekXp", "weekBars", "activityList", "clearHistory", "year", "toast", "settingsModal",
    "openSettings", "closeSettings", "aiToggle", "displayNameInput", "saveSettings", "profileLevel",
    "sideQuestTitle", "sideQuestCopy", "sideQuestProgress", "levelUpOverlay", "levelUpNumber",
    "levelUpTitle", "closeLevelUp", "mobileMenu", "sidebar"
  ].forEach(id => { els[id] = document.getElementById(id); });
}

function start() {
  cacheElements();
  bindEvents();
  render();
  els.year.textContent = new Date().getFullYear();
  const formatter = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" });
  els.todayLabel.textContent = formatter.format(new Date()).toUpperCase();
}

function bindEvents() {
  els.dayEntry.addEventListener("input", () => {
    els.charCount.textContent = `${els.dayEntry.value.length} / 1000`;
  });

  els.dayEntry.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      analyzeEntry();
    }
  });

  els.analyzeButton.addEventListener("click", analyzeEntry);
  els.clearHistory.addEventListener("click", clearHistory);
  els.resetDemo.addEventListener("click", resetAll);
  els.openSettings.addEventListener("click", openSettings);
  els.closeSettings.addEventListener("click", closeSettings);
  els.saveSettings.addEventListener("click", applySettings);
  els.closeLevelUp.addEventListener("click", closeLevelUp);
  els.mobileMenu.addEventListener("click", () => els.sidebar.classList.toggle("open"));

  els.settingsModal.addEventListener("click", event => {
    if (event.target === els.settingsModal) closeSettings();
  });
  els.levelUpOverlay.addEventListener("click", event => {
    if (event.target === els.levelUpOverlay) closeLevelUp();
  });

  document.querySelectorAll(".quick-prompts button").forEach(button => {
    button.addEventListener("click", () => {
      els.dayEntry.value = button.textContent;
      els.dayEntry.dispatchEvent(new Event("input"));
      els.dayEntry.focus();
    });
  });

  document.querySelectorAll("[data-scroll]").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      const target = button.dataset.scroll === "top" ? document.getElementById("top") : document.getElementById(button.dataset.scroll);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      els.sidebar.classList.remove("open");
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSettings();
      closeLevelUp();
    }
  });
}

async function analyzeEntry() {
  const text = els.dayEntry.value.trim();
  if (text.length < 5) {
    showToast("Write at least one real action you completed.", true);
    els.dayEntry.focus();
    return;
  }

  setLoading(true);
  const previousLevel = getLevel(totalXp());

  try {
    let result;
    if (settings.useAI) {
      try {
        result = await analyzeWithAI(text);
      } catch (error) {
        console.warn("AI route unavailable; using local scoring.", error);
        result = analyzeLocally(text);
        showToast("AI was unavailable, so local scoring was used.");
      }
    } else {
      await delay(520);
      result = analyzeLocally(text);
    }

    const now = new Date();
    const dateKey = toDateKey(now);
    const normalizedActivities = normalizeActivities(result.activities, text);
    let awardedBonus = 0;

    if (!state.bonusDates.includes(dateKey)) {
      awardedBonus = 25;
      state.bonusDates.push(dateKey);
    }

    normalizedActivities.forEach(activity => {
      state.entries.unshift({
        id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        title: activity.title,
        category: activity.category,
        xp: activity.xp,
        sourceText: text,
        createdAt: now.toISOString(),
        engine: result.engine || "local"
      });
    });

    if (awardedBonus) {
      state.entries.unshift({
        id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        title: "Daily quest completed",
        category: "discipline",
        xp: awardedBonus,
        sourceText: "First meaningful check-in of the day",
        createdAt: now.toISOString(),
        engine: "system"
      });
    }

    saveState();
    els.dayEntry.value = "";
    els.dayEntry.dispatchEvent(new Event("input"));
    render();

    const gained = normalizedActivities.reduce((sum, item) => sum + item.xp, 0) + awardedBonus;
    showToast(`+${gained} XP earned from ${normalizedActivities.length} action${normalizedActivities.length === 1 ? "" : "s"}.`);

    const newLevel = getLevel(totalXp());
    if (newLevel > previousLevel) openLevelUp(newLevel);
  } catch (error) {
    console.error(error);
    showToast("That entry could not be scored. Try a shorter description.", true);
  } finally {
    setLoading(false);
  }
}

async function analyzeWithAI(text) {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `API request failed (${response.status})`);
  }

  const data = await response.json();
  if (!Array.isArray(data.activities)) throw new Error("Invalid API response");
  return { ...data, engine: "openai" };
}

function analyzeLocally(text) {
  const fragments = text
    .split(/(?:\n+|[.!?;]+|,\s+(?=(?:and\s+)?(?:worked|finished|completed|practised|practiced|studied|walked|ran|trained|exercised|saved|called|helped|cleaned|built|created|edited|read|avoided|woke|slept|ate)))/i)
    .map(part => part.replace(/^\s*(and|then|also)\s+/i, "").trim())
    .filter(part => part.length > 3)
    .slice(0, 6);

  const activities = (fragments.length ? fragments : [text]).map(fragment => {
    const lower = fragment.toLowerCase();
    const category = detectCategory(lower);
    let xp = 20;

    const durationMinutes = detectMinutes(lower);
    if (durationMinutes >= 120) xp += 45;
    else if (durationMinutes >= 60) xp += 30;
    else if (durationMinutes >= 30) xp += 18;
    else if (durationMinutes > 0) xp += 8;

    if (/finished|completed|shipped|delivered|solved|fixed|closed|published|launched/.test(lower)) xp += 22;
    if (/important|hard|difficult|challenging|major|critical|deadline/.test(lower)) xp += 15;
    if (/practis|practic|learn|stud|course|tutorial|read|edit|code|built|created/.test(lower)) xp += 12;
    if (/work|shift|client|customer|job/.test(lower)) xp += 10;
    if (/exercise|gym|walk|run|training|workout|healthy/.test(lower)) xp += 10;
    if (/saved|budget|invest|sold|earned|income/.test(lower)) xp += 12;
    if (/avoided|resisted|discipline|woke up|early|no procrastination/.test(lower)) xp += 10;

    xp = Math.min(100, Math.max(15, Math.round(xp / 5) * 5));
    return { title: cleanTitle(fragment), category, xp };
  });

  return { activities, engine: "local" };
}

function normalizeActivities(activities, sourceText) {
  return activities.slice(0, 6).map((activity, index) => ({
    title: cleanTitle(String(activity.title || `Progress action ${index + 1}`)).slice(0, 90),
    category: CATEGORY_META[activity.category] ? activity.category : detectCategory(`${activity.title || ""} ${sourceText}`.toLowerCase()),
    xp: Math.min(100, Math.max(10, Math.round(Number(activity.xp || 20) / 5) * 5))
  }));
}

function detectCategory(text) {
  const matches = [
    ["health", /gym|workout|exercise|walk|run|health|meal|food|sleep|bike|training|doctor|water/],
    ["money", /money|saved|budget|invest|sold|sale|earned|income|client payment|revenue|expense/],
    ["skills", /learn|practis|practic|stud|course|tutorial|premiere|davinci|edit|code|design|read|book/],
    ["social", /friend|family|called|talked|meeting|date|helped|social|instagram|network/],
    ["discipline", /discipline|avoided|resisted|early|routine|habit|cleaned|organized|planned/],
    ["career", /work|shift|job|client|customer|store|project|task|built|fixed|delivered|finished/]
  ];
  return matches.find(([, regex]) => regex.test(text))?.[0] || "career";
}

function detectMinutes(text) {
  const minuteMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)/);
  if (minuteMatch) return Number(minuteMatch[1]);
  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/);
  if (hourMatch) return Number(hourMatch[1]) * 60;
  return 0;
}

function cleanTitle(text) {
  const cleaned = text
    .replace(/^i\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Completed an action";
}

function render() {
  renderStats();
  renderSkills();
  renderWeek();
  renderActivities();
  renderQuest();
  renderSettingsState();
}

function renderStats() {
  const total = totalXp();
  const level = getLevel(total);
  const levelFloor = xpForLevel(level);
  const levelCeiling = xpForLevel(level + 1);
  const inLevel = total - levelFloor;
  const levelRange = levelCeiling - levelFloor;
  const percent = Math.min(100, Math.round((inLevel / levelRange) * 100));
  const today = xpOnDate(toDateKey(new Date()));
  const streak = calculateStreak();
  const title = getLevelTitle(level);

  els.heroLevel.textContent = String(level).padStart(2, "0");
  els.levelTitle.textContent = title;
  els.levelXpLabel.textContent = `${inLevel} / ${levelRange} XP`;
  els.nextLevelLabel.textContent = `${Math.max(0, levelRange - inLevel)} XP to level up`;
  els.levelProgress.style.width = `${percent}%`;
  els.orbitProgress.style.strokeDashoffset = `${414.69 * (1 - percent / 100)}`;
  els.orbitPercent.textContent = `${percent}%`;
  els.todayXp.textContent = today.toLocaleString();
  els.todayDelta.textContent = today ? `${today >= 100 ? "Strong execution today" : "Momentum is building"}` : "Start with one real win";
  els.streakCount.textContent = streak;
  els.streakCopy.textContent = streak ? (streak >= 7 ? "You are on fire" : "Keep the chain alive") : "Log progress today";
  els.profileLevel.textContent = `Level ${level} · ${title}`;
  const initial = (settings.displayName || "Y").trim().charAt(0).toUpperCase();
  document.querySelector(".avatar").textContent = initial || "Y";
}

function renderSkills() {
  const totals = categoryTotals();
  const max = Math.max(100, ...Object.values(totals));
  els.skillsList.innerHTML = Object.entries(CATEGORY_META)
    .filter(([key]) => key !== "discipline")
    .map(([key, meta]) => {
      const value = totals[key] || 0;
      const percent = Math.max(value ? 5 : 0, Math.round((value / max) * 100));
      return `
        <div class="skill-row">
          <div class="skill-name"><span class="skill-dot"></span>${escapeHtml(meta.label)}</div>
          <div class="skill-track"><span style="width:${percent}%"></span></div>
          <div class="skill-xp">${value} XP</div>
        </div>`;
    }).join("");
}

function renderWeek() {
  const days = getLastSevenDays();
  const values = days.map(day => xpOnDate(day.key));
  const max = Math.max(60, ...values);
  els.weekXp.textContent = `${values.reduce((a, b) => a + b, 0)} XP`;
  els.weekBars.innerHTML = days.map((day, index) => {
    const value = values[index];
    const height = value ? Math.max(10, Math.round((value / max) * 100)) : 4;
    return `
      <div class="week-day" title="${value} XP">
        <div class="day-bar-track"><span class="day-bar ${value ? "active" : ""}" style="height:${height}%"></span></div>
        <small>${day.label}</small>
      </div>`;
  }).join("");
}

function renderActivities() {
  if (!state.entries.length) {
    els.activityList.innerHTML = `
      <div class="empty-state">
        <span>＋</span>
        <h3>Your progress feed is empty</h3>
        <p>Log what you did today. Life XP will break it into actions and award fair XP.</p>
      </div>`;
    return;
  }

  els.activityList.innerHTML = state.entries.slice(0, 30).map(entry => {
    const meta = CATEGORY_META[entry.category] || CATEGORY_META.career;
    const time = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(entry.createdAt));
    return `
      <div class="activity-item">
        <div class="activity-icon">${meta.icon}</div>
        <div class="activity-main">
          <strong title="${escapeHtml(entry.title)}">${escapeHtml(entry.title)}</strong>
          <small>${escapeHtml(meta.label)} · ${escapeHtml(time)} · ${escapeHtml(entry.engine || "local")}</small>
        </div>
        <div class="activity-reward">
          <strong>+${entry.xp} XP</strong>
          <button class="delete-activity" data-delete-id="${entry.id}" title="Delete entry" aria-label="Delete entry">×</button>
        </div>
      </div>`;
  }).join("");

  els.activityList.querySelectorAll("[data-delete-id]").forEach(button => {
    button.addEventListener("click", () => deleteEntry(button.dataset.deleteId));
  });
}

function renderQuest() {
  const dateKey = toDateKey(new Date());
  const complete = state.bonusDates.includes(dateKey);
  els.questTitle.textContent = complete ? "Momentum secured" : "Create momentum";
  els.questDescription.textContent = complete
    ? "You logged a meaningful action today. Keep stacking wins."
    : "Log at least one meaningful action before the day ends.";
  els.questState.textContent = complete ? "1 / 1 completed" : "0 / 1 completed";
  els.questCheck.textContent = complete ? "●" : "○";
  els.sideQuestTitle.textContent = complete ? "Daily quest complete" : "Log your first win";
  els.sideQuestCopy.textContent = complete ? "Anything else you complete today adds more XP." : "Describe one useful thing you completed today.";
  els.sideQuestProgress.style.width = complete ? "100%" : "0%";
}

function renderSettingsState() {
  els.aiToggle.checked = Boolean(settings.useAI);
  els.displayNameInput.value = settings.displayName || "You";
  els.engineStatus.innerHTML = settings.useAI ? "<i></i> OpenAI + fallback" : "<i></i> Local engine";
  els.privacyNote.textContent = settings.useAI ? "Sent securely for analysis" : "Stored on this device";
}

function totalXp() {
  return state.entries.reduce((sum, entry) => sum + Number(entry.xp || 0), 0);
}

function xpForLevel(level) {
  return Math.round(100 * (Math.pow(level - 1, 1.55)));
}

function getLevel(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1) && level < 99) level += 1;
  return level;
}

function getLevelTitle(level) {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2))];
}

function categoryTotals() {
  return state.entries.reduce((acc, entry) => {
    acc[entry.category] = (acc[entry.category] || 0) + Number(entry.xp || 0);
    return acc;
  }, {});
}

function xpOnDate(dateKey) {
  return state.entries.reduce((sum, entry) => toDateKey(new Date(entry.createdAt)) === dateKey ? sum + Number(entry.xp || 0) : sum, 0);
}

function calculateStreak() {
  const activeDays = new Set(state.entries.map(entry => toDateKey(new Date(entry.createdAt))));
  let cursor = new Date();
  if (!activeDays.has(toDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (activeDays.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function getLastSevenDays() {
  const formatter = new Intl.DateTimeFormat("en", { weekday: "short" });
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return { key: toDateKey(date), label: formatter.format(date).slice(0, 2).toUpperCase() };
  });
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function deleteEntry(id) {
  state.entries = state.entries.filter(entry => entry.id !== id);
  saveState();
  render();
  showToast("Activity removed.");
}

function clearHistory() {
  if (!state.entries.length) return;
  if (!confirm("Clear every XP entry? This cannot be undone.")) return;
  state.entries = [];
  state.bonusDates = [];
  saveState();
  render();
  showToast("History cleared.");
}

function resetAll() {
  if (!confirm("Reset Life XP and delete all local progress?")) return;
  state = initialState();
  saveState();
  render();
  showToast("Life XP has been reset.");
}

function openSettings() {
  renderSettingsState();
  els.settingsModal.classList.add("open");
  els.settingsModal.setAttribute("aria-hidden", "false");
}

function closeSettings() {
  els.settingsModal.classList.remove("open");
  els.settingsModal.setAttribute("aria-hidden", "true");
}

function applySettings() {
  settings.useAI = els.aiToggle.checked;
  settings.displayName = els.displayNameInput.value.trim() || "You";
  saveSettings();
  render();
  closeSettings();
  showToast(settings.useAI ? "OpenAI scoring enabled with local fallback." : "Local scoring enabled.");
}

function openLevelUp(level) {
  els.levelUpNumber.textContent = level;
  els.levelUpTitle.textContent = getLevelTitle(level);
  els.levelUpOverlay.classList.add("open");
  els.levelUpOverlay.setAttribute("aria-hidden", "false");
  launchConfetti();
}

function closeLevelUp() {
  els.levelUpOverlay.classList.remove("open");
  els.levelUpOverlay.setAttribute("aria-hidden", "true");
}

function launchConfetti() {
  for (let i = 0; i < 42; i += 1) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    const angle = (Math.PI * 2 * i) / 42;
    const distance = 130 + Math.random() * 260;
    piece.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
    piece.style.setProperty("--y", `${Math.sin(angle) * distance + 120}px`);
    piece.style.setProperty("--r", `${Math.random() * 720 - 360}deg`);
    piece.style.animationDelay = `${Math.random() * .14}s`;
    piece.style.background = i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#e8853a" : "#65d6a6";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 1700);
  }
}

function setLoading(isLoading) {
  els.analyzeButton.disabled = isLoading;
  els.analyzeButton.classList.toggle("loading", isLoading);
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.toggle("error", isError);
  els.toast.classList.add("show");
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 3300);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

document.addEventListener("DOMContentLoaded", start);
