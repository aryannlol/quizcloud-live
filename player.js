const state = {
  roomCode: localStorage.getItem("playerRoomCode") || "",
  playerId: localStorage.getItem("playerPlayerId") || "",
  pollId: null,
  countdownId: null,
  scanStream: null,
  scanLoopId: null,
  barcodeDetector: null
};

const roomFromQuery = new URLSearchParams(window.location.search).get("room");

if (roomFromQuery && state.roomCode && state.roomCode.toUpperCase() !== roomFromQuery.toUpperCase()) {
  // Shared link points to a different room than stale local storage state.
  localStorage.removeItem("playerRoomCode");
  localStorage.removeItem("playerPlayerId");
  state.roomCode = "";
  state.playerId = "";
}

const els = {
  joinView: document.getElementById("join-view"),
  playerView: document.getElementById("player-view"),
  resultsView: document.getElementById("results-view"),
  joinForm: document.getElementById("join-form"),
  playerName: document.getElementById("player-name"),
  roomCodeInput: document.getElementById("room-code"),
  joinLinkBanner: document.getElementById("join-link-banner"),
  scanQrBtn: document.getElementById("scan-qr-btn"),
  stopScanBtn: document.getElementById("stop-scan-btn"),
  scannerPanel: document.getElementById("scanner-panel"),
  scannerVideo: document.getElementById("scanner-video"),
  scannerHint: document.getElementById("scanner-hint"),
  connectionStatus: document.getElementById("connection-status"),
  toast: document.getElementById("toast"),
  playerRoomCode: document.getElementById("player-room-code"),
  playerScore: document.getElementById("player-score"),
  playerQuestionProgress: document.getElementById("player-question-progress"),
  playerStatus: document.getElementById("player-status"),
  playerQuestionTimer: document.getElementById("player-question-timer"),
  playerQuestionText: document.getElementById("player-question-text"),
  playerOptionsGrid: document.getElementById("player-options-grid"),
  playerFeedback: document.getElementById("player-feedback"),
  resultsTitle: document.getElementById("results-title"),
  resultsSubtitle: document.getElementById("results-subtitle"),
  podiumList: document.getElementById("podium-list"),
  resultsPlayerCount: document.getElementById("results-player-count"),
  resultsLeaderboard: document.getElementById("results-leaderboard"),
  resultsPrimaryBtn: document.getElementById("results-primary-btn")
};

const request = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
};

const showToast = (message) => {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(showToast.timeoutId);
  showToast.timeoutId = setTimeout(() => els.toast.classList.add("hidden"), 2600);
};

const stopScanner = () => {
  cancelAnimationFrame(state.scanLoopId);
  state.scanLoopId = null;

  if (state.scanStream) {
    state.scanStream.getTracks().forEach((track) => track.stop());
  }
  state.scanStream = null;
  els.scannerVideo.srcObject = null;
  els.scannerPanel.classList.add("hidden");
};

const extractRoomCode = (rawText) => {
  if (!rawText) {
    return "";
  }

  const trimmed = rawText.trim();
  try {
    const url = new URL(trimmed);
    const fromQuery = (url.searchParams.get("room") || "").toUpperCase();
    if (fromQuery) {
      return fromQuery;
    }
  } catch (_error) {
    // Not a URL; continue to plain-code parsing.
  }

  const plain = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return plain.length >= 6 ? plain.slice(0, 6) : "";
};

const scanFrame = async () => {
  if (!state.barcodeDetector || !state.scanStream) {
    return;
  }

  try {
    const codes = await state.barcodeDetector.detect(els.scannerVideo);
    if (codes.length) {
      const roomCode = extractRoomCode(codes[0].rawValue || "");
      if (roomCode) {
        els.roomCodeInput.value = roomCode;
        stopScanner();
        showToast(`Room code ${roomCode} detected`);
        return;
      }
    }
  } catch (_error) {
    // Keep scanning; intermittent detect errors can happen while camera initializes.
  }

  state.scanLoopId = requestAnimationFrame(scanFrame);
};

