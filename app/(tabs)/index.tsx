import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Play, Bot, Users, Lightbulb, RotateCcw } from 'lucide-react-native';
import ChessBoard from '@/components/ChessBoard';
import { ChessEngine, ChessPosition } from '@/lib/chess';
import { ChessAI } from '@/lib/ai';

export default function PlayScreen() {
  const [engine] = useState(() => new ChessEngine());
  const [ai] = useState(() => new ChessAI());
  const [gameMode, setGameMode] = useState<'single' | 'ai' | 'multiplayer' | null>(null);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [gameStatus, setGameStatus] = useState('Select a game mode');
  const [showHint, setShowHint] = useState(false);
  const [aiHint, setAiHint] = useState<string>('');

  const handleMove = (from: ChessPosition, to: ChessPosition) => {
    const success = engine.makeMove(from, to);
    if (success) {
      setIsPlayerTurn(!isPlayerTurn);
      setGameStatus(`${engine.getCurrentPlayer() === 'white' ? 'White' : 'Black'} to move`);
      
      // If playing against AI, make AI move
      if (gameMode === 'ai' && engine.getCurrentPlayer() === 'black') {
        setTimeout(makeAIMove, 1000);
      }
    }
  };

  const makeAIMove = () => {
    const analysis = ai.analyzePosition(engine);
    if (analysis.bestMove) {
      const success = engine.makeMove(analysis.bestMove.from, analysis.bestMove.to);
      if (success) {
        setIsPlayerTurn(true);
        setGameStatus(`${engine.getCurrentPlayer() === 'white' ? 'White' : 'Black'} to move`);
      }
    }
  };

  const startSinglePlayerGame = () => {
    engine.initializeBoard();
    setGameMode('single');
    setIsPlayerTurn(true);
    setGameStatus('White to move');
  };

  const startAIGame = () => {
    engine.initializeBoard();
    setGameMode('ai');
    setIsPlayerTurn(true);
    setGameStatus('White to move - Playing against AI');
  };

  const startMultiplayerGame = () => {
    Alert.alert(
      'Multiplayer Mode',
      'Go to the Players tab to find opponents and send game invitations.',
      [{ text: 'OK' }]
    );
  };

  const getAIHint = () => {
    const hint = ai.getHint(engine);
    setAiHint(hint);
    setShowHint(true);
  };

  const resetGame = () => {
    engine.initializeBoard();
    setIsPlayerTurn(true);
    setGameStatus(gameMode === 'ai' ? 'White to move - Playing against AI' : 'White to move');
    setShowHint(false);
    setAiHint('');
  };

  if (!gameMode) {
    return (
      <SafeAreaView style={styles.container}>
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          style={styles.headerGradient}
        >
          <Text style={styles.title}>Chess Master</Text>
          <Text style={styles.subtitle}>Choose your game mode</Text>
        </LinearGradient>

        <ScrollView style={styles.content}>
          <View style={styles.gameModes}>
            <Pressable
              style={styles.modeCard}
              onPress={startSinglePlayerGame}
            >
              <Play size={32} color="#3B82F6" />
              <Text style={styles.modeTitle}>Practice</Text>
              <Text style={styles.modeDescription}>
                Play locally against yourself or practice moves
              </Text>
            </Pressable>

            <Pressable
              style={styles.modeCard}
              onPress={startAIGame}
            >
              <Bot size={32} color="#10B981" />
              <Text style={styles.modeTitle}>vs AI</Text>
              <Text style={styles.modeDescription}>
                Challenge our advanced AI engine
              </Text>
            </Pressable>

            <Pressable
              style={styles.modeCard}
              onPress={startMultiplayerGame}
            >
              <Users size={32} color="#F59E0B" />
              <Text style={styles.modeTitle}>Multiplayer</Text>
              <Text style={styles.modeDescription}>
                Play against real opponents online
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.gameHeader}>
        <View style={styles.gameInfo}>
          <Text style={styles.gameStatus}>{gameStatus}</Text>
          {gameMode === 'ai' && (
            <Text style={styles.gameMode}>AI Mode</Text>
          )}
        </View>
        <View style={styles.gameActions}>
          <Pressable style={styles.actionButton} onPress={getAIHint}>
            <Lightbulb size={20} color="#F59E0B" />
          </Pressable>
          <Pressable style={styles.actionButton} onPress={resetGame}>
            <RotateCcw size={20} color="#6B7280" />
          </Pressable>
        </View>
      </View>

      <View style={styles.boardContainer}>
        <ChessBoard
          engine={engine}
          onMove={handleMove}
          playerColor="white"
          isPlayerTurn={isPlayerTurn}
        />
      </View>

      {showHint && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>{aiHint}</Text>
          <Pressable
            style={styles.closeHint}
            onPress={() => setShowHint(false)}
          >
            <Text style={styles.closeHintText}>×</Text>
          </Pressable>
        </View>
      )}

      <Pressable
        style={styles.backButton}
        onPress={() => setGameMode(null)}
      >
        <Text style={styles.backButtonText}>Back to Menu</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerGradient: {
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  gameModes: {
    gap: 16,
  },
  modeCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  modeTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 8,
  },
  modeDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  gameInfo: {
    flex: 1,
  },
  gameStatus: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  gameMode: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  gameActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  hintContainer: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  hintText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
  },
  closeHint: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeHintText: {
    fontSize: 18,
    color: '#92400E',
    fontWeight: 'bold',
  },
  backButton: {
    margin: 20,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});