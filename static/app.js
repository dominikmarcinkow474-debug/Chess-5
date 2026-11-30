"use strict";

if (typeof Chess === "undefined") {
  document.body.innerHTML = "<p style='color:white;padding:20px'>Fehler: Schachbibliothek konnte nicht geladen werden. Bitte Internetverbindung prüfen.</p>";
  throw new Error("Chess.js not loaded");
}

const game = new Chess();
const boardElement = document.getElementById("board");
const turnElement = document.getElementById("turn");
const resultElement = document.getElementById("result");
const historyElement = document.getElementById("history");
const analyzeButton = document.getElementById("analyze");
const playButton = document.getElementById("play-best");
const analysisPanel = document.getElementById("analysis-panel");
const trainingButton = document.getElementById("training-mode");
const stockfishButton = document.getElementById("stockfish-mode");
const modeDescription = document.getElementById("mode-description");
const adOverlay = document.getElementById("ad-overlay");

const pieces = {
  wk:"♔", wq:"♕", wr:"♖", wb:"♗", wn:"♘", wp:"♙",
  bk:"♚", bq:"♛", br:"♜", bb:"♝", bn:"♞", bp:"♟"
};

let mode = "training";
let flipped = false;
let selectedSquare = null;
let legalTargets = [];
let bestMove = null;
let lastMove = null;
let dragFrom = null;
let suppressClick = false;

function squareName(row, col) {
  const files = "abcdefgh";
  return (flipped ? files[7-col] : files[col]) + (flipped ? row+1 : 8-row);
}

function clearBestMove() {
  bestMove = null;
  playButton.disabled = true;
}

function clearSelection() {
  selectedSquare = null;
  legalTargets = [];
}

function updateHistory() {
  const history = game.history();
  if (!history.length) {
    historyElement.textContent = "Noch keine Züge.";
    return;
  }
  let output = "";
  for (let i = 0; i < history.length; i += 2) {
    output += `${Math.floor(i/2)+1}. ${history[i]}`;
    if (history[i+1]) output += ` ${history[i+1]}`;
    output += "   ";
  }
  historyElement.textContent = output;
}

function renderBoard() {
  boardElement.innerHTML = "";
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = squareName(row, col);
      const piece = game.get(square);
      const cell = document.createElement("div");
      cell.className = "square " + ((row+col)%2===0 ? "light" : "dark");
      cell.dataset.square = square;

      if (piece) {
        cell.textContent = pieces[piece.color + piece.type];
        cell.classList.add(piece.color === "w" ? "white-piece" : "black-piece");
      }
      if (selectedSquare === square) cell.classList.add("selected");
      if (legalTargets.includes(square)) cell.classList.add("legal");
      if (bestMove?.from === square) cell.classList.add("best-from");
      if (bestMove?.to === square) cell.classList.add("best-to");
      if (lastMove && (lastMove.from === square || lastMove.to === square)) {
        cell.classList.add("last-move");
      }
      boardElement.appendChild(cell);
    }
  }

  turnElement.textContent = game.turn() === "w" ? "WEISS AM ZUG" : "SCHWARZ AM ZUG";
  updateHistory();
}

function setMode(nextMode) {
  mode = nextMode;
  trainingButton.classList.toggle("active", mode === "training");
  stockfishButton.classList.toggle("active", mode === "stockfish");

  analysisPanel.hidden = mode !== "stockfish";
  modeDescription.textContent = mode === "training"
    ? "Spiele selbst und trainiere deine Entscheidungen – ohne Engine-Zugvorschläge."
    : "Stockfish analysiert die aktuelle Stellung und zeigt den rechnerisch besten Zug.";

  clearBestMove();
  resultElement.hidden = true;
  renderBoard();
}

trainingButton.addEventListener("click", () => setMode("training"));
stockfishButton.addEventListener("click", () => setMode("stockfish"));

function selectSquare(square) {
  const piece = game.get(square);
  if (!piece || piece.color !== game.turn()) return false;
  selectedSquare = square;
  legalTargets = game.moves({square, verbose:true}).map(move => move.to);
  renderBoard();
  return true;
}

