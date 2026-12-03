//==== 定数・状態変数 ====

//定数
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;

const MIN_BOARD_SIZE = 4;
const MAX_BOARD_SIZE = 10;
const MAX_HAND_SIZE = 7;
const INITIAL_HAND_SIZE = 3;

const DIRECTIONS = [
  [0, -1], //左
  [-1, -1], //左上
  [-1, 0], //上
  [-1, 1], //右上
  [0, 1], //右
  [1, 1], //右下
  [1, 0], //下
  [1, -1], //左下
];

//ゲーム状態
let boardSize = 8;
let boardData = [];
let gameOver = false;

//ターン状態
let currentPlayer = BLACK;
let hasPlacedPiece = false;
let hasUsedCard = false;

let playerTurnCounts = {
  [BLACK]: 0,
  [WHITE]: 0,
};

//カード関連
let playerHands = {
  [BLACK]: [],
  [WHITE]: [],
};

let selectedCardIndex = null; //選択中カードのインデックス
let selectedBoardTargets = [];
let isSelectingBoardTarget = false; //選択対象の駒があるかどうか
let isSelectingHandTarget = false; //カードを選択対象にとってる状態

//演出関連
let turnOverlayTimer = null; //アニメーションのタイマー

//==== DOM要素の取得 ====

const gameMessageText = document.getElementById("game-message");
const board = document.getElementById("board");
const cardHand = document.getElementById("card-hand");
const endTurnButton = document.getElementById("endTurnButton");

//ターン切り替え
const turnOverlay = document.getElementById("turn-overlay");
const turnBannerText = document.getElementById("turn-banner-text");
const turnNumberText = document.getElementById("turn-number");
const turnPhaseText = document.getElementById("turn-phase");
const turnSideText = document.getElementById("turn-side");

//==== メインの処理 ====

function resetGame() {
  //ゲーム状態
  boardSize = 8;
  initializeBoard();
  gameOver = false;

  //ターン状態
  currentPlayer = BLACK;
  playerTurnCounts = {
    [BLACK]: 0,
    [WHITE]: 0,
  };

  selectedCardIndex = null;
  selectedBoardTargets = [];
  isSelectingBoardTarget = false;
  isSelectingHandTarget = false;

  document.getElementById("card-modal").hidden = true;
  hideTurnOverlay();
  clearGameLogs();

  gameMessageText.textContent = "";
  gameMessageText.classList.remove("result-message");

  createBoardCells();
  initializeHand();
  startTurn();

  renderBoard();
  showTurnOverlay();
}

//盤面の初期化
function initializeBoard() {
  boardData = Array.from({ length: boardSize }, () =>
    Array(boardSize).fill(EMPTY),
  );

  const center = boardSize / 2;

  boardData[center - 1][center - 1] = WHITE;
  boardData[center - 1][center] = BLACK;
  boardData[center][center - 1] = BLACK;
  boardData[center][center] = WHITE;
}

//盤面クリック時の処理
function cellClick(row, col) {
  if (gameOver) return;

  //カード効果で選択中
  if (isSelectingBoardTarget) {
    selectTarget(row, col);
    return;
  }

  if (hasPlacedPiece) {
    gameMessageText.textContent =
      "このターンは駒を配置済みです\nカードを使用するか、ターンを終了してください";
    return;
  }

  gameMessageText.textContent = "";

  if (!canFlip(row, col)) {
    gameMessageText.textContent = "ここには駒を置けません";
    return;
  }

  boardData[row][col] = currentPlayer;

  //置いた駒に対応してひっくり返す
  flipPieces(row, col);

  if (!hasUsedCard) {
    gameMessageText.textContent = "駒を置きました！\nまだカードを使用できます";
  }

  //駒を置いたことを記録
  hasPlacedPiece = true;
  addGameLog(
    "piece",
    "駒を配置",
    `${String.fromCharCode(65 + col)}${row + 1}に配置`,
  );

  //カード使用後に駒を置いた場合はターンを自動終了する
  if (hasUsedCard) {
    finishTurn();
  } else {
    renderBoard();
  }
}

//ターン状態のリセット、ターン開始処理
function startTurn() {
  hasPlacedPiece = false;
  hasUsedCard = false;

  playerTurnCounts[currentPlayer]++;
  addGameLog("turn", "ターン開始");

  const drawnCards = drawCard();
  const playerName = currentPlayer === BLACK ? "黒" : "白";

  if (drawnCards.length > 0) {
    gameMessageText.textContent = `${playerName}のターン！\n${drawnCards[0].name}を引きました!`;
  } else {
    //将来的に何が燃えたのかわかるようにしたいね
    gameMessageText.textContent = `${playerName}のターン！手札がいっぱいです！`;
  }
}