const startScanner = async () => {
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) {
    showToast("QR scan is not supported here. Use the shared join link or type room code.");
    return;
  }

  try {
    state.barcodeDetector = new BarcodeDetector({ formats: ["qr_code"] });
  } catch (_error) {
    showToast("QR detector is not available on this browser.");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    state.scanStream = stream;
    els.scannerVideo.srcObject = stream;
    els.scannerPanel.classList.remove("hidden");
    els.scannerHint.textContent = "Point your camera at the room QR code.";
    await els.scannerVideo.play();
    state.scanLoopId = requestAnimationFrame(scanFrame);
  } catch (_error) {
    showToast("Unable to access camera. Allow permission and try again.");
  }
};

const setView = (view) => {
  els.joinView.classList.toggle("hidden", view !== "join");
  els.playerView.classList.toggle("hidden", view !== "player");
  els.resultsView.classList.toggle("hidden", view !== "results");
};

const stopCountdown = () => {
  clearInterval(state.countdownId);
  state.countdownId = null;
};

const renderCountdown = (question) => {
  stopCountdown();
  let timeLeft = question.timeLeft ?? 0;
  els.playerQuestionTimer.textContent = `${timeLeft}s`;
  state.countdownId = setInterval(() => {
    timeLeft -= 1;
    els.playerQuestionTimer.textContent = `${Math.max(timeLeft, 0)}s`;
    if (timeLeft <= 0) {
      stopCountdown();
    }
  }, 1000);
};

const renderLeaderboard = (container, players) => {
  const activePlayers = players.filter((player) => player.role === "player");
  container.innerHTML = activePlayers.length ? "" : "<p>No players joined yet.</p>";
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

const renderResults = (payload) => {
  const players = payload.players.filter((player) => player.role === "player");
  els.resultsTitle.textContent = payload.quizTitle || "Quiz Finished";
  els.resultsSubtitle.textContent = players.length
    ? `${players[0].name} takes the top spot with ${players[0].score} points.`
    : payload.message || "The quiz has ended.";
  els.resultsPlayerCount.textContent = `${players.length} player${players.length === 1 ? "" : "s"}`;
  els.podiumList.innerHTML = "";

  ["1st Place", "2nd Place", "3rd Place"].forEach((label, index) => {
    const player = players[index];
    if (!player) {
      return;
    }
    const card = document.createElement("div");
    card.className = `podium-item${index === 0 ? " first" : ""}`;
    card.innerHTML = `
      <div>
        <div class="podium-rank">${label}</div>
        <strong>${player.name}</strong>
      </div>
      <div class="podium-score">${player.score} pts</div>
    `;
    els.podiumList.appendChild(card);
  });

  renderLeaderboard(els.resultsLeaderboard, payload.players);
  setView("results");
};

const renderPlayerState = (payload) => {
  const question = payload.question;
  const currentPlayer = payload.currentPlayer;
  els.playerRoomCode.textContent = payload.roomCode || "------";
  els.playerScore.textContent = `${currentPlayer ? currentPlayer.score : 0} pts`;

  if (!question) {
    const done = currentPlayer && currentPlayer.phase === "completed";
    els.playerQuestionProgress.textContent = done ? "Finished" : "0 / 0";
    els.playerQuestionTimer.textContent = "0s";
    els.playerStatus.textContent = done ? "You finished your quiz" : payload.message || "Waiting for the host to start.";
    els.playerQuestionText.textContent = done ? "Great job. Waiting for the room to wrap up." : "Joined room successfully.";
    els.playerOptionsGrid.innerHTML = "";
    els.playerFeedback.textContent = done
      ? "Your quiz is done. Room stays live until host closes it, so late joiners can still play."
      : "The host has not started the quiz yet.";
    return;
  }

  renderCountdown(question);
  els.playerQuestionProgress.textContent = `${question.index + 1} / ${question.total}`;
  els.playerStatus.textContent = question.phase === "feedback" ? "Answer submitted" : "Choose your answer";
  els.playerQuestionText.textContent = question.question;
  els.playerOptionsGrid.innerHTML = "";

  question.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-btn";
    button.textContent = option;

    if (question.selectedAnswer === index) {
      button.classList.add("selected");
      if (question.answerState === "correct") {
        button.classList.add("correct");
      } else if (question.answerState === "wrong" || question.answerState === "timeout") {
        button.classList.add("wrong");
      }
    }

    button.disabled = question.phase !== "question";
    button.addEventListener("click", async () => {
      if (question.phase !== "question") {
        return;
      }
      try {
        const result = await request(`/api/rooms/${state.roomCode}/answer`, {
          method: "POST",
          body: JSON.stringify({ playerId: state.playerId, answerIndex: index })
        });
        showToast(result.correct ? "Correct answer" : "Wrong answer");
        await pollRoom();
      } catch (error) {
        showToast(error.message);
      }
    });
    els.playerOptionsGrid.appendChild(button);
  });

  if (question.phase === "feedback") {
    if (question.answerState === "correct") {
      els.playerFeedback.textContent = "Nice work. Moving you to the next question.";
    } else if (question.answerState === "wrong") {
      els.playerFeedback.textContent = "That answer was wrong. Get ready for the next question.";
    } else if (question.answerState === "timeout") {
      els.playerFeedback.textContent = "Time is up. Moving you to the next question.";
    } else {
      els.playerFeedback.textContent = "Answer submitted.";
    }
  } else {
    els.playerFeedback.textContent = "Choose your answer. Once submitted, it locks for you only.";
  }
};

