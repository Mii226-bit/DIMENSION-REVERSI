// ==== ゲームログ ====
// ゲーム中の公開操作を記録する。現在はブラウザのメモリ内のみ。
let gameLogs = [];

function addGameLog(type, message, details = "") {
  gameLogs.push({
    type,
    message,
    details,
    player: currentPlayer,
    turn: playerTurnCounts[currentPlayer],
  });
}

function clearGameLogs() {
  gameLogs = [];
}
