import { GoogleGenerativeAI } from '@google/generative-ai';
import { ChessEngine, ChessPosition, ChessPiece, PieceColor } from './chess';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.EXPO_PUBLIC_GEMINI_API_KEY || '');

export interface AIAnalysis {
  bestMove: { from: ChessPosition; to: ChessPosition } | null;
  evaluation: number;
  depth: number;
  explanation: string;
  suggestions: string[];
  difficulty: 'easy' | 'medium' | 'hard';
}

export class GeminiChessAI {
  private model;
  private pieceValues = {
    pawn: 1,
    knight: 3,
    bishop: 3,
    rook: 5,
    queen: 9,
    king: 100
  };

  constructor() {
    this.model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }

  async analyzePosition(engine: ChessEngine, difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Promise<AIAnalysis> {
    try {
      const board = engine.getBoard();
      const currentPlayer = engine.getCurrentPlayer();
      const boardFen = this.boardToFEN(board, currentPlayer);
      const moveHistory = engine.getMoveHistory();
      
      // Get basic analysis first
      const basicAnalysis = this.getBasicAnalysis(engine);
      
      // Use Gemini for strategic analysis
      const prompt = this.createAnalysisPrompt(boardFen, moveHistory, difficulty);
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const geminiAnalysis = response.text();
      
      // Parse Gemini response and combine with basic analysis
      const parsedAnalysis = this.parseGeminiResponse(geminiAnalysis);
      
      return {
        bestMove: basicAnalysis.bestMove,
        evaluation: basicAnalysis.evaluation,
        depth: difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 4,
        explanation: parsedAnalysis.explanation || "Analyzing position...",
        suggestions: parsedAnalysis.suggestions || basicAnalysis.suggestions,
        difficulty
      };
    } catch (error) {
      console.error('Gemini AI error:', error);
      // Fallback to basic analysis
      return this.getBasicAnalysis(engine);
    }
  }

  private createAnalysisPrompt(fen: string, moveHistory: any[], difficulty: string): string {
    const difficultyPrompt = {
      easy: "Provide simple, beginner-friendly analysis focusing on basic tactics.",
      medium: "Provide intermediate analysis with tactical and positional considerations.",
      hard: "Provide advanced analysis including deep strategic concepts and complex variations."
    }[difficulty];

    return `
You are a chess master analyzing a position. Here's the current position in FEN notation: ${fen}

Recent moves: ${moveHistory.slice(-6).map(move => `${move.piece.type} from ${this.positionToAlgebraic(move.from)} to ${this.positionToAlgebraic(move.to)}`).join(', ')}

${difficultyPrompt}

Please analyze this position and provide:
1. A clear explanation of the current position (2-3 sentences)
2. 3-4 strategic suggestions for the current player
3. Key tactical threats or opportunities
4. Overall position assessment (winning/equal/losing for current player)

Format your response as JSON:
{
  "explanation": "Brief position analysis",
  "suggestions": ["suggestion1", "suggestion2", "suggestion3"],
  "threats": ["threat1", "threat2"],
  "assessment": "winning/equal/losing"
}
`;
  }

  private parseGeminiResponse(response: string): { explanation?: string; suggestions?: string[] } {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          explanation: parsed.explanation,
          suggestions: parsed.suggestions || []
        };
      }
      
      // If no JSON, parse manually
      const lines = response.split('\n').filter(line => line.trim());
      return {
        explanation: lines[0] || "Position analyzed",
        suggestions: lines.slice(1, 4).map(line => line.replace(/^[\d\-\*\.\s]+/, ''))
      };
    } catch (error) {
      console.error('Error parsing Gemini response:', error);
      return {
        explanation: "Position requires careful analysis",
        suggestions: ["Control the center", "Develop pieces", "Ensure king safety"]
      };
    }
  }

  private getBasicAnalysis(engine: ChessEngine): AIAnalysis {
    const bestMove = this.findBestMove(engine, 3);
    const evaluation = this.evaluatePosition(engine);
    
    return {
      bestMove,
      evaluation,
      depth: 3,
      explanation: "Basic position analysis",
      suggestions: [
        "Control the center of the board",
        "Develop your pieces early",
        "Protect your king",
        "Look for tactical opportunities"
      ],
      difficulty: 'medium'
    };
  }

  private findBestMove(engine: ChessEngine, depth: number): { from: ChessPosition; to: ChessPosition } | null {
    let bestMove = null;
    let bestScore = -Infinity;
    const currentPlayer = engine.getCurrentPlayer();

    const allMoves = this.getAllPossibleMoves(engine, currentPlayer);

    for (const move of allMoves) {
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
          if (beta <= alpha) break;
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
          if (beta <= alpha) break;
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
    // Basic position evaluation
    if (piece.type === 'pawn') {
      const advancement = piece.color === 'white' ? (7 - position.row) : position.row;
      return advancement * 0.1;
    }
    if (piece.type === 'knight' || piece.type === 'bishop') {
      // Prefer center squares
      const centerDistance = Math.abs(position.row - 3.5) + Math.abs(position.col - 3.5);
      return (7 - centerDistance) * 0.1;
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
    const newEngine = new ChessEngine();
    const board = engine.getBoard();
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        newEngine.setPiece({ row, col }, board[row][col]);
      }
    }

    return newEngine;
  }

  private boardToFEN(board: (ChessPiece | null)[][], currentPlayer: PieceColor): string {
    let fen = '';
    
    for (let row = 0; row < 8; row++) {
      let emptyCount = 0;
      
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        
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
    
    fen += currentPlayer === 'white' ? ' w' : ' b';
    fen += ' KQkq - 0 1'; // Simplified castling and move counters
    
    return fen;
  }

  private pieceToFEN(piece: ChessPiece): string {
    const symbols = {
      white: { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' },
      black: { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' }
    };
    return symbols[piece.color][piece.type];
  }

  private positionToAlgebraic(position: ChessPosition): string {
    const files = 'abcdefgh';
    return files[position.col] + (8 - position.row);
  }

  async getHint(engine: ChessEngine, difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Promise<string> {
    try {
      const analysis = await this.analyzePosition(engine, difficulty);
      if (analysis.bestMove) {
        const piece = engine.getPiece(analysis.bestMove.from);
        return `${analysis.explanation} Try moving ${piece?.type} from ${this.positionToAlgebraic(analysis.bestMove.from)} to ${this.positionToAlgebraic(analysis.bestMove.to)}.`;
      }
      return analysis.explanation;
    } catch (error) {
      console.error('Error getting hint:', error);
      return "Analyze the board for tactical opportunities";
    }
  }
}