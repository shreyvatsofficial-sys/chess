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

export type GameStatus = 'active' | 'check' | 'checkmate' | 'stalemate' | 'draw';

export class ChessEngine {
  private board: (ChessPiece | null)[][] = [];
  private currentPlayer: PieceColor = 'white';
  private moveHistory: ChessMove[] = [];
  private kingPositions: { white: ChessPosition; black: ChessPosition } = {
    white: { row: 7, col: 4 },
    black: { row: 0, col: 4 }
  };
  private hasCastled: { white: boolean; black: boolean } = {
    white: false,
    black: false
  };
  private hasKingMoved: { white: boolean; black: boolean } = {
    white: false,
    black: false
  };
  private hasRookMoved: { 
    white: { kingside: boolean; queenside: boolean };
    black: { kingside: boolean; queenside: boolean };
  } = {
    white: { kingside: false, queenside: false },
    black: { kingside: false, queenside: false }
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

    // Reset game state
    this.currentPlayer = 'white';
    this.moveHistory = [];
    this.kingPositions = {
      white: { row: 7, col: 4 },
      black: { row: 0, col: 4 }
    };
    this.hasCastled = { white: false, black: false };
    this.hasKingMoved = { white: false, black: false };
    this.hasRookMoved = {
      white: { kingside: false, queenside: false },
      black: { kingside: false, queenside: false }
    };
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
    if (!piece) {
      return [];
    }

    let moves: ChessPosition[] = [];

    switch (piece.type) {
      case 'pawn': moves = this.getPawnMoves(position, piece.color); break;
      case 'rook': moves = this.getRookMoves(position, piece.color); break;
      case 'knight': moves = this.getKnightMoves(position, piece.color); break;
      case 'bishop': moves = this.getBishopMoves(position, piece.color); break;
      case 'queen': moves = this.getQueenMoves(position, piece.color); break;
      case 'king': moves = this.getKingMoves(position, piece.color); break;
      default: moves = [];
    }

    // Filter out moves that would put own king in check
    return moves.filter(move => !this.wouldBeInCheck(position, move, piece.color));
  }

  private wouldBeInCheck(from: ChessPosition, to: ChessPosition, color: PieceColor): boolean {
    // Create temporary move
    const originalPiece = this.getPiece(to);
    const movingPiece = this.getPiece(from);
    
    // Make temporary move
    this.setPiece(to, movingPiece);
    this.setPiece(from, null);
    
    // Update king position temporarily if king is moving
    let originalKingPos = { ...this.kingPositions[color] };
    if (movingPiece?.type === 'king') {
      this.kingPositions[color] = to;
    }
    
    // Check if king would be in check
    const inCheck = this.isInCheck(color);
    
    // Restore original position
    this.setPiece(from, movingPiece);
    this.setPiece(to, originalPiece);
    this.kingPositions[color] = originalKingPos;
    
    return inCheck;
  }

