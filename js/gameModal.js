// ==== ゲーム詳細モーダル ====
const gameModal = document.getElementById("game-modal");
const gameMenuButton = document.getElementById("gameMenuButton");
const gameModalClose = document.getElementById("game-modal-close");
const gameModalReturn = document.getElementById("game-modal-return");
const gameResetButton = document.getElementById("game-reset-button");
const resetConfirmArea = document.getElementById("game-reset-confirm");
const resetCancelButton = document.getElementById("game-reset-cancel");
const resetConfirmButton = document.getElementById("game-reset-confirm-button");
const gameLogList = document.getElementById("game-log-list");
const gameLogFilter = document.getElementById("game-log-filter");
const gameTabs = [...gameModal.querySelectorAll("[data-game-tab]")];
const gamePanels = [...gameModal.querySelectorAll("[data-game-panel]")];
let activeGameTab = "info";

function showGameTab(tab) {
  activeGameTab = tab;
  gameTabs.forEach((button) => {
    const active = button.dataset.gameTab === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  gamePanels.forEach((panel) => {
    panel.hidden = panel.dataset.gamePanel !== tab;
  });
  if (tab === "info") updateGameModalInfo();
  if (tab === "logs") renderGameLogs();
}

function updateGameModalInfo() {
  const counts = countPieces();
  const isBlack = currentPlayer === BLACK;
  document.getElementById("game-info-turn").textContent =
    `${isBlack ? "黒" : "白"}の${playerTurnCounts[currentPlayer]}ターン目`;
  document.getElementById("game-info-black-pieces").textContent =
    `${counts.blackCount}枚`;
  document.getElementById("game-info-white-pieces").textContent =
    `${counts.whiteCount}枚`;
  document.getElementById("game-info-black-hand").textContent =
    `${playerHands[BLACK].length}/${MAX_HAND_SIZE}`;
  document.getElementById("game-info-white-hand").textContent =
    `${playerHands[WHITE].length}/${MAX_HAND_SIZE}`;
  document.getElementById("game-info-size").textContent =
    `${BOARD_SIZE} × ${BOARD_SIZE} マス`;
  document.getElementById("game-info-total").textContent =
    `${BOARD_SIZE * BOARD_SIZE} マス`;
}

function renderGameLogs() {
  const filter = gameLogFilter.value;
  const shown = gameLogs
    .filter((log) => filter === "all" || log.type === filter)
    .slice()
    .reverse();
  gameLogList.replaceChildren();
  if (!shown.length) {
    const empty = document.createElement("p");
    empty.className = "game-log-empty";
    empty.textContent = "まだ該当するログはありません。";
    gameLogList.append(empty);
    return;
  }
  for (const log of shown) {
    const item = document.createElement("li");
    item.className = "game-log-item";
    const title = document.createElement("strong");
    title.textContent = log.message;
    const details = document.createElement("span");
    details.textContent = log.details;
    const meta = document.createElement("small");
    meta.textContent = `${log.player === BLACK ? "黒" : "白"} ${log.turn}ターン目`;
    item.append(title, details, meta);
    gameLogList.append(item);
  }
}

function openGameModal() {
  if (!turnOverlay.hidden) return;
  resetConfirmArea.hidden = true;
  gameResetButton.hidden = false;
  gameModal.hidden = false;
  showGameTab("info");
  gameModalClose.focus();
}

function closeGameModal() {
  gameModal.hidden = true;
  gameMenuButton.focus();
}

gameMenuButton.addEventListener("click", openGameModal);
gameModalClose.addEventListener("click", closeGameModal);
gameModalReturn.addEventListener("click", closeGameModal);
gameModal.addEventListener("click", (event) => {
  if (event.target === gameModal) closeGameModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !gameModal.hidden) {
    event.preventDefault();
    closeGameModal();
  }
});
gameTabs.forEach((button) =>
  button.addEventListener("click", () => showGameTab(button.dataset.gameTab)),
);
gameLogFilter.addEventListener("change", renderGameLogs);
gameResetButton.addEventListener("click", () => {
  gameResetButton.hidden = true;
  resetConfirmArea.hidden = false;
  resetCancelButton.focus();
});
resetCancelButton.addEventListener("click", () => {
  resetConfirmArea.hidden = true;
  gameResetButton.hidden = false;
  gameResetButton.focus();
});
resetConfirmButton.addEventListener("click", () => {
  closeGameModal();
  resetGame();
});
