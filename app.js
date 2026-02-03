const STORAGE_KEY = "breathflow.sessions";
const settingsForm = document.getElementById("settingsForm");
const startButton = document.getElementById("startSession");
const bubble = document.getElementById("breathingBubble");
const bubbleText = document.getElementById("bubbleText");
const breathsRemaining = document.getElementById("breathsRemaining");
const retentionTimer = document.getElementById("retentionTimer");
const resetTimer = document.getElementById("resetTimer");
const roundLabel = document.getElementById("roundLabel");
const phaseLabel = document.getElementById("phaseLabel");
const endRetentionButton = document.getElementById("endRetention");
const skipResetButton = document.getElementById("skipReset");
const historyList = document.getElementById("historyList");
const bestRetention = document.getElementById("bestRetention");
const sessionsToday = document.getElementById("sessionsToday");
const dailyStreak = document.getElementById("dailyStreak");
const badgeList = document.getElementById("badgeList");
const sessionSummary = document.getElementById("sessionSummary");
const totalPoints = document.getElementById("totalPoints");
const levelBadge = document.getElementById("levelBadge");
const calendarGrid = document.getElementById("calendarGrid");
const calendarLabel = document.getElementById("calendarLabel");
const prevMonthButton = document.getElementById("prevMonth");
const nextMonthButton = document.getElementById("nextMonth");

const state = {
  sessions: [],
  current: null,
  timers: [],
  calendarMonth: new Date(),
};

