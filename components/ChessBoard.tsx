import React, { useState, useRef } from 'react';
import { View, StyleSheet, Dimensions, Text, Pressable, Alert } from 'react-native';
import { PanGestureHandler, GestureHandlerRootView, State } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedGestureHandler,
  runOnJS,
  withSpring,
} from 'react-native-reanimated';
import { ChessEngine, ChessPosition, ChessPiece } from '@/lib/chess';

const { width } = Dimensions.get('window');
const BOARD_SIZE = width - 40;
const SQUARE_SIZE = BOARD_SIZE / 8;

interface ChessBoardProps {
  engine: ChessEngine;
  onMove: (from: ChessPosition, to: ChessPosition) => void;
  playerColor: 'white' | 'black';
  isPlayerTurn: boolean;
  highlightedMoves?: ChessPosition[];
}

const pieceSymbols = {
  white: {
    king: '♔',
    queen: '♕',
    rook: '♖',
    bishop: '♗',
    knight: '♘',
    pawn: '♙',
  },
  black: {
    king: '♚',
    queen: '♛',
    rook: '♜',
    bishop: '♝',
    knight: '♞',
    pawn: '♟',
  },
};

export default function ChessBoard({ 
  engine, 
  onMove, 
  playerColor, 
  isPlayerTurn, 
  highlightedMoves = [] 
}: ChessBoardProps) {
  const [selectedPosition, setSelectedPosition] = useState<ChessPosition | null>(null);
  const [validMoves, setValidMoves] = useState<ChessPosition[]>([]);
  const [draggedPiece, setDraggedPiece] = useState<{
    piece: ChessPiece;
    from: ChessPosition;
  } | null>(null);

  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const board = engine.getBoard();

  const getSquareColor = (row: number, col: number): string => {
    const isLight = (row + col) % 2 === 0;
    return isLight ? '#F0D9B5' : '#B58863';
  };

  const isHighlighted = (row: number, col: number): boolean => {
    return highlightedMoves.some(pos => pos.row === row && pos.col === col);
  };

  const isValidMove = (row: number, col: number): boolean => {
    return validMoves.some(pos => pos.row === row && pos.col === col);
  };

  const isSelected = (row: number, col: number): boolean => {
    return selectedPosition?.row === row && selectedPosition?.col === col;
  };

  const handleSquarePress = (row: number, col: number) => {
    if (!isPlayerTurn) return;

    const position = { row, col };
    const piece = engine.getPiece(position);

    if (selectedPosition) {
      if (isValidMove(row, col)) {
        // Make move
        onMove(selectedPosition, position);
        setSelectedPosition(null);
        setValidMoves([]);
      } else if (piece && piece.color === playerColor) {
        // Select new piece
        setSelectedPosition(position);
        setValidMoves(engine.getValidMoves(position));
      } else {
        // Deselect
        setSelectedPosition(null);
        setValidMoves([]);
      }
    } else if (piece && piece.color === playerColor) {
      // Select piece
      setSelectedPosition(position);
      setValidMoves(engine.getValidMoves(position));
    }
  };

  const gestureHandler = useAnimatedGestureHandler({
    onStart: (_, context) => {
      // Store initial position for drag detection
      context.startX = dragX.value;
      context.startY = dragY.value;
    },
    onActive: (event) => {
      dragX.value = event.translationX;
      dragY.value = event.translationY;
    },
    onEnd: (event) => {
      // Calculate drop position
      const dropRow = Math.floor((event.absoluteY - 100) / SQUARE_SIZE); // Adjust for board position
      const dropCol = Math.floor((event.absoluteX - 20) / SQUARE_SIZE);
      
      if (draggedPiece && dropRow >= 0 && dropRow < 8 && dropCol >= 0 && dropCol < 8) {
        runOnJS(handleDrop)(draggedPiece.from, { row: dropRow, col: dropCol });
      }
      
      // Reset drag position
      dragX.value = withSpring(0);
      dragY.value = withSpring(0);
      runOnJS(setDraggedPiece)(null);
    },
  });

  const handleDrop = (from: ChessPosition, to: ChessPosition) => {
    const validMoves = engine.getValidMoves(from);
    const isValid = validMoves.some(move => move.row === to.row && move.col === to.col);
    
    if (isValid) {
      onMove(from, to);
    }
  };

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: dragX.value },
        { translateY: dragY.value },
      ],
    };
  });

  const renderSquare = (row: number, col: number) => {
    const piece = board[row][col];
    const adjustedRow = playerColor === 'black' ? 7 - row : row;
    const adjustedCol = playerColor === 'black' ? 7 - col : col;

    return (
      <Pressable
        key={`${row}-${col}`}
        style={[
          styles.square,
          { backgroundColor: getSquareColor(adjustedRow, adjustedCol) },
          isSelected(row, col) && styles.selectedSquare,
          isHighlighted(row, col) && styles.highlightedSquare,
        ]}
        onPress={() => handleSquarePress(row, col)}
      >
        {isValidMove(row, col) && (
          <View style={styles.validMoveIndicator} />
        )}
        {piece && (
          <PanGestureHandler 
            onGestureEvent={gestureHandler}
            enabled={isPlayerTurn && piece.color === playerColor}
          >
            <Animated.View style={[styles.pieceContainer, animatedStyle]}>
              <Text style={styles.piece}>
                {pieceSymbols[piece.color][piece.type]}
              </Text>
            </Animated.View>
          </PanGestureHandler>
        )}
      </Pressable>
    );
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.board}>
        {Array.from({ length: 8 }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: 8 }, (_, col) => renderSquare(row, col))}
          </View>
        ))}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    borderWidth: 2,
    borderColor: '#8B4513',
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  selectedSquare: {
    backgroundColor: '#FFD700',
  },
  highlightedSquare: {
    backgroundColor: '#90EE90',
  },
  validMoveIndicator: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00FF00',
    opacity: 0.7,
  },
  pieceContainer: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  piece: {
    fontSize: 32,
    textAlign: 'center',
  },
});