  private isInCheck(color: PieceColor): boolean {
    const kingPosition = this.kingPositions[color];
    const opponentColor = color === 'white' ? 'black' : 'white';
    
    // Check if any opponent piece can attack the king
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece && piece.color === opponentColor) {
          const attackingMoves = this.getRawMoves({ row, col }, piece);
          if (attackingMoves.some(move => 
            move.row === kingPosition.row && move.col === kingPosition.col)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private getRawMoves(position: ChessPosition, piece: ChessPiece): ChessPosition[] {
    // Get moves without checking for own king safety
    switch (piece.type) {
      case 'pawn': return this.getPawnAttacks(position, piece.color);
      case 'rook': return this.getRookMoves(position, piece.color);
      case 'knight': return this.getKnightMoves(position, piece.color);
      case 'bishop': return this.getBishopMoves(position, piece.color);
      case 'queen': return this.getQueenMoves(position, piece.color);
      case 'king': return this.getKingRawMoves(position, piece.color);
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

  private getPawnAttacks(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const attacks: ChessPosition[] = [];
    const direction = color === 'white' ? -1 : 1;

    // Diagonal attacks only
    for (const colOffset of [-1, 1]) {
      const attackPos = { row: position.row + direction, col: position.col + colOffset };
      if (this.isValidPosition(attackPos)) {
        attacks.push(attackPos);
      }
    }

    return attacks;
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
    const moves = this.getKingRawMoves(position, color);
    
    // Add castling moves
    if (!this.hasKingMoved[color] && !this.isInCheck(color)) {
      // Kingside castling
      if (!this.hasRookMoved[color].kingside) {
        const kingSideEmpty = this.getPiece({ row: position.row, col: 5 }) === null &&
                              this.getPiece({ row: position.row, col: 6 }) === null;
        if (kingSideEmpty) {
          moves.push({ row: position.row, col: 6 });
        }
      }
      
      // Queenside castling
      if (!this.hasRookMoved[color].queenside) {
        const queenSideEmpty = this.getPiece({ row: position.row, col: 1 }) === null &&
                               this.getPiece({ row: position.row, col: 2 }) === null &&
                               this.getPiece({ row: position.row, col: 3 }) === null;
        if (queenSideEmpty) {
          moves.push({ row: position.row, col: 2 });
        }
      }
    }
    
    return moves;
  }

  private getKingRawMoves(position: ChessPosition, color: PieceColor): ChessPosition[] {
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
    
    // Handle castling
    if (piece.type === 'king' && Math.abs(to.col - from.col) === 2) {
      const isKingSide = to.col > from.col;
      const rookFrom = { row: from.row, col: isKingSide ? 7 : 0 };
      const rookTo = { row: from.row, col: isKingSide ? 5 : 3 };
      
      // Move rook
      const rook = this.getPiece(rookFrom);
      this.setPiece(rookTo, rook);
      this.setPiece(rookFrom, null);
      
      this.hasCastled[piece.color] = true;
    }
    
    // Make the move
    this.setPiece(to, piece);
    this.setPiece(from, null);

    // Update king position
    if (piece.type === 'king') {
      this.kingPositions[piece.color] = to;
      this.hasKingMoved[piece.color] = true;
    }
    
    // Update rook movement tracking
    if (piece.type === 'rook') {
      if (from.col === 0) {
        this.hasRookMoved[piece.color].queenside = true;
      } else if (from.col === 7) {
        this.hasRookMoved[piece.color].kingside = true;
      }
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

  getGameStatus(): GameStatus {
    const currentPlayerColor = this.currentPlayer;
    const inCheck = this.isInCheck(currentPlayerColor);
    
    // Get all possible moves for current player
    let hasValidMoves = false;
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece && piece.color === currentPlayerColor) {
          const moves = this.getValidMoves({ row, col });
          if (moves.length > 0) {
            hasValidMoves = true;
            break;
          }
        }
      }
      if (hasValidMoves) break;
    }
    
    if (!hasValidMoves) {
      return inCheck ? 'checkmate' : 'stalemate';
    }
    
    if (inCheck) {
      return 'check';
    }
    
    // Check for draw conditions (simplified)
    if (this.moveHistory.length > 100) {
      return 'draw';
    }
    
    return 'active';
  }

  isGameOver(): boolean {
    const status = this.getGameStatus();
    return status === 'checkmate' || status === 'stalemate' || status === 'draw';
  }

  getWinner(): PieceColor | null {
    const status = this.getGameStatus();
    if (status === 'checkmate') {
      return this.currentPlayer === 'white' ? 'black' : 'white';
    }
    return null;
  }

  // Method to load game state from FEN or move history
  loadFromMoveHistory(moves: ChessMove[]): void {
    this.initializeBoard();
    
    for (const move of moves) {
      this.makeMove(move.from, move.to);
    }
  }

  // Method to get current position in FEN format
  toFEN(): string {
    let fen = '';
    
    for (let row = 0; row < 8; row++) {
      let emptyCount = 0;
      
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        
        if (!piece) {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            fen += emptyCount;
            emptyCount = 0;
          }
          
          const symbol = this.pieceToFEN(piece);
          fen += symbol;
        }
      }
      
      if (emptyCount > 0) {
        fen += emptyCount;
      }
      
      if (row < 7) {
        fen += '/';
      }
    }
    
    fen += this.currentPlayer === 'white' ? ' w' : ' b';
    
    // Castling availability
    let castling = '';
    if (!this.hasKingMoved.white) {
      if (!this.hasRookMoved.white.kingside) castling += 'K';
      if (!this.hasRookMoved.white.queenside) castling += 'Q';
    }
    if (!this.hasKingMoved.black) {
      if (!this.hasRookMoved.black.kingside) castling += 'k';
      if (!this.hasRookMoved.black.queenside) castling += 'q';
    }
    if (castling === '') castling = '-';
    
    fen += ` ${castling}`;
    fen += ' - 0 ' + Math.floor(this.moveHistory.length / 2 + 1);
    
    return fen;
  }

  private pieceToFEN(piece: ChessPiece): string {
    const symbols = {
      white: { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' },
      black: { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' }
    };
    return symbols[piece.color][piece.type];
  }

  // Clone method for AI analysis
  clone(): ChessEngine {
    const cloned = new ChessEngine();
    cloned.board = this.board.map(row => [...row]);
    cloned.currentPlayer = this.currentPlayer;
    cloned.moveHistory = [...this.moveHistory];
    cloned.kingPositions = { ...this.kingPositions };
    cloned.hasCastled = { ...this.hasCastled };
    cloned.hasKingMoved = { ...this.hasKingMoved };
    cloned.hasRookMoved = JSON.parse(JSON.stringify(this.hasRookMoved));
    
    return cloned;
  }
}