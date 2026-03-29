const state = {
  roomCode: localStorage.getItem("hostRoomCode") || "",
  playerId: localStorage.getItem("hostPlayerId") || "",
  pollId: null,
  resultsVisible: false,
  finalResults: null
};

const toggleDarkMode = () => {
  const isDark = document.body.getAttribute('data-theme') === 'dark';
  document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
  localStorage.setItem('theme', isDark ? 'light' : 'dark');
};

const setupTheme = () => {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) {
    document.body.setAttribute('data-theme', savedTheme);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.setAttribute('data-theme', 'dark');
  }
};

setupTheme();

const els = {
  hostSetupView: document.getElementById("host-setup-view"),
  hostView: document.getElementById("host-view"),
  resultsView: document.getElementById("results-view"),
  hostForm: document.getElementById("host-form"),
  hostName: document.getElementById("host-name"),
  quizTitle: document.getElementById("quiz-title"),
  addQuestionBtn: document.getElementById("add-question-btn"),
  subjectSelect: document.getElementById("subject-select"),
  questionBuilder: document.getElementById("question-builder"),
  questionValidation: document.getElementById("question-validation"),
  connectionStatus: document.getElementById("connection-status"),
  toast: document.getElementById("toast"),
  hostQuizTitle: document.getElementById("host-quiz-title"),
  hostRoomCode: document.getElementById("host-room-code"),
  hostStatus: document.getElementById("host-status"),
  hostStartBtn: document.getElementById("host-start-btn"),
  hostEndBtn: document.getElementById("host-end-btn"),
  hostQuestionProgress: document.getElementById("host-question-progress"),
  hostQuestionTimer: document.getElementById("host-question-timer"),
  hostQuestionText: document.getElementById("host-question-text"),
  hostOptionsGrid: document.getElementById("host-options-grid"),
  hostPlayerGrid: document.getElementById("host-player-grid"),
  answeredCount: document.getElementById("answered-count"),
  metricLabel: document.getElementById("metric-label"),
  hostLeaderboard: document.getElementById("host-leaderboard"),
  hostPlayerCount: document.getElementById("host-player-count"),
  waitingRoomCount: document.getElementById("waiting-room-count"),
  waitingRoomList: document.getElementById("waiting-room-list"),
  hostMessage: document.getElementById("host-message"),
  shareLink: document.getElementById("share-link"),
  copyLinkBtn: document.getElementById("copy-link-btn"),
  shareLinkBtn: document.getElementById("share-link-btn"),
  shareLinkNote: document.getElementById("share-link-note"),
  joinQrImage: document.getElementById("join-qr-image"),
  resultsTitle: document.getElementById("results-title"),
  resultsSubtitle: document.getElementById("results-subtitle"),
  podiumList: document.getElementById("podium-list"),
  resultsPlayerCount: document.getElementById("results-player-count"),
  resultsLeaderboard: document.getElementById("results-leaderboard"),
  exportCsvBtn: document.getElementById("export-csv-btn"),
  resultsPrimaryBtn: document.getElementById("results-primary-btn"),
  themeToggle: document.getElementById("theme-toggle")
};

if (els.themeToggle) {
  els.themeToggle.addEventListener("click", toggleDarkMode);
}