// ターンエンド処理
function requestEndTurn() {
  if (gameOver || !turnOverlay.hidden) return;
  if (!document.getElementById("card-modal").hidden) return;
  if (!document.getElementById("game-modal").hidden) return;

  const canPlace = !hasPlacedPiece && hasValidMove();
  const canUseCard = !hasUsedCard && playerHands[currentPlayer].length > 0;

  let message = "";

  if (canPlace) message += "まだ駒を置いていません。\n";
  if (canUseCard) message += "まだカードを使用していません。\n";

  if (message !== "") {
    const confirmed = confirm(`${message}ターンを終了しますか？`);

    if (!confirmed) return;
  }

  finishTurn();
}

//敗北判定、プレイヤー交代
function finishTurn() {
  document.getElementById("card-modal").hidden = true;
  const result = countPieces();
  const myCount =
    currentPlayer === BLACK ? result.blackCount : result.whiteCount;

  //自分の駒が0なら敗北
  if (myCount === 0) {
    endGame("noPieces");
    return;
  }

  const totalPieces = result.blackCount + result.whiteCount;
  const totalCells = boardSize * boardSize;

  if (totalPieces === totalCells) {
    endGame();
    return;
  }

  cancelCardSelection();

  switchPlayer();
  startTurn();
  renderBoard();
  showTurnOverlay();
}

function switchPlayer() {
  currentPlayer = currentPlayer === BLACK ? WHITE : BLACK;
}

//ゲームの勝敗判定
function endGame(reason = "normal") {
  gameOver = true;
  const result = countPieces();

  renderBoard();

  gameMessageText.classList.add("result-message");

  //駒が0枚でターン終了された
  if (reason === "noPieces") {
    const winner = currentPlayer === BLACK ? "白" : "黒";
    gameMessageText.textContent = `${winner} WIN!\n相手の駒が0枚になりました！`;
  } else if (result.blackCount === result.whiteCount) {
    gameMessageText.textContent = "引き分け！";
  } else if (result.blackCount > result.whiteCount) {
    gameMessageText.textContent = "黒　WIN!";
  } else {
    gameMessageText.textContent = "白　WIN!";
  }

  addGameLog("system", "ゲーム終了", gameMessageText.textContent);
}

//盤面の大きさ変える関数
function resizeBoard(newSize) {
  if (newSize < MIN_BOARD_SIZE || newSize > MAX_BOARD_SIZE) {
    return false;
  }

  const oldSize = boardSize;

  const newBoard = Array.from({ length: newSize }, () =>
    Array(newSize).fill(EMPTY),
  );

  const offset = (newSize - oldSize) / 2;

  for (let row = 0; row < oldSize; row++) {
    for (let col = 0; col < oldSize; col++) {
      const newRow = row + offset;
      const newCol = col + offset;

      if (newRow >= 0 && newRow < newSize && newCol >= 0 && newCol < newSize) {
        newBoard[newRow][newCol] = boardData[row][col];
      }
    }
  }

  boardData = newBoard;
  boardSize = newSize;

  createBoardCells();
  renderBoard();

  return true;
}

//==== ルール判定・計算系 ====

//ひっくり返せるかどうか:返り値boolean
function canFlip(row, col) {
  if (boardData[row][col] !== EMPTY) {
    return false;
  }
  const opponentPlayer = currentPlayer === BLACK ? WHITE : BLACK;
  for (let i = 0; i < DIRECTIONS.length; i++) {
    const rowDirection = DIRECTIONS[i][0];
    const colDirection = DIRECTIONS[i][1];

    let checkRow = row + rowDirection;
    let checkCol = col + colDirection;

    if (
      checkRow < 0 ||
      checkRow >= boardSize ||
      checkCol < 0 ||
      checkCol >= boardSize ||
      boardData[checkRow][checkCol] !== opponentPlayer
    ) {
      continue;
    }

    //隣は相手の駒だったのでその先を調べる
    checkRow += rowDirection;
    checkCol += colDirection;

    while (
      checkRow >= 0 &&
      checkRow < boardSize &&
      checkCol >= 0 &&
      checkCol < boardSize
    ) {
      if (boardData[checkRow][checkCol] === EMPTY) {
        break;
      }
      if (boardData[checkRow][checkCol] === currentPlayer) {
        return true;
      }
      checkRow += rowDirection;
      checkCol += colDirection;
    }
  }
  return false;
}

