//==== 手札管理 ====

//手札の初期化
function initializeHand(count = INITIAL_HAND_SIZE) {
  playerHands = {
    [BLACK]: [],
    [WHITE]: [],
  };
  drawCard(count, WHITE);
  drawCard(count, BLACK);
}

function drawCard(count = 1, player = currentPlayer) {
  const hand = playerHands[player];
  const drawnCards = [];

  for (let i = 0; i < count; i++) {
    if (hand.length >= MAX_HAND_SIZE) {
      break;
    }

    const randomIndex = Math.floor(Math.random() * CARD_LIST.length);
    const drawnCard = CARD_LIST[randomIndex];

    hand.push(drawnCard);
    drawnCards.push(drawnCard);
  }

  if (player === currentPlayer) {
    renderCards();
  }

  return drawnCards;
}

//カード消費
function consumeCard(index) {
  const hand = playerHands[currentPlayer];

  // 使用したカードを1枚削除
  hand.splice(index, 1);

  // カード使用済み
  hasUsedCard = true;

  // 選択解除
  selectedCardIndex = null;

  renderCards();
}

//==== カード操作 ====

//カード選択したときにモーダルを開く
function selectCard(index) {
  if (gameOver) return;

  if (isSelectingHandTarget) {
    selectHandTarget(index);
    return;
  }

  if (isSelectingBoardTarget) cancelCardSelection();

  //カード詳細表示
  openCardModal(index);
}

//カード使用
function useCard(index) {
  if (gameOver || isSelectingBoardTarget) {
    return;
  }

  if (hasUsedCard) {
    gameMessageText.textContent = `このターンカードはもう使えません！`;
    return;
  }

  const card = playerHands[currentPlayer][index];

  if (!card) return;

  //カードに選択対象があるかどうかの判別
  if (card.targetType === "none") {
    executeCardEffect(card, index);
  } else if (card.targetType === "hand_card") {
    isSelectingHandTarget = true;
    gameMessageText.textContent = card.messages.select;
  } else {
    isSelectingBoardTarget = true;
    gameMessageText.textContent = card.messages.select;

    updateTargetHighlights();
  }
}

//カードの選択対象
function selectTarget(row, col) {
  const card = playerHands[currentPlayer][selectedCardIndex];
  //カードが選ばれてなかったら実行されない
  if (!card) return;

  switch (card.targetType) {
    case "opponent_piece":
      selectOpponentPiece(row, col, card);
      break;

    case "opponent_pieces_2":
      selectTwoOpponentPieces(row, col, card);
      break;

    case "piece_move":
      selectPieceMoveTarget(row, col, card);
      break;

    default:
      gameMessageText.textContent = "このカードの選択対象は未実装です！";
      return;
  }
}

function selectOpponentPiece(row, col, card) {
  const opponentPlayer = currentPlayer === BLACK ? WHITE : BLACK;
  if (boardData[row][col] !== opponentPlayer) {
    gameMessageText.textContent = card.messages.select;
    return;
  }
  executeCardEffect(card, selectedCardIndex, [{ row, col }]);
}

function selectTwoOpponentPieces(row, col, card) {
  const opponentPlayer = currentPlayer === BLACK ? WHITE : BLACK;

  if (boardData[row][col] !== opponentPlayer) {
    gameMessageText.textContent = card.messages.select;
    return;
  }

  //some()を使って、すでに選択された駒があるかどうかを確認
  const alreadySelected = selectedBoardTargets.some((target) => {
    return target.row === row && target.col === col;
  });

  if (alreadySelected) {
    gameMessageText.textContent = "その駒はすでに選択されています！";
    return;
  }

  selectedBoardTargets.push({ row, col });
  updateTargetHighlights();

  if (selectedBoardTargets.length === 2) {
    executeCardEffect(card, selectedCardIndex, selectedBoardTargets);
    return;
  }

  const result = countPieces();

  const opponentCount =
    currentPlayer === BLACK ? result.whiteCount : result.blackCount;

  if (opponentCount === 1) {
    executeCardEffect(card, selectedCardIndex, selectedBoardTargets);
    return;
  }
  gameMessageText.textContent = "1枚目を選択しました！";
}

function selectPieceMoveTarget(row, col, card) {
  //1回目:移動元の駒を選択
  if (selectedBoardTargets.length === 0) {
    if (boardData[row][col] === EMPTY) {
      gameMessageText.textContent = "移動する駒を選んでください！";
      return;
    }

    selectedBoardTargets.push({ row, col });
    gameMessageText.textContent = "移動先の空きマスを選んでください！";

    updateTargetHighlights();
    return;
  }

  //2回目:移動先の空きますの選択
  if (selectedBoardTargets.length === 1) {
    if (boardData[row][col] !== EMPTY) {
      gameMessageText.textContent = "空いているマスを選んでください！";
      return;
    }

    selectedBoardTargets.push({ row, col });

    executeCardEffect(card, selectedCardIndex, selectedBoardTargets);
  }
}

// 手札のカードを対象として選択する
function selectHandTarget(index) {
  const card = playerHands[currentPlayer][selectedCardIndex];

  if (!card) return;

  switch (card.targetType) {
    case "hand_card":
      // 使用中のカード自身は選べない
      if (index === selectedCardIndex) {
        gameMessageText.textContent = "使用中のカードは選択できません！";
        return;
      }

      // コピー対象のカードを取得
      const targetCard = playerHands[currentPlayer][index];

      if (!targetCard) return;

      // 対象カードを効果実行関数へ渡す
      executeCardEffect(card, selectedCardIndex, [{ card: targetCard, index }]);
      return;

    default:
      gameMessageText.textContent = "この手札選択効果は未実装です！";
      return;
  }
}

//対象選択中のキャンセル
function cancelCardSelection() {
  isSelectingBoardTarget = false;
  isSelectingHandTarget = false;
  selectedCardIndex = null;
  selectedBoardTargets = [];
  updateCardSelection();
  updateTargetHighlights();
}
