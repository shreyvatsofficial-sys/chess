import { supabase } from './supabase';
import { ChessEngine, ChessPosition, ChessMove, GameState, PieceColor } from './chess';

export interface MultiplayerGame {
  id: string;
  white_player: string;
  black_player: string;
  white_username?: string;
  black_username?: string;
  status: 'active' | 'completed' | 'abandoned';
  current_position: string; // FEN notation
  move_history: ChessMove[];
  winner?: string;
  result?: 'white_wins' | 'black_wins' | 'draw';
  created_at: string;
  updated_at: string;
}

export interface GameMove {
  id: string;
  game_id: string;
  player_id: string;
  move_number: number;
  move_notation: string;
  position_after: string;
  from_position: ChessPosition;
  to_position: ChessPosition;
  created_at: string;
}

export class RealtimeGameService {
  private engine: ChessEngine;
  private currentGame: MultiplayerGame | null = null;
  private currentUserId: string | null = null;
  private playerColor: PieceColor | null = null;
  private gameSubscription: any = null;
  private moveSubscription: any = null;
  
  // Event callbacks
  private onGameStateChange: ((gameState: GameState) => void) | null = null;
  private onOpponentMove: ((move: ChessMove) => void) | null = null;
  private onGameEnd: ((result: { winner?: PieceColor; reason: string }) => void) | null = null;
  private onError: ((error: string) => void) | null = null;

  constructor() {
    this.engine = new ChessEngine();
  }

  // Set event handlers
  setEventHandlers(handlers: {
    onGameStateChange?: (gameState: GameState) => void;
    onOpponentMove?: (move: ChessMove) => void;
    onGameEnd?: (result: { winner?: PieceColor; reason: string }) => void;
    onError?: (error: string) => void;
  }) {
    this.onGameStateChange = handlers.onGameStateChange || null;
    this.onOpponentMove = handlers.onOpponentMove || null;
    this.onGameEnd = handlers.onGameEnd || null;
    this.onError = handlers.onError || null;
  }

  // Create a new game from accepted invitation
  async createGameFromInvitation(invitationId: string): Promise<MultiplayerGame | null> {
    try {
      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Not authenticated');
      
      this.currentUserId = user.id;

      // Get invitation details
      const { data: invitation, error: invError } = await supabase
        .from('game_invitations')
        .select(`
          *,
          from_profile:profiles!from_user(id, username),
          to_profile:profiles!to_user(id, username)
        `)
        .eq('id', invitationId)
        .single();

      if (invError || !invitation) throw new Error('Invitation not found');

      // Determine player colors (inviter is white, invitee is black)
      const whitePlayer = invitation.from_user;
      const blackPlayer = invitation.to_user;

      // Create game record
      const { data: game, error: gameError } = await supabase
        .from('games')
        .insert([
          {
            white_player: whitePlayer,
            black_player: blackPlayer,
            status: 'active',
            current_position: this.engine.toFEN(),
            move_history: []
          }
        ])
        .select(`
          *,
          white_profile:profiles!white_player(username),
          black_profile:profiles!black_player(username)
        `)
        .single();

      if (gameError || !game) throw new Error('Failed to create game');

      // Update invitation status
      await supabase
        .from('game_invitations')
        .update({ status: 'accepted' })
        .eq('id', invitationId);

      // Set up game state
      this.currentGame = {
        id: game.id,
        white_player: game.white_player,
        black_player: game.black_player,
        white_username: game.white_profile?.username,
        black_username: game.black_profile?.username,
        status: game.status,
        current_position: game.current_position,
        move_history: game.move_history || [],
        created_at: game.created_at,
        updated_at: game.updated_at
      };

      this.playerColor = this.currentUserId === whitePlayer ? 'white' : 'black';
      this.engine.initializeBoard();

      // Set up real-time subscriptions
      await this.setupRealtimeSubscriptions();

      return this.currentGame;
    } catch (error: any) {
      this.onError?.(`Failed to create game: ${error.message}`);
      return null;
    }
  }

