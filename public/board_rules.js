export function convertBoardto2D(boardMap) {
  let board = []; // Declare the board array
  const boardSize = Math.sqrt(Object.keys(boardMap).length);

  for (let i = 0; i < boardSize; i++) {
    let row = [];
    for (let j = 0; j < boardSize; j++) {
      let key = `${i},${j}`;

      if (!boardMap[key].active) {
        row.push(null);
        continue;
      }
      if (boardMap[key].active && !boardMap[key].piece) {
        row.push("  ");
        continue;
      }
      if (boardMap[key].active && boardMap[key].piece) {
        row.push(boardMap[key].piece);
      }
    }
    board.push(row);
  }

  return board; // Return the 2D board array
}

//checks if a piece can land on the target square (empty square or enemy piece)
export function canLandHere(board_state, t_row, t_col, piece) {
  let target = board_state[t_row][t_col];
  let color = piece.slice(0, 1);

  //no square to land on
  if (target === null) {
    return false;
  }

  //empty square
  if (target === "  ") {
    return true;
  }

  //enemy piece can be captured, own piece can't
  return target[0] !== color;
}

//the four sides of a square (down, up, right, left)
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

//returns the winner's color ("w" or "b") once a king has been captured, otherwise null
export function checkWin(boardMap) {
  let hasWhiteKing = false;
  let hasBlackKing = false;

  for (let key in boardMap) {
    const piece = boardMap[key].piece;
    if (piece === "wk") hasWhiteKing = true;
    if (piece === "bk") hasBlackKing = true;
  }

  if (!hasWhiteKing) {
    return "b";
  }
  if (!hasBlackKing) {
    return "w";
  }

  return null;
}

//a square can be moved if it has an open side, is still attached to the board and has no piece on it
export function canBeMoved(boardMap, row, col) {
  let has_open_side = directions.some(([dr, dc]) => {
    const key = `${row + dr},${col + dc}`;

    //the edge of the grid doesn't count as an open side
    if (!(key in boardMap)) {
      return false;
    }

    return !boardMap[key].active;
  });

  let is_connected_to_board = directions.some(([dr, dc]) => {
    return boardMap[`${row + dr},${col + dc}`]?.active;
  });

  let is_empty_square =
    !boardMap[`${row},${col}`].piece && boardMap[`${row},${col}`].active;

  return has_open_side && is_connected_to_board && is_empty_square;
}

//returns a copy of the board with one square moved, the real board isn't changed
export function moveSquareOnCopy(boardMap, old_row, old_col, new_row, new_col) {
  const boardCopy = structuredClone(boardMap);

  //old spot becomes empty space
  boardCopy[`${old_row},${old_col}`] = { piece: null, active: false };

  //new spot becomes a board square
  boardCopy[`${new_row},${new_col}`] = { piece: null, active: true };

  return boardCopy;
}

//checks if every active square is connected into one board (depth first search)
export function isBoardConnected(boardMap) {
  //every key of an active square
  const activeKeys = Object.keys(boardMap).filter(
    (key) => boardMap[key].active,
  );

  //no squares means nothing can be split
  if (activeKeys.length === 0) {
    return true;
  }

  const visited = new Set();
  const stack = [activeKeys[0]]; //start the search from any active square

  while (stack.length > 0) {
    const key = stack.pop();

    if (visited.has(key)) continue;

    visited.add(key);

    const cords = key.split(",").map(Number);

    for (const d of directions) {
      const neighborKey = `${cords[0] + d[0]},${cords[1] + d[1]}`;

      const neighborSquare = boardMap[neighborKey];

      if (neighborSquare && neighborSquare.active) {
        stack.push(neighborKey);
      }
    }
  }

  //if the search reached every active square, the board is in one piece
  return visited.size === activeKeys.length;
}