const subjectQuestionBank = {
  cloud_devops: [
    {
      question: "Which AWS service is best suited for running a long-lived web server?",
      options: ["Amazon EC2", "Amazon S3", "Amazon CloudFront", "Amazon Route 53"],
      correctIndex: 0
    },
    {
      question: "Which GitHub feature automates build and deployment pipelines?",
      options: ["GitHub Actions", "GitHub Discussions", "GitHub Pages", "GitHub Gist"],
      correctIndex: 0
    },
    {
      question: "What does CI primarily help with?",
      options: ["Frequent integration and quick feedback", "Manual deployment", "Database backup only", "DNS management"],
      correctIndex: 0
    },
    {
      question: "Which command is commonly used to restart a Node app with PM2?",
      options: ["pm2 restart app", "npm restart pm2", "git restart", "node --restart"],
      correctIndex: 0
    },
    {
      question: "In DevOps, CD most often means:",
      options: ["Continuous Delivery/Deployment", "Code Debugging", "Cloud Distribution", "Custom Development"],
      correctIndex: 0
    }
  ],
  networking: [
    {
      question: "Which protocol is typically used for secure web traffic?",
      options: ["HTTPS", "FTP", "Telnet", "SMTP"],
      correctIndex: 0
    },
    {
      question: "A router mainly operates at which OSI layer?",
      options: ["Network layer", "Transport layer", "Session layer", "Physical layer"],
      correctIndex: 0
    },
    {
      question: "What does DNS resolve?",
      options: ["Domain names to IP addresses", "Passwords to hashes", "Files to folders", "Ports to processes"],
      correctIndex: 0
    },
    {
      question: "Which command helps test reachability of a host?",
      options: ["ping", "mkdir", "chmod", "scp"],
      correctIndex: 0
    },
    {
      question: "Which port is default for HTTPS?",
      options: ["443", "80", "22", "53"],
      correctIndex: 0
    }
  ],
  web_basics: [
    {
      question: "Which language runs directly in the browser for interactivity?",
      options: ["JavaScript", "SQL", "Bash", "C"],
      correctIndex: 0
    },
    {
      question: "CSS is mainly used for:",
      options: ["Styling and layout", "Database schema", "Server routing", "Version control"],
      correctIndex: 0
    },
    {
      question: "Which HTML element is used for the largest heading by default?",
      options: ["h1", "head", "header", "title"],
      correctIndex: 0
    },
    {
      question: "What does an API usually exchange in modern web apps?",
      options: ["JSON data", "Only images", "Only PDFs", "Compiled binaries"],
      correctIndex: 0
    },
    {
      question: "Which HTTP method is typically used to create a new resource?",
      options: ["POST", "GET", "DELETE", "OPTIONS"],
      correctIndex: 0
    }
  ],
  data_science: [
    {
      question: "Which library is commonly used for tabular data analysis in Python?",
      options: ["pandas", "requests", "flask", "pygame"],
      correctIndex: 0
    },
    {
      question: "What does train-test split help with?",
      options: ["Evaluating model generalization", "Compressing files", "Drawing charts only", "Running shell commands"],
      correctIndex: 0
    },
    {
      question: "Which metric is often used for classification accuracy?",
      options: ["Accuracy score", "Mean pixel value", "CPU usage", "Disk latency"],
      correctIndex: 0
    },
    {
      question: "In machine learning, overfitting means:",
      options: ["Model memorizes training data and performs poorly on new data", "Model trains too fast", "Model uses too little RAM", "Model cannot use CSV files"],
      correctIndex: 0
    },
    {
      question: "Which visualization is suitable for showing distribution of a numeric variable?",
      options: ["Histogram", "Pie chart", "Network graph", "Sankey map"],
      correctIndex: 0
    }
  ]
};

const defaultQuestions = subjectQuestionBank.cloud_devops;

const request = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (_error) {
    throw new Error(
      `API returned non-JSON response (${response.status}). Check backend URL / Netlify redirects.\n${raw.slice(0, 140)}`
    );
  }
  if (!response.ok) {
    throw new Error(
      data?.details ? `${data.error}\n${data.details.join("\n")}` : data?.error || `Request failed (${response.status})`
    );
  }
  return data;
};

const showToast = (message) => {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(showToast.timeoutId);
  showToast.timeoutId = setTimeout(() => els.toast.classList.add("hidden"), 2600);
};

const setView = (view) => {
  els.hostSetupView.classList.toggle("hidden", view !== "setup");
  els.hostView.classList.toggle("hidden", view !== "dashboard");
  els.resultsView.classList.toggle("hidden", view !== "results");
};

const escapeHtml = (value) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const normalizeFileName = (value) =>
  (value || "quiz-results")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "quiz-results";

const asExcelSafeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const downloadExcelResults = () => {
  if (!state.finalResults || !state.finalResults.players?.length) {
    showToast("No final results available to export yet");
    return;
  }

  const now = new Date();
  const generatedAt = now.toLocaleString();
  const title = state.finalResults.quizTitle || "Quiz Results";
  const roomCode = state.finalResults.roomCode || "N/A";
  const playerRows = state.finalResults.players
    .map(
      (player, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${asExcelSafeHtml(player.name)}</td>
          <td>${player.score}</td>
          <td>${asExcelSafeHtml(player.phase === "completed" ? "Finished" : "Playing")}</td>
        </tr>`
    )
    .join("");

  const workbookHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8">
      </head>
      <body>
        <h2>${asExcelSafeHtml(title)}</h2>
        <p>Room Code: ${asExcelSafeHtml(roomCode)}</p>
        <p>Generated At: ${asExcelSafeHtml(generatedAt)}</p>
        <table border="1">
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Score</th>
            <th>Status</th>
          </tr>
          ${playerRows}
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([workbookHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${normalizeFileName(title)}-${roomCode.toLowerCase()}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast("Excel file downloaded");
};

const getQuestionEditors = () => [...els.questionBuilder.querySelectorAll(".question-editor")];

const refreshQuestionEditorNumbers = () => {
  getQuestionEditors().forEach((editor, index) => {
    editor.querySelector("h4").textContent = `Question ${index + 1}`;
  });
};

const createQuestionEditor = (question = {}) => {
  const options = question.options || ["", "", "", ""];
  const wrapper = document.createElement("div");
  wrapper.className = "question-editor";
  wrapper.innerHTML = `
    <div class="question-editor-top">
      <h4>Question 1</h4>
      <button type="button" class="ghost-btn remove-question-btn">Remove</button>
    </div>
    <label>
      Question
      <input type="text" class="question-text-input" maxlength="140" placeholder="Enter the question" value="${escapeHtml(question.question || "")}">
    </label>
    <div class="option-editor-grid">
      <label>Option A<input type="text" class="option-input" maxlength="90" value="${escapeHtml(options[0] || "")}"></label>
      <label>Option B<input type="text" class="option-input" maxlength="90" value="${escapeHtml(options[1] || "")}"></label>
      <label>Option C<input type="text" class="option-input" maxlength="90" value="${escapeHtml(options[2] || "")}"></label>
      <label>Option D<input type="text" class="option-input" maxlength="90" value="${escapeHtml(options[3] || "")}"></label>
    </div>
    <label>
      Correct answer
      <select class="answer-select">
        <option value="0" ${question.correctIndex === 0 ? "selected" : ""}>Option A</option>
        <option value="1" ${question.correctIndex === 1 ? "selected" : ""}>Option B</option>
        <option value="2" ${question.correctIndex === 2 ? "selected" : ""}>Option C</option>
        <option value="3" ${question.correctIndex === 3 ? "selected" : ""}>Option D</option>
      </select>
    </label>
  `;

  wrapper.querySelector(".remove-question-btn").addEventListener("click", () => {
    if (getQuestionEditors().length === 1) {
      showToast("At least one question is required");
      return;
    }
    wrapper.remove();
    refreshQuestionEditorNumbers();
  });

  els.questionBuilder.appendChild(wrapper);
  refreshQuestionEditorNumbers();
};

const resetQuestionBuilder = () => {
  els.questionBuilder.innerHTML = "";
  defaultQuestions.forEach((question) => createQuestionEditor(question));
  els.questionValidation.classList.add("hidden");
  els.questionValidation.innerHTML = "";
};

const loadSubjectPack = (subjectKey) => {
  const pack = subjectQuestionBank[subjectKey] || defaultQuestions;
  els.questionBuilder.innerHTML = "";
  pack.slice(0, 5).forEach((question) => createQuestionEditor(question));
  els.questionValidation.classList.add("hidden");
  els.questionValidation.innerHTML = "";
};

const collectQuestions = () =>
  getQuestionEditors().map((editor) => ({
    editor,
    question: editor.querySelector(".question-text-input").value.trim(),
    options: [...editor.querySelectorAll(".option-input")].map((input) => input.value.trim()),
    correctIndex: Number(editor.querySelector(".answer-select").value)
  }));

const validateQuestions = () => {
  const rows = collectQuestions();
  const errors = [];

  rows.forEach((row, index) => {
    row.editor.classList.remove("invalid");
    if (!row.question) {
      errors.push(`Question ${index + 1}: add question text.`);
      row.editor.classList.add("invalid");
    }
    if (row.options.some((option) => !option)) {
      errors.push(`Question ${index + 1}: fill all 4 options.`);
      row.editor.classList.add("invalid");
    }
  });

  if (errors.length) {
    els.questionValidation.innerHTML = `<p>Please fix these issues before creating the room:</p><ul>${errors.map((error) => `<li>${error}</li>`).join("")}</ul>`;
    els.questionValidation.classList.remove("hidden");
    return { ok: false, questions: [] };
  }

  els.questionValidation.classList.add("hidden");
  els.questionValidation.innerHTML = "";
  return {
    ok: true,
    questions: rows.map(({ question, options, correctIndex }) => ({ question, options, correctIndex }))
  };
};

const getJoinLink = (roomCode) => {
  const url = new URL(window.location.origin + "/join");
  url.searchParams.set("room", roomCode);
  return url.toString();
};

const syncJoinLink = (roomCode) => {
  const joinLink = getJoinLink(roomCode);
  els.shareLink.value = joinLink;
  els.joinQrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(joinLink)}`;
  els.joinQrImage.onerror = () => {
    els.joinQrImage.alt = "QR unavailable right now. Use the join link below.";
  };
  const isLocalOnly = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  els.shareLinkNote.textContent = isLocalOnly
    ? "For phones, open this host page using your laptop IP first, then copy the refreshed join link."
    : "Players can open this dedicated join page directly.";
};

const triggerConfetti = () => {
  if (typeof confetti !== 'undefined') {
    const duration = 4000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#d6ff00', '#3b82f6', '#f97316']
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#d6ff00', '#3b82f6', '#f97316']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    }());
  }
};

const renderLeaderboard = (container, players) => {
  const activePlayers = players.filter((player) => player.role === "player");
  container.innerHTML = activePlayers.length
    ? ""
    : "<p>No players joined yet.</p>";

  activePlayers.forEach((player, index) => {
    const row = document.createElement("div");
    row.className = `leaderboard-item${index === 0 ? " top" : ""}`;
    row.innerHTML = `
      <div>
        <strong>${index + 1}. ${player.name}</strong>
        <span>${player.phase === "completed" ? "Finished" : "Playing"}</span>
      </div>
      <strong>${player.score} pts</strong>
    `;
    container.appendChild(row);
  });
};

const renderWaitingRoom = (players) => {
  const activePlayers = players.filter((player) => player.role === "player");
  els.waitingRoomCount.textContent = `${activePlayers.length} player${activePlayers.length === 1 ? "" : "s"} joined`;
  els.waitingRoomList.innerHTML = activePlayers.length
    ? ""
    : "<p>No players in the lobby yet.</p>";

  activePlayers.forEach((player) => {
    const row = document.createElement("div");
    row.className = "leaderboard-item";
    row.innerHTML = `
      <div>
        <strong>${player.name}</strong>
        <span>${player.phase === "completed" ? "Finished" : "Ready in room"}</span>
      </div>
      <strong>${player.score} pts</strong>
    `;
    els.waitingRoomList.appendChild(row);
  });
};

const renderHostPlayers = (players) => {
  const activePlayers = players.filter((player) => player.role === "player");
  els.hostPlayerGrid.innerHTML = activePlayers.length
    ? ""
    : "<p>No players joined yet. Share the join link and wait for them to enter.</p>";

  activePlayers.forEach((player) => {
    const phaseMap = {
      question: { badgeClass: "badge-pending", badgeText: "Answering", detail: `Q ${player.currentQuestionIndex + 1}/${player.totalQuestions}` },
      feedback: {
        badgeClass: player.lastAnswerCorrect ? "badge-answered" : "badge-pending",
        badgeText: player.lastAnswerState === "wrong" ? "Wrong" : player.lastAnswerState === "correct" ? "Correct" : "Skipped",
        detail: `Next in ${player.timeLeft}s`
      },
      completed: { badgeClass: "badge-answered", badgeText: "Completed", detail: "Finished all questions" },
      waiting: { badgeClass: "badge-pending", badgeText: "Waiting", detail: "Not started yet" }
    };
    const phase = phaseMap[player.phase] || phaseMap.waiting;

    const card = document.createElement("div");
    card.className = "player-progress-card";
    card.innerHTML = `
      <div class="progress-top">
        <div>
          <strong>${player.name}</strong>
          <div class="label">Player</div>
        </div>
        <span class="progress-badge ${phase.badgeClass}">${phase.badgeText}</span>
      </div>
      <div class="progress-stats">
        <span>Score: ${player.score}</span>
        <span>${phase.detail}</span>
      </div>
    `;
    els.hostPlayerGrid.appendChild(card);
  });
};

const renderDashboardSummary = (payload) => {
  els.hostQuestionProgress.textContent = `${payload.stats.completedPlayers} / ${payload.stats.totalPlayers} players finished`;
  els.hostQuestionText.textContent = payload.status === "running"
    ? payload.phase === "awaiting_host_close"
      ? "All current players finished. Session is still open until host ends it."
      : "Players are moving through the quiz independently."
    : "Waiting for players to join before starting.";
  els.hostQuestionTimer.textContent = `${payload.questionCount} Qs`;
  els.hostOptionsGrid.innerHTML = "";

  const summary = document.createElement("div");
  summary.className = "leaderboard-item";
  summary.innerHTML = `
    <div>
      <strong>${payload.questionCount} questions in this room</strong>
      <span>${payload.stats.totalPlayers} players currently in the room</span>
    </div>
    <strong>${payload.stats.completedPlayers} done</strong>
  `;
  els.hostOptionsGrid.appendChild(summary);
};

const renderResults = (payload) => {
  const activePlayers = payload.players.filter((player) => player.role === "player");
  state.finalResults = {
    quizTitle: payload.quizTitle || "Quiz Results",
    roomCode: payload.roomCode,
    players: activePlayers
  };
  els.resultsTitle.textContent = payload.quizTitle || "Quiz Finished";
  els.resultsSubtitle.textContent = activePlayers.length
    ? `${activePlayers[0].name} takes the top spot with ${activePlayers[0].score} points.`
    : payload.message || "The quiz has ended.";
  els.resultsPlayerCount.textContent = `${activePlayers.length} player${activePlayers.length === 1 ? "" : "s"}`;
  els.podiumList.innerHTML = "";

  if (!state.resultsVisible) {
    state.resultsVisible = true;
    if (typeof triggerConfetti === "function") triggerConfetti();
  }

  ["#1", "#2", "#3"].forEach((label, index) => {
    const player = activePlayers[index];
    if (!player) return;
    const card = document.createElement("div");
    const positionClass = index === 0 ? "first" : index === 1 ? "second" : "third";
    card.className = `podium-item ${positionClass}`;
    card.innerHTML = `
      <div class="podium-avatar">👤</div>
      <div class="podium-name">${player.name}</div>
      <div class="podium-rank">${label}</div>
      <div class="podium-score">${player.score} pts</div>
    `;
    els.podiumList.appendChild(card);
  });

  renderLeaderboard(els.resultsLeaderboard, payload.players);
  setView("results");
};

const applyState = (payload) => {
  els.connectionStatus.textContent = "Connected";
  if (payload.status === "completed") {
    renderResults(payload);
    return;
  }

  setView("dashboard");
  els.hostQuizTitle.textContent = payload.quizTitle;
  els.hostRoomCode.textContent = payload.roomCode;
  els.hostStatus.textContent = payload.phase === "awaiting_host_close" ? "awaiting_host_close" : payload.status;
  els.hostMessage.textContent = payload.message || "Session ready.";
  els.answeredCount.textContent = payload.stats.completedPlayers;
  els.metricLabel.textContent = "finished";
  els.hostPlayerCount.textContent = `${payload.stats.totalPlayers} player${payload.stats.totalPlayers === 1 ? "" : "s"}`;
  els.hostStartBtn.disabled = payload.stats.totalPlayers < 1;
  els.hostStartBtn.classList.toggle("hidden", payload.status !== "waiting");
  els.hostEndBtn.disabled = payload.status === "completed";
  syncJoinLink(payload.roomCode);
  renderDashboardSummary(payload);
  renderHostPlayers(payload.players);
  renderLeaderboard(els.hostLeaderboard, payload.players);
  renderWaitingRoom(payload.players);
};

const pollRoom = async () => {
  if (!state.roomCode || !state.playerId) {
    return;
  }
  try {
    const payload = await request(`/api/rooms/${state.roomCode}?playerId=${state.playerId}`);
    applyState(payload);
  } catch (error) {
    clearInterval(state.pollId);
    localStorage.removeItem("hostRoomCode");
    localStorage.removeItem("hostPlayerId");
    els.connectionStatus.textContent = "Disconnected";
    setView("setup");
    showToast(error.message);
  }
};

const beginPolling = () => {
  clearInterval(state.pollId);
  pollRoom();
  state.pollId = setInterval(pollRoom, 1200);
};

els.hostForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const validation = validateQuestions();
  if (!validation.ok) {
    return;
  }

  try {
    const payload = await request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({
        hostName: els.hostName.value.trim(),
        quizTitle: els.quizTitle.value.trim(),
        questions: validation.questions
      })
    });
    state.roomCode = payload.roomCode;
    state.playerId = payload.playerId;
    localStorage.setItem("hostRoomCode", state.roomCode);
    localStorage.setItem("hostPlayerId", state.playerId);
    applyState(payload.state);
    beginPolling();
    showToast(`Room ${payload.roomCode} created`);
  } catch (error) {
    els.questionValidation.innerHTML = `<p>${error.message.replaceAll("\n", "<br>")}</p>`;
    els.questionValidation.classList.remove("hidden");
  }
});