const applyState = (payload) => {
  els.connectionStatus.textContent = "Connected";
  if (payload.status === "completed") {
    stopCountdown();
    renderResults(payload);
    return;
  }
  setView("player");
  renderPlayerState(payload);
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
    localStorage.removeItem("playerRoomCode");
    localStorage.removeItem("playerPlayerId");
    setView("join");
    els.connectionStatus.textContent = "Disconnected";
    showToast(error.message);
  }
};

const beginPolling = () => {
  clearInterval(state.pollId);
  pollRoom();
  state.pollId = setInterval(pollRoom, 1200);
};

els.joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const payload = await request("/api/rooms/join", {
      method: "POST",
      body: JSON.stringify({
        playerName: els.playerName.value.trim(),
        roomCode: els.roomCodeInput.value.trim().toUpperCase()
      })
    });
    state.roomCode = payload.roomCode;
    state.playerId = payload.playerId;
    localStorage.setItem("playerRoomCode", state.roomCode);
    localStorage.setItem("playerPlayerId", state.playerId);
    stopScanner();
    applyState(payload.state);
    beginPolling();
    showToast(`Joined room ${payload.roomCode}`);
  } catch (error) {
    showToast(error.message);
  }
});

els.resultsPrimaryBtn.addEventListener("click", () => {
  clearInterval(state.pollId);
  stopCountdown();
  localStorage.removeItem("playerRoomCode");
  localStorage.removeItem("playerPlayerId");
  state.roomCode = "";
  state.playerId = "";
  els.joinForm.reset();
  if (roomFromQuery) {
    els.roomCodeInput.value = roomFromQuery.toUpperCase();
  } else {
    window.history.replaceState({}, "", "/join");
  }
  stopScanner();
  setView("join");
  els.connectionStatus.textContent = "Ready";
});

els.scanQrBtn.addEventListener("click", () => {
  startScanner();
});

els.stopScanBtn.addEventListener("click", () => {
  stopScanner();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopScanner();
  }
});

if (roomFromQuery) {
  els.roomCodeInput.value = roomFromQuery.toUpperCase();
  els.joinLinkBanner.classList.remove("hidden");
}

if (state.roomCode && state.playerId) {
  beginPolling();
} else {
  setView("join");
}
