import {
  convertBoardto2D,
  checkWin,
  canBeMoved,
  moveSquareOnCopy,
  isBoardConnected,
} from "./board_rules.js";
import { isValidMove, isPawnPromotion } from "./pieces.js";

export function renderBoard(size, layout) {
  const board = document.getElementById("chessboard");
  let selectedSquare = null;
  let dragged = null; // the piece being dragged: { row, col, piece }
  let currentTurn = "w";
  let hasMovedPiece = false;
  let hasMovedSquare = false;

  //server stuff
  const protocol = location.protocol;
  const host = location.host;

  const ws = (protocol === "http:")
    ? new WebSocket(`ws://${host}`)
    : new WebSocket(`wss://${host}`);

  // WebSocket event handlers
  ws.onopen = () => {
    console.log("Connected to game server");
    //sending message
    ws.send("this is a message");
  };

  // board map to track square positions
  const boardMap = {};
  for (let row = size - 1; row >= 0; row--) {
    for (let col = 0; col < size; col++) {
      boardMap[`${row},${col}`] = {
        piece: null,
        active: false,
      };
    }
  }

  //give initial 8x8 board
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      let off_set = Math.floor((size - 7) / 2);
      if (i + off_set < 8 + off_set && j + off_set < 8 + off_set) {
        boardMap[`${i + off_set},${j + off_set}`] = { active: true };
      }
    }
  }

  // Place the initial board layout
  for (let i = 0; i < layout.length; i++) {
    const { row, col, piece } = layout[i]; // Destructure row, col, and piece
    let off_set = Math.floor((size - 7) / 2);
    boardMap[`${row + off_set},${col + off_set}`] = {
      piece: piece, // Place the piece on the board
      active: true, // Mark the square as active
    };
  }

  // Render the board
  function render() {
    board.innerHTML = "";

    const keys = Object.keys(boardMap);
    const cords = keys.map((key) => key.split(",").map(Number));
    const minRow = Math.min(...cords.map((c) => c[0]));
    const maxRow = Math.max(...cords.map((c) => c[0]));
    const minCol = Math.min(...cords.map((c) => c[1]));
    const maxCol = Math.max(...cords.map((c) => c[1]));

    const colCount = maxCol - minCol + 1;

    board.style.gridTemplateColumns = `repeat(${colCount}, 60px)`;

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const key = `${row},${col}`;
        const square = document.createElement("div");
        square.classList.add("square");

        if (boardMap[key].active) {
          square.classList.add((row + col) % 2 === 0 ? "green" : "white");
        }

        if (boardMap[key]) {
          square.dataset.row = row;
          square.dataset.col = col;

          if (boardMap[key].piece) {
            const pieceElement = document.createElement("img");
            pieceElement.classList.add("piece");
            pieceElement.src = `./assets/pieces-basic-png/${boardMap[key].piece}.png`;
            pieceElement.alt = boardMap[key].piece; // Display the piece name
            square.appendChild(pieceElement);

            // Add drag event listeners
            pieceElement.draggable = true; // Make the piece draggable

            pieceElement.addEventListener("dragstart", () => {
              dragged = { row, col, piece: boardMap[key].piece };
            });

            //clear the dragged piece if it was dropped somewhere that isn't a square
            pieceElement.addEventListener("dragend", () => {
              dragged = null;
            });
          }

          square.addEventListener("dragover", (e) => {
            e.preventDefault(); // Allow dropping
          });

          square.addEventListener("drop", (e) => {
            e.preventDefault(); // stop the browser from opening the image
            handlePieceDrop(row, col);
          });

          square.onmousedown = () => {
            squareHandleMouseDown(row, col);
          };
          square.onmouseup = () => {
            squareHandleMouseUp(row, col);
          };

          if (
            selectedSquare &&
            selectedSquare.row === row &&
            selectedSquare.col === col
          ) {
            square.classList.add("detached");
          }
        }

        board.appendChild(square);
      }
    }
  }

  //called when a dragged piece is dropped on a square
  function handlePieceDrop(t_row, t_col) {
    if (!dragged) return; //nothing from the board is being dragged

    const { row, col, piece } = dragged;
    dragged = null;

    //dropped back on the square it started on
    if (row === t_row && col === t_col) return;

    //turn logic
    if (hasMovedPiece) return; //don't allow player to move two pieces
    if (!piece.startsWith(currentTurn)) return; //only allow the player of the same color to move the piece

    //move logic
    const board_state = convertBoardto2D(boardMap);
    if (!isValidMove(row, col, t_row, t_col, piece, board_state)) return;

    //pawns that reach the last row become a queen
    let new_piece = piece;
    if (piece.endsWith("p") && isPawnPromotion(t_row, piece)) {
      new_piece = `${piece.slice(0, 1)}q`;
    }

    boardMap[`${row},${col}`].piece = null;
    boardMap[`${t_row},${t_col}`].piece = new_piece;

    hasMovedPiece = true;
    endTurnIfDone();
    render();

    //stop if the game is over
    const winner = checkWin(boardMap);
    if (winner) {
      alert(winner === "w" ? "White wins!" : "Black wins!");
    }
  }

  function endTurnIfDone() {
    if (hasMovedPiece && hasMovedSquare) {
      // both actions completed — switch turns
      currentTurn = currentTurn === "w" ? "b" : "w";
      hasMovedPiece = false;
      hasMovedSquare = false;
    }
  }

  function squareHandleMouseDown(row, col) {
    if (!boardMap[`${row},${col}`]) return;

    if (selectedSquare) {
      // Deselect
      selectedSquare = null;
    } else {
      if (!canBeMoved(boardMap, row, col)) return;
      selectedSquare = { row, col };
    }

    render();
  }

  function squareHandleMouseUp(new_row, new_col) {
    if (!selectedSquare) return;

    // turn logic for squares
    if (hasMovedSquare) return;

    let old_row = selectedSquare.row;
    let old_col = selectedSquare.col;

    // make sure that a new square isn't being spawned in
    if (old_row !== new_row || old_col !== new_col) {
      //try the move on a copy first so the real board isn't changed
      const boardAfterMove = moveSquareOnCopy(boardMap, old_row, old_col, new_row, new_col);

      //make sure that squares cannot disappear or appear; new row/col has to be active: false and old row/col has to be active:true
      if (
        !boardMap[`${new_row},${new_col}`].active &&
        boardMap[`${old_row},${old_col}`].active &&
        isBoardConnected(boardAfterMove)
      ) {
        boardMap[`${old_row},${old_col}`] = {
          piece: null,
          active: false,
        };

        // Update the new position to be active
        boardMap[`${new_row},${new_col}`] = {
          piece: null,
          active: true,
        };

        //update game state to reflect that the player moved the square in a valid way
        hasMovedSquare = true;
      }
    }

    endTurnIfDone();

    selectedSquare = null;
    render();
  }

  render();
}