const pad = (value) => String(value).padStart(2, "0");
const formatTime = (totalSeconds) => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad(minutes)}:${pad(seconds)}`;
};

const formatLongDate = (value) =>
  new Date(value).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const clearTimers = () => {
  state.timers.forEach((timer) => clearInterval(timer));
  state.timers = [];
};

const loadSessions = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    state.sessions = [];
    return;
  }
  try {
    state.sessions = JSON.parse(raw);
  } catch (error) {
    state.sessions = [];
  }
};

const saveSessions = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sessions));
};

const getSettings = () => {
  const formData = new FormData(settingsForm);
  return {
    breaths: Number(formData.get("breaths")) || 30,
    breathSeconds: Number(formData.get("breathSeconds")) || 6,
    rounds: Number(formData.get("rounds")) || 3,
    intro: Number(formData.get("intro")) || 0,
  };
};

const updateLivePanel = () => {
  if (!state.current) {
    roundLabel.textContent = "Round 0 / 0";
    phaseLabel.textContent = "Idle";
    breathsRemaining.textContent = "0";
    retentionTimer.textContent = "00:00";
    resetTimer.textContent = "00:15";
    bubbleText.textContent = "Ready";
    bubble.classList.remove("inhale", "exhale");
    endRetentionButton.disabled = true;
    skipResetButton.disabled = true;
    return;
  }
  roundLabel.textContent = `Round ${state.current.round} / ${state.current.rounds}`;
  phaseLabel.textContent = state.current.phaseLabel;
  breathsRemaining.textContent = String(state.current.breathsRemaining ?? 0);
  retentionTimer.textContent = formatTime(state.current.retentionSeconds ?? 0);
  resetTimer.textContent = formatTime(state.current.resetRemaining ?? 15);
};

const setBubblePhase = (phase) => {
  bubble.classList.remove("inhale", "exhale");
  if (phase === "inhale") {
    bubble.classList.add("inhale");
    bubbleText.textContent = "Inhale";
  } else if (phase === "exhale") {
    bubble.classList.add("exhale");
    bubbleText.textContent = "Exhale";
  } else if (phase === "retention") {
    bubbleText.textContent = "Hold";
  } else if (phase === "reset") {
    bubbleText.textContent = "Reset inhale";
  } else {
    bubbleText.textContent = "Ready";
  }
};

const startSession = () => {
  const settings = getSettings();
  clearTimers();
  state.current = {
    settings,
    round: 1,
    rounds: settings.rounds,
    breathsRemaining: settings.breaths,
    phaseLabel: "Intro",
    retentionSeconds: 0,
    resetRemaining: 15,
    retentionTimes: [],
    startedAt: new Date().toISOString(),
  };
  startButton.disabled = true;
  runIntro();
};

const runIntro = () => {
  if (!state.current) return;
  const introSeconds = Math.max(state.current.settings.intro, 0);
  if (introSeconds === 0) {
    runBreathingCycle();
    return;
  }
  setBubblePhase("inhale");
  bubbleText.textContent = "Prepare";
  state.current.phaseLabel = "Prepare";
  updateLivePanel();
  let remaining = introSeconds;
  const timer = setInterval(() => {
    remaining -= 1;
    bubbleText.textContent = `Start in ${remaining}`;
    if (remaining <= 0) {
      clearInterval(timer);
      runBreathingCycle();
    }
  }, 1000);
  state.timers.push(timer);
};

const runBreathingCycle = () => {
  if (!state.current) return;
  state.current.phaseLabel = "Breathing";
  state.current.breathsRemaining = state.current.settings.breaths;
  updateLivePanel();

  let inhale = true;
  const cycleDuration = Math.max(state.current.settings.breathSeconds, 2) * 1000;
  setBubblePhase("inhale");

  const timer = setInterval(() => {
    if (!state.current) return;
    inhale = !inhale;
    setBubblePhase(inhale ? "inhale" : "exhale");
    if (inhale) {
      state.current.breathsRemaining -= 1;
      updateLivePanel();
      if (state.current.breathsRemaining <= 0) {
        clearInterval(timer);
        runRetention();
      }
    }
  }, cycleDuration / 2);

  state.timers.push(timer);
};

const runRetention = () => {
  if (!state.current) return;
  setBubblePhase("retention");
  state.current.phaseLabel = "Retention";
  state.current.retentionSeconds = 0;
  updateLivePanel();
  endRetentionButton.disabled = false;
  skipResetButton.disabled = true;

  const timer = setInterval(() => {
    if (!state.current) return;
    state.current.retentionSeconds += 1;
    updateLivePanel();
  }, 1000);

  state.timers.push(timer);
};

const runReset = () => {
  if (!state.current) return;
  setBubblePhase("reset");
  state.current.phaseLabel = "Reset inhale";
  state.current.resetRemaining = 15;
  updateLivePanel();
  endRetentionButton.disabled = true;
  skipResetButton.disabled = false;

  const timer = setInterval(() => {
    if (!state.current) return;
    state.current.resetRemaining -= 1;
    updateLivePanel();
    if (state.current.resetRemaining <= 0) {
      clearInterval(timer);
      skipResetButton.disabled = true;
      startNextRound();
    }
  }, 1000);

  state.timers.push(timer);
};

const startNextRound = () => {
  if (!state.current) return;
  if (state.current.round >= state.current.rounds) {
    finalizeSession();
    return;
  }
  state.current.round += 1;
  runBreathingCycle();
};

const finalizeSession = () => {
  if (!state.current) return;
  const finishedAt = new Date().toISOString();
  const retentionTimes = [...state.current.retentionTimes];
  const totalRetention = retentionTimes.reduce((sum, value) => sum + value, 0);
  const points = retentionTimes.reduce((sum, value) => sum + value, 0) +
    state.current.rounds * 10;

  state.sessions.unshift({
    id: `${state.current.startedAt}-${Math.random().toString(16).slice(2)}`,
    startedAt: state.current.startedAt,
    finishedAt,
    rounds: state.current.rounds,
    breaths: state.current.settings.breaths,
    breathSeconds: state.current.settings.breathSeconds,
    retentionTimes,
    totalRetention,
    points,
  });

  saveSessions();
  clearTimers();
  state.current = null;
  startButton.disabled = false;
  endRetentionButton.disabled = true;
  skipResetButton.disabled = true;
  setBubblePhase("idle");
  updateLivePanel();
  renderStats();
};

const endRetention = () => {
  if (!state.current) return;
  clearTimers();
  state.current.retentionTimes.push(state.current.retentionSeconds);
  runReset();
};

const handleDoubleTap = () => {
  let lastTap = 0;
  document.addEventListener("touchend", (event) => {
    const now = Date.now();
    if (now - lastTap < 300) {
      event.preventDefault();
      if (state.current && state.current.phaseLabel === "Retention") {
        endRetention();
      }
    }
    lastTap = now;
  });
};

const computeStreak = (sessions) => {
  if (sessions.length === 0) return 0;
  const dates = sessions
    .map((session) => new Date(session.startedAt))
    .map((date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()))
    .sort((a, b) => b - a);
  let streak = 1;
  for (let i = 1; i < dates.length; i += 1) {
    const diff = (dates[i - 1] - dates[i]) / (1000 * 60 * 60 * 24);
    if (diff === 0) continue;
    if (diff === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
};

const renderStats = () => {
  if (state.sessions.length === 0) {
    historyList.innerHTML = "";
    bestRetention.textContent = "00:00";
    sessionsToday.textContent = "0";
    dailyStreak.textContent = "0 days";
    badgeList.textContent = "Newcomer";
    totalPoints.textContent = "0";
    levelBadge.textContent = "Level 1";
    sessionSummary.textContent = "No sessions yet. Start a session to log your first round.";
    renderCalendar();
    return;
  }

  const totalPointsValue = state.sessions.reduce((sum, session) => sum + session.points, 0);
  totalPoints.textContent = String(totalPointsValue);
  levelBadge.textContent = `Level ${Math.max(1, Math.floor(totalPointsValue / 250) + 1)}`;

  const allRetention = state.sessions.flatMap((session) => session.retentionTimes);
  bestRetention.textContent = formatTime(Math.max(...allRetention));

  const today = new Date();
  const todayKey = today.toDateString();
  const todayCount = state.sessions.filter(
    (session) => new Date(session.startedAt).toDateString() === todayKey
  ).length;
  sessionsToday.textContent = String(todayCount);
  dailyStreak.textContent = `${computeStreak(state.sessions)} days`;

  const badges = [];
  if (bestRetention.textContent !== "00:00") badges.push("First hold");
  if (totalPointsValue >= 300) badges.push("Mindful");
  if (totalPointsValue >= 600) badges.push("Deep diver");
  if (computeStreak(state.sessions) >= 7) badges.push("7-day streak");
  badgeList.textContent = badges.length ? badges.join(" · ") : "Newcomer";

  const latest = state.sessions[0];
  sessionSummary.textContent = `Last session: ${latest.rounds} rounds, ${latest.totalRetention}s total retention.`;

  historyList.innerHTML = "";
  state.sessions.slice(0, 6).forEach((session) => {
    const item = document.createElement("li");
    item.textContent = `${formatLongDate(session.startedAt)} — ${session.rounds} rounds · ${session.retentionTimes
      .map((value) => formatTime(value))
      .join(" / ")}`;
    historyList.appendChild(item);
  });

  renderCalendar();
};

const renderCalendar = () => {
  const month = state.calendarMonth.getMonth();
  const year = state.calendarMonth.getFullYear();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const startWeekday = start.getDay();
  const daysInMonth = end.getDate();

  calendarLabel.textContent = start.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  calendarGrid.innerHTML = "";

  const sessionsByDay = state.sessions.reduce((acc, session) => {
    const date = new Date(session.startedAt);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  for (let i = 0; i < startWeekday; i += 1) {
    const blank = document.createElement("div");
    calendarGrid.appendChild(blank);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const cell = document.createElement("div");
    cell.classList.add("calendar__day");
    const key = `${year}-${month}-${day}`;
    const count = sessionsByDay[key] || 0;
    if (count >= 5) cell.classList.add("strong");
    else if (count >= 3) cell.classList.add("medium");
    else if (count >= 1) cell.classList.add("light");

    cell.innerHTML = `<strong>${day}</strong>${count ? `${count} sessions` : ""}`;
    calendarGrid.appendChild(cell);
  }
};

startButton.addEventListener("click", startSession);
endRetentionButton.addEventListener("click", endRetention);
skipResetButton.addEventListener("click", startNextRound);
prevMonthButton.addEventListener("click", () => {
  state.calendarMonth = new Date(
    state.calendarMonth.getFullYear(),
    state.calendarMonth.getMonth() - 1,
    1
  );
  renderCalendar();
});
nextMonthButton.addEventListener("click", () => {
  state.calendarMonth = new Date(
    state.calendarMonth.getFullYear(),
    state.calendarMonth.getMonth() + 1,
    1
  );
  renderCalendar();
});

handleDoubleTap();
loadSessions();
renderStats();
updateLivePanel();
