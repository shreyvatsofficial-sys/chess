export type PieceType = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';

export interface ChessPiece {
  type: PieceType;
  color: PieceColor;
}

export interface ChessPosition {
  row: number;
  col: number;
}

export interface ChessMove {
  from: ChessPosition;
  to: ChessPosition;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: PieceType;
  castling?: 'kingside' | 'queenside';
  enPassant?: boolean;
}

export class ChessEngine {
  private board: (ChessPiece | null)[][] = [];
  private currentPlayer: PieceColor = 'white';
  private moveHistory: ChessMove[] = [];
  private kingPositions: { white: ChessPosition; black: ChessPosition } = {
    white: { row: 7, col: 4 },
    black: { row: 0, col: 4 }
  };

  constructor() {
    this.initializeBoard();
  }

  initializeBoard(): void {
    // Initialize empty board
    this.board = Array(8).fill(null).map(() => Array(8).fill(null));

    // Place pawns
    for (let col = 0; col < 8; col++) {
      this.board[1][col] = { type: 'pawn', color: 'black' };
      this.board[6][col] = { type: 'pawn', color: 'white' };
    }

    // Place other pieces
    const backRow: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    
    for (let col = 0; col < 8; col++) {
      this.board[0][col] = { type: backRow[col], color: 'black' };
      this.board[7][col] = { type: backRow[col], color: 'white' };
    }
  }

  getPiece(position: ChessPosition): ChessPiece | null {
    if (this.isValidPosition(position)) {
      return this.board[position.row][position.col];
    }
    return null;
  }

  setPiece(position: ChessPosition, piece: ChessPiece | null): void {
    if (this.isValidPosition(position)) {
      this.board[position.row][position.col] = piece;
    }
  }

  isValidPosition(position: ChessPosition): boolean {
    return position.row >= 0 && position.row < 8 && 
           position.col >= 0 && position.col < 8;
  }

  getValidMoves(position: ChessPosition): ChessPosition[] {
    const piece = this.getPiece(position);
    if (!piece || piece.color !== this.currentPlayer) {
      return [];
    }

    switch (piece.type) {
      case 'pawn': return this.getPawnMoves(position, piece.color);
      case 'rook': return this.getRookMoves(position, piece.color);
      case 'knight': return this.getKnightMoves(position, piece.color);
      case 'bishop': return this.getBishopMoves(position, piece.color);
      case 'queen': return this.getQueenMoves(position, piece.color);
      case 'king': return this.getKingMoves(position, piece.color);
      default: return [];
    }
  }

  private getPawnMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const moves: ChessPosition[] = [];
    const direction = color === 'white' ? -1 : 1;
    const startRow = color === 'white' ? 6 : 1;

    // Forward moves
    const oneForward = { row: position.row + direction, col: position.col };
    if (this.isValidPosition(oneForward) && !this.getPiece(oneForward)) {
      moves.push(oneForward);

      // Two squares forward from starting position
      if (position.row === startRow) {
        const twoForward = { row: position.row + 2 * direction, col: position.col };
        if (this.isValidPosition(twoForward) && !this.getPiece(twoForward)) {
          moves.push(twoForward);
        }
      }
    }

    // Diagonal captures
    for (const colOffset of [-1, 1]) {
      const capturePos = { row: position.row + direction, col: position.col + colOffset };
      if (this.isValidPosition(capturePos)) {
        const targetPiece = this.getPiece(capturePos);
        if (targetPiece && targetPiece.color !== color) {
          moves.push(capturePos);
        }
      }
    }

    return moves;
  }

  private getRookMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const moves: ChessPosition[] = [];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [rowDir, colDir] of directions) {
      for (let i = 1; i < 8; i++) {
        const newPos = { row: position.row + i * rowDir, col: position.col + i * colDir };
        if (!this.isValidPosition(newPos)) break;

        const piece = this.getPiece(newPos);
        if (!piece) {
          moves.push(newPos);
        } else {
          if (piece.color !== color) {
            moves.push(newPos);
          }
          break;
        }
      }
    }

    return moves;
  }

  private getKnightMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const moves: ChessPosition[] = [];
    const knightMoves = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];

    for (const [rowOffset, colOffset] of knightMoves) {
      const newPos = { row: position.row + rowOffset, col: position.col + colOffset };
      if (this.isValidPosition(newPos)) {
        const piece = this.getPiece(newPos);
        if (!piece || piece.color !== color) {
          moves.push(newPos);
        }
      }
    }

    return moves;
  }

  private getBishopMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const moves: ChessPosition[] = [];
    const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

    for (const [rowDir, colDir] of directions) {
      for (let i = 1; i < 8; i++) {
        const newPos = { row: position.row + i * rowDir, col: position.col + i * colDir };
        if (!this.isValidPosition(newPos)) break;

        const piece = this.getPiece(newPos);
        if (!piece) {
          moves.push(newPos);
        } else {
          if (piece.color !== color) {
            moves.push(newPos);
          }
          break;
        }
      }
    }

    return moves;
  }

  private getQueenMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    return [...this.getRookMoves(position, color), ...this.getBishopMoves(position, color)];
  }

  private getKingMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const moves: ChessPosition[] = [];
    const directions = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];

    for (const [rowOffset, colOffset] of directions) {
      const newPos = { row: position.row + rowOffset, col: position.col + colOffset };
      if (this.isValidPosition(newPos)) {
        const piece = this.getPiece(newPos);
        if (!piece || piece.color !== color) {
          moves.push(newPos);
        }
      }
    }

    return moves;
  }

  makeMove(from: ChessPosition, to: ChessPosition): boolean {
    const piece = this.getPiece(from);
    if (!piece || piece.color !== this.currentPlayer) {
      return false;
    }

    const validMoves = this.getValidMoves(from);
    const isValidMove = validMoves.some(move => move.row === to.row && move.col === to.col);
    
    if (!isValidMove) {
      return false;
    }

    const capturedPiece = this.getPiece(to);
    
    // Make the move
    this.setPiece(to, piece);
    this.setPiece(from, null);

    // Update king position
    if (piece.type === 'king') {
      this.kingPositions[piece.color] = to;
    }

    // Add to move history
    this.moveHistory.push({
      from,
      to,
      piece,
      captured: capturedPiece || undefined
    });

    // Switch players
    this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
    
    return true;
  }

  getCurrentPlayer(): PieceColor {
    return this.currentPlayer;
  }

  getBoard(): (ChessPiece | null)[][] {
    return this.board.map(row => [...row]);
  }

  getMoveHistory(): ChessMove[] {
    return [...this.moveHistory];
  }
}