  // Join an existing game
  async joinGame(gameId: string): Promise<boolean> {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Not authenticated');
      
      this.currentUserId = user.id;

      const { data: game, error: gameError } = await supabase
        .from('games')
        .select(`
          *,
          white_profile:profiles!white_player(username),
          black_profile:profiles!black_player(username)
        `)
        .eq('id', gameId)
        .single();

      if (gameError || !game) throw new Error('Game not found');

      // Check if user is part of this game
      if (game.white_player !== user.id && game.black_player !== user.id) {
        throw new Error('Not authorized to join this game');
      }

      this.currentGame = {
        id: game.id,
        white_player: game.white_player,
        black_player: game.black_player,
        white_username: game.white_profile?.username,
        black_username: game.black_profile?.username,
        status: game.status,
        current_position: game.current_position,
        move_history: game.move_history || [],
        created_at: game.created_at,
        updated_at: game.updated_at
      };

      this.playerColor = this.currentUserId === game.white_player ? 'white' : 'black';

      // Load game state into engine
      if (game.current_position) {
        this.loadGameFromFEN(game.current_position);
      }

      // Load move history
      if (game.move_history && game.move_history.length > 0) {
        this.engine.loadGameState({
          moveHistory: game.move_history,
          currentPlayer: game.move_history.length % 2 === 0 ? 'white' : 'black'
        });
      }

      // Set up real-time subscriptions
      await this.setupRealtimeSubscriptions();

      // Notify about current game state
      this.onGameStateChange?.(this.engine.getGameState());

      return true;
    } catch (error: any) {
      this.onError?.(`Failed to join game: ${error.message}`);
      return false;
    }
  }

  // Set up real-time subscriptions for game updates
  private async setupRealtimeSubscriptions(): Promise<void> {
    if (!this.currentGame) return;

    // Subscribe to game updates
    this.gameSubscription = supabase
      .channel(`game:${this.currentGame.id}`)
      .on('postgres_changes', 
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'games',
          filter: `id=eq.${this.currentGame.id}`
        },
        (payload) => this.handleGameUpdate(payload.new)
      )
      .subscribe();

    // Subscribe to new moves
    this.moveSubscription = supabase
      .channel(`moves:${this.currentGame.id}`)
      .on('postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'game_moves',
          filter: `game_id=eq.${this.currentGame.id}`
        },
        (payload) => this.handleNewMove(payload.new)
      )
      .subscribe();
  }

  // Handle game updates from other player
  private handleGameUpdate(updatedGame: any): void {
    if (!this.currentGame) return;

    this.currentGame.status = updatedGame.status;
    this.currentGame.current_position = updatedGame.current_position;
    this.currentGame.move_history = updatedGame.move_history || [];
    this.currentGame.winner = updatedGame.winner;
    this.currentGame.result = updatedGame.result;

    // Update engine state
    if (updatedGame.current_position) {
      this.loadGameFromFEN(updatedGame.current_position);
    }

    // Check for game end
    if (updatedGame.status === 'completed') {
      this.onGameEnd?.({
        winner: updatedGame.result === 'white_wins' ? 'white' : 
                updatedGame.result === 'black_wins' ? 'black' : undefined,
        reason: updatedGame.result === 'draw' ? 'Draw' : 'Checkmate'
      });
    }

    this.onGameStateChange?.(this.engine.getGameState());
  }

  // Handle new move from opponent
  private handleNewMove(newMove: any): void {
    if (!this.currentGame || newMove.player_id === this.currentUserId) return;

    const move: ChessMove = {
      from: newMove.from_position,
      to: newMove.to_position,
      piece: this.engine.getPiece(newMove.from_position)!,
      moveNumber: newMove.move_number,
      notation: newMove.move_notation
    };

    // Apply move to local engine
    const success = this.engine.makeMove(newMove.from_position, newMove.to_position);
    
    if (success) {
      this.onOpponentMove?.(move);
      this.onGameStateChange?.(this.engine.getGameState());
    }
  }

  // Make a move in the current game
  async makeMove(from: ChessPosition, to: ChessPosition): Promise<boolean> {
    if (!this.currentGame || !this.currentUserId) {
      this.onError?.('No active game');
      return false;
    }

    // Check if it's player's turn
    const currentPlayer = this.engine.getCurrentPlayer();
    if (currentPlayer !== this.playerColor) {
      this.onError?.('Not your turn');
      return false;
    }

    // Validate and make move locally first
    const piece = this.engine.getPiece(from);
    if (!piece) {
      this.onError?.('No piece at source position');
      return false;
    }

    const success = this.engine.makeMove(from, to);
    if (!success) {
      this.onError?.('Invalid move');
      return false;
    }

    try {
      const moveNumber = Math.floor(this.engine.getMoveHistory().length / 2) + 1;
      const lastMove = this.engine.getLastMove()!;
      const newFEN = this.engine.toFEN();

      // Save move to database
      const { error: moveError } = await supabase
        .from('game_moves')
        .insert([
          {
            game_id: this.currentGame.id,
            player_id: this.currentUserId,
            move_number: moveNumber,
            move_notation: lastMove.notation,
            position_after: newFEN,
            from_position: from,
            to_position: to
          }
        ]);

      if (moveError) throw moveError;

      // Update game record
      const gameStatus = this.engine.getGameStatus();
      let updateData: any = {
        current_position: newFEN,
        move_history: this.engine.getMoveHistory(),
        updated_at: new Date().toISOString()
      };

      // Handle game end
      if (gameStatus === 'checkmate') {
        updateData.status = 'completed';
        updateData.winner = this.currentUserId;
        updateData.result = this.playerColor === 'white' ? 'white_wins' : 'black_wins';
      } else if (gameStatus === 'stalemate') {
        updateData.status = 'completed';
        updateData.result = 'draw';
      }

      const { error: gameError } = await supabase
        .from('games')
        .update(updateData)
        .eq('id', this.currentGame.id);

      if (gameError) throw gameError;

      // Update local game state
      this.currentGame.current_position = newFEN;
      this.currentGame.move_history = this.engine.getMoveHistory();

      this.onGameStateChange?.(this.engine.getGameState());

      return true;
    } catch (error: any) {
      // Rollback local move on error
      // Note: In a production app, you'd want more sophisticated rollback
      this.onError?.(`Failed to save move: ${error.message}`);
      return false;
    }
  }

  // Load game state from FEN notation
  private loadGameFromFEN(fen: string): void {
    // This is a simplified FEN parser - in production you'd want a more robust implementation
    const parts = fen.split(' ');
    const position = parts[0];
    const activeColor = parts[1] === 'w' ? 'white' : 'black';

    // Parse board position
    const board: any[][] = Array(8).fill(null).map(() => Array(8).fill(null));
    const rows = position.split('/');
    
    for (let row = 0; row < 8; row++) {
      let col = 0;
      for (let char of rows[row]) {
        if (char >= '1' && char <= '8') {
          col += parseInt(char);
        } else {
          const piece = this.charToPiece(char);
          board[row][col] = piece;
          col++;
        }
      }
    }

    // Load into engine
    this.engine.loadGameState({
      board,
      currentPlayer: activeColor
    });
  }

  private charToPiece(char: string): any {
    const pieceMap: { [key: string]: { type: string, color: string } } = {
      'K': { type: 'king', color: 'white' },
      'Q': { type: 'queen', color: 'white' },
      'R': { type: 'rook', color: 'white' },
      'B': { type: 'bishop', color: 'white' },
      'N': { type: 'knight', color: 'white' },
      'P': { type: 'pawn', color: 'white' },
      'k': { type: 'king', color: 'black' },
      'q': { type: 'queen', color: 'black' },
      'r': { type: 'rook', color: 'black' },
      'b': { type: 'bishop', color: 'black' },
      'n': { type: 'knight', color: 'black' },
      'p': { type: 'pawn', color: 'black' }
    };
    
    return pieceMap[char] || null;
  }

  // Get current game info
  getCurrentGame(): MultiplayerGame | null {
    return this.currentGame;
  }

  getPlayerColor(): PieceColor | null {
    return this.playerColor;
  }

  isPlayerTurn(): boolean {
    return this.engine.getCurrentPlayer() === this.playerColor;
  }

  getEngine(): ChessEngine {
    return this.engine;
  }

  // Resign from current game
  async resignGame(): Promise<boolean> {
    if (!this.currentGame || !this.currentUserId) return false;

    try {
      const opponentWins = this.playerColor === 'white' ? 'black_wins' : 'white_wins';
      const winner = this.playerColor === 'white' ? this.currentGame.black_player : this.currentGame.white_player;

      const { error } = await supabase
        .from('games')
        .update({
          status: 'completed',
          result: opponentWins,
          winner: winner,
          updated_at: new Date().toISOString()
        })
        .eq('id', this.currentGame.id);

      if (error) throw error;

      this.onGameEnd?.({
        winner: this.playerColor === 'white' ? 'black' : 'white',
        reason: 'Resignation'
      });

      return true;
    } catch (error: any) {
      this.onError?.(`Failed to resign: ${error.message}`);
      return false;
    }
  }

  // Clean up subscriptions
  cleanup(): void {
    if (this.gameSubscription) {
      supabase.removeChannel(this.gameSubscription);
      this.gameSubscription = null;
    }
    
    if (this.moveSubscription) {
      supabase.removeChannel(this.moveSubscription);
      this.moveSubscription = null;
    }
    
    this.currentGame = null;
    this.currentUserId = null;
    this.playerColor = null;
  }

  // Get game history for a user
  async getUserGameHistory(userId?: string): Promise<MultiplayerGame[]> {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Not authenticated');

      const targetUserId = userId || user.id;

      const { data: games, error } = await supabase
        .from('games')
        .select(`
          *,
          white_profile:profiles!white_player(username),
          black_profile:profiles!black_player(username)
        `)
        .or(`white_player.eq.${targetUserId},black_player.eq.${targetUserId}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return games.map(game => ({
        id: game.id,
        white_player: game.white_player,
        black_player: game.black_player,
        white_username: game.white_profile?.username,
        black_username: game.black_profile?.username,
        status: game.status,
        current_position: game.current_position,
        move_history: game.move_history || [],
        winner: game.winner,
        result: game.result,
        created_at: game.created_at,
        updated_at: game.updated_at
      }));
    } catch (error: any) {
      this.onError?.(`Failed to load game history: ${error.message}`);
      return [];
    }
  }
}