els.hostStartBtn.addEventListener("click", async () => {
  try {
    const payload = await request(`/api/rooms/${state.roomCode}/start`, {
      method: "POST",
      body: JSON.stringify({ playerId: state.playerId })
    });
    applyState(payload);
  } catch (error) {
    showToast(error.message);
  }
});

els.hostEndBtn.addEventListener("click", async () => {
  try {
    const payload = await request(`/api/rooms/${state.roomCode}/end`, {
      method: "POST",
      body: JSON.stringify({ playerId: state.playerId })
    });
    applyState(payload);
  } catch (error) {
    showToast(error.message);
  }
});

els.copyLinkBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.shareLink.value);
    showToast("Join link copied");
  } catch (_error) {
    els.shareLink.select();
    document.execCommand("copy");
    showToast("Join link copied");
  }
});

els.shareLinkBtn.addEventListener("click", async () => {
  const url = els.shareLink.value;
  if (!url) {
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: "Join my QuizCloud room", text: `Join my quiz room: ${state.roomCode}`, url });
      return;
    } catch (_error) {
      // Fallback to clipboard.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast("Join link copied");
  } catch (_error) {
    showToast("Unable to share link");
  }
});

els.exportCsvBtn.addEventListener("click", () => {
  downloadExcelResults();
});

els.resultsPrimaryBtn.addEventListener("click", () => {
  clearInterval(state.pollId);
  state.roomCode = "";
  state.playerId = "";
  state.finalResults = null;
  localStorage.removeItem("hostRoomCode");
  localStorage.removeItem("hostPlayerId");
  els.connectionStatus.textContent = "Ready";
  resetQuestionBuilder();
  els.hostForm.reset();
  setView("setup");
});

els.addQuestionBtn.addEventListener("click", () => createQuestionEditor());
els.subjectSelect.addEventListener("change", () => {
  const selected = els.subjectSelect.value;
  loadSubjectPack(selected);
  showToast("Loaded 5 questions");
});

resetQuestionBuilder();
if (state.roomCode && state.playerId) {
  beginPolling();
} else {
  setView("setup");
}
