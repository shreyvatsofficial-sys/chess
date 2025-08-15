import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { History, Trophy, Target, TrendingUp, Calendar, Clock } from 'lucide-react-native';

interface GameHistory {
  id: string;
  opponent: string;
  result: 'win' | 'loss' | 'draw';
  mode: 'ai' | 'multiplayer' | 'practice';
  duration: string;
  moves: number;
  date: string;
  rating_change?: number;
}

export default function HistoryScreen() {
  const [gameHistory, setGameHistory] = useState<GameHistory[]>([]);
  const [stats, setStats] = useState({
    totalGames: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
    currentRating: 1200,
    highestRating: 1200,
  });

  useEffect(() => {
    loadGameHistory();
    calculateStats();
  }, []);

  const loadGameHistory = () => {
    // Mock data - in real app, load from Supabase
    const mockHistory: GameHistory[] = [
      {
        id: '1',
        opponent: 'AI Engine',
        result: 'win',
        mode: 'ai',
        duration: '15:42',
        moves: 34,
        date: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        rating_change: +25,
      },
      {
        id: '2',
        opponent: 'ChessMaster99',
        result: 'loss',
        mode: 'multiplayer',
        duration: '22:18',
        moves: 48,
        date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        rating_change: -18,
      },
      {
        id: '3',
        opponent: 'AI Engine',
        result: 'draw',
        mode: 'ai',
        duration: '28:33',
        moves: 62,
        date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        rating_change: +5,
      },
      {
        id: '4',
        opponent: 'QueenGambit',
        result: 'win',
        mode: 'multiplayer',
        duration: '19:07',
        moves: 41,
        date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        rating_change: +22,
      },
    ];
    
    setGameHistory(mockHistory);
  };

  const calculateStats = () => {
    // Mock stats - calculate from actual game data
    setStats({
      totalGames: 15,
      wins: 8,
      losses: 5,
      draws: 2,
      winRate: 53.3,
      currentRating: 1234,
      highestRating: 1267,
    });
  };

  const getResultColor = (result: string) => {
    switch (result) {
      case 'win': return '#10B981';
      case 'loss': return '#EF4444';
      case 'draw': return '#F59E0B';
      default: return '#6B7280';
    }
  };

  const getResultIcon = (result: string) => {
    switch (result) {
      case 'win': return '✓';
      case 'loss': return '✗';
      case 'draw': return '=';
      default: return '-';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else {
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.headerGradient}
      >
        <History size={24} color="white" />
        <Text style={styles.title}>Game History</Text>
        <Text style={styles.subtitle}>Track your progress and statistics</Text>
      </LinearGradient>

      <ScrollView style={styles.content}>
        {/* Statistics Cards */}
        <View style={styles.statsSection}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Trophy size={20} color="#F59E0B" />
              <Text style={styles.statValue}>{stats.wins}</Text>
              <Text style={styles.statLabel}>Wins</Text>
            </View>
            
            <View style={styles.statCard}>
              <Target size={20} color="#3B82F6" />
              <Text style={styles.statValue}>{stats.winRate}%</Text>
              <Text style={styles.statLabel}>Win Rate</Text>
            </View>
            
            <View style={styles.statCard}>
              <TrendingUp size={20} color="#10B981" />
              <Text style={styles.statValue}>{stats.currentRating}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
          </View>

          <View style={styles.detailedStats}>
            <View style={styles.detailedStatRow}>
              <Text style={styles.detailedStatLabel}>Total Games</Text>
              <Text style={styles.detailedStatValue}>{stats.totalGames}</Text>
            </View>
            <View style={styles.detailedStatRow}>
              <Text style={styles.detailedStatLabel}>Losses</Text>
              <Text style={styles.detailedStatValue}>{stats.losses}</Text>
            </View>
            <View style={styles.detailedStatRow}>
              <Text style={styles.detailedStatLabel}>Draws</Text>
              <Text style={styles.detailedStatValue}>{stats.draws}</Text>
            </View>
            <View style={styles.detailedStatRow}>
              <Text style={styles.detailedStatLabel}>Highest Rating</Text>
              <Text style={styles.detailedStatValue}>{stats.highestRating}</Text>
            </View>
          </View>
        </View>

        {/* Game History */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Recent Games</Text>
          {gameHistory.map((game) => (
            <Pressable key={game.id} style={styles.gameCard}>
              <View style={styles.gameHeader}>
                <View style={styles.gameResult}>
                  <View style={[
                    styles.resultIndicator,
                    { backgroundColor: getResultColor(game.result) }
                  ]}>
                    <Text style={styles.resultIcon}>
                      {getResultIcon(game.result)}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.opponentName}>{game.opponent}</Text>
                    <Text style={styles.gameMode}>{game.mode} • {game.moves} moves</Text>
                  </View>
                </View>
                
                {game.rating_change && (
                  <View style={[
                    styles.ratingChange,
                    { backgroundColor: game.rating_change > 0 ? '#DCFCE7' : '#FEF2F2' }
                  ]}>
                    <Text style={[
                      styles.ratingChangeText,
                      { color: game.rating_change > 0 ? '#166534' : '#DC2626' }
                    ]}>
                      {game.rating_change > 0 ? '+' : ''}{game.rating_change}
                    </Text>
                  </View>
                )}
              </View>
              
              <View style={styles.gameFooter}>
                <View style={styles.gameInfo}>
                  <Clock size={14} color="#6B7280" />
                  <Text style={styles.gameDuration}>{game.duration}</Text>
                </View>
                <View style={styles.gameInfo}>
                  <Calendar size={14} color="#6B7280" />
                  <Text style={styles.gameDate}>{formatDate(game.date)}</Text>
                </View>
              </View>
            </Pressable>
          ))}
          
          {gameHistory.length === 0 && (
            <View style={styles.emptyState}>
              <History size={48} color="#6B7280" />
              <Text style={styles.emptyStateText}>No games played yet</Text>
              <Text style={styles.emptyStateSubtext}>
                Start playing to see your game history here
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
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
    flexDirection: 'row',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    flex: 1,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    position: 'absolute',
    bottom: 8,
    left: 56,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  statsSection: {
    marginBottom: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  detailedStats: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  detailedStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailedStatLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  detailedStatValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  historySection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  gameCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  gameResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultIcon: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  opponentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  gameMode: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  ratingChange: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingChangeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  gameFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gameInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gameDuration: {
    fontSize: 12,
    color: '#6B7280',
  },
  gameDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});