//実際にデータを書き換える
function flipPieces(row, col) {
  const opponentPlayer = currentPlayer === BLACK ? WHITE : BLACK;

  for (let i = 0; i < DIRECTIONS.length; i++) {
    const rowDirection = DIRECTIONS[i][0];
    const colDirection = DIRECTIONS[i][1];

    const flipList = [];

    //ひっくりかえせるかどうかの変数
    let canFlipDirection = false;
    let checkRow = row + rowDirection;
    let checkCol = col + colDirection;
    if (
      checkRow < 0 ||
      checkRow >= boardSize ||
      checkCol < 0 ||
      checkCol >= boardSize ||
      boardData[checkRow][checkCol] !== opponentPlayer
    ) {
      continue;
    }

    //隣は相手の駒だったのでその先を調べる
    flipList.push([checkRow, checkCol]);
    checkRow += rowDirection;
    checkCol += colDirection;

    while (
      checkRow >= 0 &&
      checkRow < boardSize &&
      checkCol >= 0 &&
      checkCol < boardSize
    ) {
      if (boardData[checkRow][checkCol] === EMPTY) {
        break;
      }
      if (boardData[checkRow][checkCol] === currentPlayer) {
        canFlipDirection = true;
        break;
      }
      flipList.push([checkRow, checkCol]);
      checkRow += rowDirection;
      checkCol += colDirection;
    }

    //trueだったらデータとして書き換える
    if (canFlipDirection) {
      for (let j = 0; j < flipList.length; j++) {
        boardData[flipList[j][0]][flipList[j][1]] = currentPlayer;
      }
    }
  }
}

//おけるマスがあるかどうか
function hasValidMove() {
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      if (canFlip(row, col)) {
        return true;
      }
    }
  }
  return false;
}

//白と黒の駒の数を数える
function countPieces() {
  let blackCount = 0;
  let whiteCount = 0;

  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      if (boardData[row][col] === BLACK) {
        blackCount++;
      } else if (boardData[row][col] === WHITE) {
        whiteCount++;
      }
    }
  }
  return {
    blackCount,
    whiteCount,
  };
}

//==== 画面の描画・更新 ====

function createBoardCells() {
  board.innerHTML = "";

  board.style.gridTemplateColumns = `repeat(${boardSize}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${boardSize}, 1fr)`;

  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const cell = document.createElement("div");

      cell.classList.add("cell");
      cell.dataset.row = row;
      cell.dataset.col = col;

      cell.addEventListener("click", () => {
        cellClick(row, col);
      });
      board.appendChild(cell);
    }
  }
}

function renderBoard() {
  const cells = board.querySelectorAll(".cell");

  cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const value = boardData[row][col];
    cell.innerHTML = "";

    if (value === EMPTY) return;

    const piece = document.createElement("div");
    piece.classList.add("piece");

    if (value === BLACK) {
      piece.classList.add("black");
    } else if (value === WHITE) {
      piece.classList.add("white");
    }

    cell.appendChild(piece);
  });

  showValidMoves(cells);
  updatePlayerInfo();
  updateTargetHighlights();
}

//おけるマスを表示する
function showValidMoves(cells) {
  cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);

    const isValid = !gameOver && !hasPlacedPiece && canFlip(row, col);
    cell.classList.toggle("valid-move", isValid);
  });
}

// ターン開始アニメーションを表示
function showTurnOverlay() {
  const isBlack = currentPlayer === BLACK;
  //padStart:二ケタで表示
  const turnNumber = String(playerTurnCounts[currentPlayer]).padStart(2, "0");

  // 表示内容を設定
  turnBannerText.textContent = isBlack ? "黒の番" : "白の番";
  turnSideText.textContent = isBlack ? "BLACK SIDE" : "WHITE SIDE";
  turnNumberText.textContent = turnNumber;
  turnPhaseText.textContent = turnNumber;

  // 白のターンではCSSの発光色を変更
  turnOverlay.classList.toggle("white", !isBlack);

  // 前のタイマーが残っていたら解除
  clearTimeout(turnOverlayTimer);

  // 演出を表示
  turnOverlay.hidden = false;

  // 1.7秒後に自動で閉じる
  turnOverlayTimer = setTimeout(() => {
    hideTurnOverlay();
  }, 1700);
}

// ターン開始アニメーションを閉じる
function hideTurnOverlay() {
  clearTimeout(turnOverlayTimer);
  turnOverlayTimer = null;

  if (document.activeElement === turnOverlay) {
    turnOverlay.blur();
  }

  turnOverlay.hidden = true;
}

//==== イベント登録・初期化 ====

//イベント登録

endTurnButton.addEventListener("click", () => {
  requestEndTurn();
});

//タップでターン演出スキップ
turnOverlay.addEventListener("click", () => {
  hideTurnOverlay();
});

//エンターでターン移行
document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;

  //  ターン演出、カード詳細モーダル表示中は終了しない
  if (!turnOverlay.hidden) return;
  if (!document.getElementById("card-modal").hidden) return;
  if (!document.getElementById("game-modal").hidden) return;
  if (event.target.closest("button")) return;

  event.preventDefault();
  requestEndTurn();
});

//カード外クリック処理
document.addEventListener("click", (event) => {
  if (event.target.closest("#card-modal")) return;
  if (event.target.closest(".card")) return;
  if (event.target.closest("#board")) return;
  if (event.target.closest(".hand-scroll")) return;

  if (
    selectedCardIndex !== null ||
    isSelectingBoardTarget ||
    isSelectingHandTarget
  ) {
    cancelCardSelection();
    gameMessageText.textContent = "";
  }
});

//初期化
initializeHandScroll();
resetGame();