function makeMove(from, to) {
  const move = game.move({from, to, promotion:"q"});
  if (!move) return false;

  lastMove = {from:move.from, to:move.to};
  clearSelection();
  clearBestMove();
  resultElement.hidden = true;
  renderBoard();
  return true;
}

boardElement.addEventListener("pointerdown", event => {
  const cell = event.target.closest(".square");
  if (!cell) return;
  const piece = game.get(cell.dataset.square);
  if (piece && piece.color === game.turn()) dragFrom = cell.dataset.square;
});

boardElement.addEventListener("pointerup", event => {
  if (!dragFrom) return;
  const targetElement = document.elementFromPoint(event.clientX, event.clientY);
  const targetCell = targetElement?.closest(".square");
  const target = targetCell?.dataset.square;
  const from = dragFrom;
  dragFrom = null;

  if (target && target !== from && makeMove(from, target)) {
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 120);
  }
});

boardElement.addEventListener("pointercancel", () => { dragFrom = null; });

boardElement.addEventListener("click", event => {
  if (suppressClick) return;
  const cell = event.target.closest(".square");
  if (!cell) return;
  const square = cell.dataset.square;

  if (!selectedSquare) {
    selectSquare(square);
  } else if (selectedSquare === square) {
    clearSelection();
    renderBoard();
  } else if (!makeMove(selectedSquare, square)) {
    if (!selectSquare(square)) {
      clearSelection();
      renderBoard();
    }
  }
});

document.getElementById("flip").addEventListener("click", () => {
  flipped = !flipped;
  renderBoard();
});

document.getElementById("undo").addEventListener("click", () => {
  if (!game.undo()) return;
  lastMove = null;
  clearSelection();
  clearBestMove();
  resultElement.hidden = true;
  renderBoard();
});

document.getElementById("reset").addEventListener("click", () => {
  game.reset();
  lastMove = null;
  clearSelection();
  clearBestMove();
  resultElement.hidden = true;
  renderBoard();
  adOverlay.hidden = false;
});

document.getElementById("close-ad").addEventListener("click", () => {
  adOverlay.hidden = true;
});

analyzeButton.addEventListener("click", async () => {
  if (mode !== "stockfish") return;
  if (game.game_over()) {
    resultElement.hidden = false;
    resultElement.textContent = "Die Partie ist beendet.";
    return;
  }

  analyzeButton.disabled = true;
  playButton.disabled = true;
  resultElement.hidden = false;
  resultElement.textContent = "Stockfish analysiert ...";

  try {
    const moves = game.history({verbose:true}).map(m =>
      m.from + m.to + (m.promotion || "")
    );

    const response = await fetch("/api/analyze", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({moves})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Analyse fehlgeschlagen.");

    const uci = data.best_move;
    if (!uci || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
      throw new Error("Ungültiger Zug von Stockfish.");
    }

    const candidate = game.move({
      from:uci.slice(0,2),
      to:uci.slice(2,4),
      promotion:uci[4] || "q"
    });
    if (!candidate) throw new Error("Stockfish-Zug ist nicht legal.");
    game.undo();

    bestMove = {
      from:candidate.from,
      to:candidate.to,
      promotion:uci[4] || "q",
      san:candidate.san
    };

    renderBoard();
    const evaluation = typeof data.evaluation === "number"
      ? (data.evaluation / 100).toFixed(2)
      : "nicht verfügbar";

    resultElement.innerHTML =
      `<strong>BESTER ZUG: ${candidate.san}</strong><br>` +
      `Von: ${candidate.from}<br>Nach: ${candidate.to}<br>` +
      `Bewertung: ${evaluation}<br>Tiefe: ${data.depth ?? "–"}`;

    playButton.disabled = false;
  } catch (error) {
    resultElement.textContent = "Fehler: " + error.message;
  } finally {
    analyzeButton.disabled = false;
  }
});

playButton.addEventListener("click", () => {
  if (!bestMove || mode !== "stockfish") return;
  const move = game.move({
    from:bestMove.from,
    to:bestMove.to,
    promotion:bestMove.promotion || "q"
  });
  if (!move) return;

  lastMove = {from:move.from, to:move.to};
  clearSelection();
  clearBestMove();
  resultElement.hidden = false;
  resultElement.textContent = "Bester Zug ausgeführt: " + move.san;
  renderBoard();
});

renderBoard();
setMode("training");
