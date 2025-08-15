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
  moveNumber: number;
  notation: string;
}

export interface GameState {
  board: (ChessPiece | null)[][];
  currentPlayer: PieceColor;
  moveHistory: ChessMove[];
  gameStatus: 'active' | 'check' | 'checkmate' | 'stalemate' | 'draw';
  winner?: PieceColor;
  lastMove?: ChessMove;
}

export class ChessEngine {
  private board: (ChessPiece | null)[][] = [];
  private currentPlayer: PieceColor = 'white';
  private moveHistory: ChessMove[] = [];
  private gameStatus: 'active' | 'check' | 'checkmate' | 'stalemate' | 'draw' = 'active';
  private kingPositions: { white: ChessPosition; black: ChessPosition } = {
    white: { row: 7, col: 4 },
    black: { row: 0, col: 4 }
  };
  private castlingRights = {
    white: { kingside: true, queenside: true },
    black: { kingside: true, queenside: true }
  };
  private enPassantTarget: ChessPosition | null = null;
  private halfmoveClock = 0;
  private fullmoveNumber = 1;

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
    this.gameStatus = 'active';
    this.kingPositions = {
      white: { row: 7, col: 4 },
      black: { row: 0, col: 4 }
    };
    this.castlingRights = {
      white: { kingside: true, queenside: true },
      black: { kingside: true, queenside: true }
    };
    this.enPassantTarget = null;
    this.halfmoveClock = 0;
    this.fullmoveNumber = 1;
  }

  // Load game state from FEN notation or game data
  loadGameState(gameState: Partial<GameState>): void {
    if (gameState.board) this.board = gameState.board;
    if (gameState.currentPlayer) this.currentPlayer = gameState.currentPlayer;
    if (gameState.moveHistory) this.moveHistory = gameState.moveHistory;
    if (gameState.gameStatus) this.gameStatus = gameState.gameStatus;
    
    // Update king positions
    this.updateKingPositions();
  }

  private updateKingPositions(): void {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece?.type === 'king') {
          this.kingPositions[piece.color] = { row, col };
        }
      }
    }
  }

  // Export current game state
  getGameState(): GameState {
    return {
      board: this.getBoard(),
      currentPlayer: this.currentPlayer,
      moveHistory: [...this.moveHistory],
      gameStatus: this.gameStatus,
      winner: this.gameStatus === 'checkmate' ? (this.currentPlayer === 'white' ? 'black' : 'white') : undefined,
      lastMove: this.moveHistory[this.moveHistory.length - 1]
    };
  }

  // Convert position to algebraic notation (e.g., e4, Nf3)
  positionToAlgebraic(position: ChessPosition): string {
    const files = 'abcdefgh';
    return files[position.col] + (8 - position.row);
  }

  // Convert algebraic notation to position
  algebraicToPosition(algebraic: string): ChessPosition {
    const files = 'abcdefgh';
    return {
      col: files.indexOf(algebraic[0]),
      row: 8 - parseInt(algebraic[1])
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
    if (!piece || piece.color !== this.currentPlayer) {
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
    // Make temporary move
    const originalPiece = this.getPiece(to);
    const movingPiece = this.getPiece(from);
    
    this.setPiece(to, movingPiece);
    this.setPiece(from, null);
    
    // Update king position if king moved
    let originalKingPos = this.kingPositions[color];
    if (movingPiece?.type === 'king') {
      this.kingPositions[color] = to;
    }
    
    const inCheck = this.isInCheck(color);
    
    // Restore original position
    this.setPiece(from, movingPiece);
    this.setPiece(to, originalPiece);
    this.kingPositions[color] = originalKingPos;
    
    return inCheck;
  }

  private isInCheck(color: PieceColor): boolean {
    const kingPos = this.kingPositions[color];
    const oppositeColor = color === 'white' ? 'black' : 'white';
    
    // Check if any opponent piece can attack the king
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece && piece.color === oppositeColor) {
          const attacks = this.getAttackingSquares({ row, col }, piece);
          if (attacks.some(pos => pos.row === kingPos.row && pos.col === kingPos.col)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private getAttackingSquares(position: ChessPosition, piece: ChessPiece): ChessPosition[] {
    // Similar to getValidMoves but doesn't filter for check (to avoid infinite recursion)
    switch (piece.type) {
      case 'pawn': return this.getPawnAttacks(position, piece.color);
      case 'rook': return this.getRookMoves(position, piece.color);
      case 'knight': return this.getKnightMoves(position, piece.color);
      case 'bishop': return this.getBishopMoves(position, piece.color);
      case 'queen': return this.getQueenMoves(position, piece.color);
      case 'king': return this.getKingMoves(position, piece.color);
      default: return [];
    }
  }

  private getPawnAttacks(position: ChessPosition, color: PieceColor): ChessPosition[] {
    const attacks: ChessPosition[] = [];
    const direction = color === 'white' ? -1 : 1;

    // Diagonal attacks
    for (const colOffset of [-1, 1]) {
      const attackPos = { row: position.row + direction, col: position.col + colOffset };
      if (this.isValidPosition(attackPos)) {
        attacks.push(attackPos);
      }
    }

    return attacks;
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
        // En passant
        else if (this.enPassantTarget && 
                 capturePos.row === this.enPassantTarget.row && 
                 capturePos.col === this.enPassantTarget.col) {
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

    // Castling moves (simplified - add proper castling logic)
    if (!this.isInCheck(color)) {
      // Add castling moves if conditions are met
      if (this.canCastle(color, 'kingside')) {
        moves.push({ row: position.row, col: position.col + 2 });
      }
      if (this.canCastle(color, 'queenside')) {
        moves.push({ row: position.row, col: position.col - 2 });
      }
    }

    return moves;
  }

  private canCastle(color: PieceColor, side: 'kingside' | 'queenside'): boolean {
    if (!this.castlingRights[color][side]) return false;
    
    const row = color === 'white' ? 7 : 0;
    const kingCol = 4;
    const rookCol = side === 'kingside' ? 7 : 0;
    
    // Check if pieces are in position
    const king = this.getPiece({ row, col: kingCol });
    const rook = this.getPiece({ row, col: rookCol });
    
    if (!king || king.type !== 'king' || !rook || rook.type !== 'rook') return false;
    
    // Check if squares between king and rook are empty
    const start = Math.min(kingCol, rookCol) + 1;
    const end = Math.max(kingCol, rookCol);
    
    for (let col = start; col < end; col++) {
      if (this.getPiece({ row, col })) return false;
    }
    
    return true;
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
    
    // Handle special moves
    let isEnPassant = false;
    let isCastling = false;
    
    // En passant
    if (piece.type === 'pawn' && this.enPassantTarget && 
        to.row === this.enPassantTarget.row && to.col === this.enPassantTarget.col) {
      isEnPassant = true;
      // Remove the captured pawn
      const capturedPawnRow = piece.color === 'white' ? to.row + 1 : to.row - 1;
      this.setPiece({ row: capturedPawnRow, col: to.col }, null);
    }
    
    // Castling
    if (piece.type === 'king' && Math.abs(to.col - from.col) === 2) {
      isCastling = true;
      const rookFromCol = to.col > from.col ? 7 : 0;
      const rookToCol = to.col > from.col ? 5 : 3;
      const rook = this.getPiece({ row: from.row, col: rookFromCol });
      this.setPiece({ row: from.row, col: rookToCol }, rook);
      this.setPiece({ row: from.row, col: rookFromCol }, null);
    }
    
    // Make the move
    this.setPiece(to, piece);
    this.setPiece(from, null);

    // Update castling rights
    if (piece.type === 'king') {
      this.castlingRights[piece.color].kingside = false;
      this.castlingRights[piece.color].queenside = false;
      this.kingPositions[piece.color] = to;
    } else if (piece.type === 'rook') {
      if (from.col === 0) this.castlingRights[piece.color].queenside = false;
      if (from.col === 7) this.castlingRights[piece.color].kingside = false;
    }

    // Set en passant target
    this.enPassantTarget = null;
    if (piece.type === 'pawn' && Math.abs(to.row - from.row) === 2) {
      this.enPassantTarget = { row: (from.row + to.row) / 2, col: from.col };
    }

    // Create move notation
    const notation = this.getMoveNotation(from, to, piece, capturedPiece, isCastling);

    // Add to move history
    const move: ChessMove = {
      from,
      to,
      piece,
      captured: capturedPiece || undefined,
      enPassant: isEnPassant,
      castling: isCastling ? (to.col > from.col ? 'kingside' : 'queenside') : undefined,
      moveNumber: Math.ceil(this.moveHistory.length / 2) + 1,
      notation
    };

    this.moveHistory.push(move);

    // Update game status
    this.updateGameStatus();

    // Switch players
    this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
    
    return true;
  }

  private getMoveNotation(from: ChessPosition, to: ChessPosition, piece: ChessPiece, captured?: ChessPiece, castling?: boolean): string {
    if (castling) {
      return to.col > from.col ? 'O-O' : 'O-O-O';
    }

    let notation = '';
    
    if (piece.type !== 'pawn') {
      notation += piece.type.charAt(0).toUpperCase();
    }
    
    notation += this.positionToAlgebraic(from);
    
    if (captured) {
      notation += 'x';
    }
    
    notation += this.positionToAlgebraic(to);
    
    return notation;
  }

  private updateGameStatus(): void {
    const oppositeColor = this.currentPlayer === 'white' ? 'black' : 'white';
    
    if (this.isInCheck(oppositeColor)) {
      if (this.hasNoValidMoves(oppositeColor)) {
        this.gameStatus = 'checkmate';
      } else {
        this.gameStatus = 'check';
      }
    } else if (this.hasNoValidMoves(oppositeColor)) {
      this.gameStatus = 'stalemate';
    } else {
      this.gameStatus = 'active';
    }
  }

  private hasNoValidMoves(color: PieceColor): boolean {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece && piece.color === color) {
          const moves = this.getValidMoves({ row, col });
          if (moves.length > 0) return false;
        }
      }
    }
    return true;
  }

  getCurrentPlayer(): PieceColor {
    return this.currentPlayer;
  }

  getGameStatus(): string {
    return this.gameStatus;
  }

  getBoard(): (ChessPiece | null)[][] {
    return this.board.map(row => [...row]);
  }

  getMoveHistory(): ChessMove[] {
    return [...this.moveHistory];
  }

  getLastMove(): ChessMove | null {
    return this.moveHistory.length > 0 ? this.moveHistory[this.moveHistory.length - 1] : null;
  }

  // Convert game state to FEN notation
  toFEN(): string {
    let fen = '';
    
    // Board position
    for (let row = 0; row < 8; row++) {
      let emptySquares = 0;
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece) {
          if (emptySquares > 0) {
            fen += emptySquares.toString();
            emptySquares = 0;
          }
          const symbol = piece.type.charAt(0);
          fen += piece.color === 'white' ? symbol.toUpperCase() : symbol.toLowerCase();
        } else {
          emptySquares++;
        }
      }
      if (emptySquares > 0) {
        fen += emptySquares.toString();
      }
      if (row < 7) fen += '/';
    }
    
    // Active color
    fen += ` ${this.currentPlayer.charAt(0)}`;
    
    // Castling rights
    let castling = '';
    if (this.castlingRights.white.kingside) castling += 'K';
    if (this.castlingRights.white.queenside) castling += 'Q';
    if (this.castlingRights.black.kingside) castling += 'k';
    if (this.castlingRights.black.queenside) castling += 'q';
    fen += ` ${castling || '-'}`;
    
    // En passant target
    fen += ` ${this.enPassantTarget ? this.positionToAlgebraic(this.enPassantTarget) : '-'}`;
    
    // Halfmove clock and fullmove number
    fen += ` ${this.halfmoveClock} ${this.fullmoveNumber}`;
    
    return fen;
  }
}