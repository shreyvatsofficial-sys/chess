import { ChessEngine, ChessPosition, ChessPiece, PieceColor } from './chess';

export interface AIAnalysis {
  bestMove: { from: ChessPosition; to: ChessPosition } | null;
  evaluation: number;
  depth: number;
  principalVariation: string[];
  suggestions: string[];
}

export class ChessAI {
  private pieceValues = {
    pawn: 1,
    knight: 3,
    bishop: 3,
    rook: 5,
    queen: 9,
    king: 100
  };

  // Position tables for piece-square evaluation
  private pawnTable = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0]
  ];

  analyzePosition(engine: ChessEngine): AIAnalysis {
    const bestMove = this.findBestMove(engine, 3);
    const evaluation = this.evaluatePosition(engine);
    
    return {
      bestMove,
      evaluation,
      depth: 3,
      principalVariation: [],
      suggestions: this.generateSuggestions(engine, bestMove)
    };
  }

  private findBestMove(engine: ChessEngine, depth: number): { from: ChessPosition; to: ChessPosition } | null {
    let bestMove = null;
    let bestScore = -Infinity;
    const currentPlayer = engine.getCurrentPlayer();

    // Get all possible moves for current player
    const allMoves = this.getAllPossibleMoves(engine, currentPlayer);

    for (const move of allMoves) {
      // Create a copy of the engine to test moves
      const testEngine = this.copyEngine(engine);
      if (testEngine.makeMove(move.from, move.to)) {
        const score = this.minimax(testEngine, depth - 1, -Infinity, Infinity, false);
        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
      }
    }

    return bestMove;
  }

  private minimax(engine: ChessEngine, depth: number, alpha: number, beta: number, maximizing: boolean): number {
    if (depth === 0) {
      return this.evaluatePosition(engine);
    }

    const currentPlayer = engine.getCurrentPlayer();
    const allMoves = this.getAllPossibleMoves(engine, currentPlayer);

    if (allMoves.length === 0) {
      // Check if it's checkmate or stalemate
      return maximizing ? -1000 : 1000;
    }

    if (maximizing) {
      let maxEval = -Infinity;
      for (const move of allMoves) {
        const testEngine = this.copyEngine(engine);
        if (testEngine.makeMove(move.from, move.to)) {
          const evaluation = this.minimax(testEngine, depth - 1, alpha, beta, false);
          maxEval = Math.max(maxEval, evaluation);
          alpha = Math.max(alpha, evaluation);
          if (beta <= alpha) break; // Alpha-beta pruning
        }
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of allMoves) {
        const testEngine = this.copyEngine(engine);
        if (testEngine.makeMove(move.from, move.to)) {
          const evaluation = this.minimax(testEngine, depth - 1, alpha, beta, true);
          minEval = Math.min(minEval, evaluation);
          beta = Math.min(beta, evaluation);
          if (beta <= alpha) break; // Alpha-beta pruning
        }
      }
      return minEval;
    }
  }

  private evaluatePosition(engine: ChessEngine): number {
    const board = engine.getBoard();
    let score = 0;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece) {
          const pieceValue = this.pieceValues[piece.type];
          const positionValue = this.getPositionValue(piece, { row, col });
          const totalValue = pieceValue + positionValue;
          
          if (piece.color === 'white') {
            score += totalValue;
          } else {
            score -= totalValue;
          }
        }
      }
    }

    return score;
  }

  private getPositionValue(piece: ChessPiece, position: ChessPosition): number {
    if (piece.type === 'pawn') {
      const row = piece.color === 'white' ? position.row : 7 - position.row;
      return this.pawnTable[row][position.col] / 100;
    }
    return 0;
  }

  private getAllPossibleMoves(engine: ChessEngine, color: PieceColor): { from: ChessPosition; to: ChessPosition }[] {
    const moves: { from: ChessPosition; to: ChessPosition }[] = [];
    const board = engine.getBoard();

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece && piece.color === color) {
          const from = { row, col };
          const validMoves = engine.getValidMoves(from);
          for (const to of validMoves) {
            moves.push({ from, to });
          }
        }
      }
    }

    return moves;
  }

  private copyEngine(engine: ChessEngine): ChessEngine {
    // Create a new engine with the same state
    const newEngine = new ChessEngine();
    const board = engine.getBoard();
    
    // Copy the board state
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        newEngine.setPiece({ row, col }, board[row][col]);
      }
    }

    return newEngine;
  }

  private generateSuggestions(engine: ChessEngine, bestMove: { from: ChessPosition; to: ChessPosition } | null): string[] {
    const suggestions: string[] = [];
    
    if (bestMove) {
      const piece = engine.getPiece(bestMove.from);
      if (piece) {
        suggestions.push(`Consider moving ${piece.type} from ${this.positionToAlgebraic(bestMove.from)} to ${this.positionToAlgebraic(bestMove.to)}`);
      }
    }

    // Add general strategic suggestions
    suggestions.push("Control the center of the board");
    suggestions.push("Develop your pieces early");
    suggestions.push("Protect your king");

    return suggestions;
  }

  private positionToAlgebraic(position: ChessPosition): string {
    const files = 'abcdefgh';
    return files[position.col] + (8 - position.row);
  }

  getHint(engine: ChessEngine): string {
    const analysis = this.analyzePosition(engine);
    if (analysis.bestMove) {
      const piece = engine.getPiece(analysis.bestMove.from);
      return `Try moving ${piece?.type} from ${this.positionToAlgebraic(analysis.bestMove.from)} to ${this.positionToAlgebraic(analysis.bestMove.to)}`;
    }
    return "Analyze the board for tactical opportunities";
  }
}