import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Users, Send, Check, X, Circle, UserPlus } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface Player {
  id: string;
  username: string;
  rating: number;
  online: boolean;
  lastSeen: string;
}

interface GameInvitation {
  id: string;
  from_user: string;
  to_user: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  from_username: string;
}

export default function PlayersScreen() {
  const [user, setUser] = useState<any>(null);
  const [onlinePlayers, setOnlinePlayers] = useState<Player[]>([]);
  const [gameInvitations, setGameInvitations] = useState<GameInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    checkUser();
    loadOnlinePlayers();
    loadGameInvitations();
    
    // Set up real-time subscriptions
    const playersSubscription = supabase
      .channel('players')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'user_presence' },
        () => loadOnlinePlayers()
      )
      .subscribe();

    const invitationsSubscription = supabase
      .channel('invitations')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'game_invitations' },
        () => loadGameInvitations()
      )
      .subscribe();

    return () => {
      playersSubscription.unsubscribe();
      invitationsSubscription.unsubscribe();
    };
  }, []);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      // Redirect to login or show auth modal
      await signInAnonymously();
    } else {
      setUser(user);
      updatePresence(user.id, true);
    }
  };

  const signInAnonymously = async () => {
    const { data, error } = await supabase.auth.signUp({
      email: `player_${Date.now()}@chess.game`,
      password: 'password123',
    });

    if (error) {
      Alert.alert('Error', 'Failed to create account');
      return;
    }

    if (data.user) {
      setUser(data.user);
      // Create user profile
      await supabase
        .from('profiles')
        .insert([
          {
            id: data.user.id,
            username: `Player${Math.floor(Math.random() * 10000)}`,
            rating: 1200,
          }
        ]);
      
      updatePresence(data.user.id, true);
    }
  };

  const updatePresence = async (userId: string, online: boolean) => {
    await supabase
      .from('user_presence')
      .upsert({
        user_id: userId,
        online,
        last_seen: new Date().toISOString(),
      });
  };

  const loadOnlinePlayers = async () => {
    setIsLoading(true);
    
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id,
        username,
        rating,
        user_presence (
          online,
          last_seen
        )
      `)
      .neq('id', user?.id || '');

    if (error) {
      console.error('Error loading players:', error);
    } else {
      const players = data.map(player => ({
        id: player.id,
        username: player.username,
        rating: player.rating,
        online: player.user_presence?.online || false,
        lastSeen: player.user_presence?.last_seen || new Date().toISOString(),
      }));
      
      setOnlinePlayers(players.sort((a, b) => Number(b.online) - Number(a.online)));
    }
    
    setIsLoading(false);
  };

  const loadGameInvitations = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('game_invitations')
      .select(`
        *,
        from_profile:profiles!from_user(username)
      `)
      .eq('to_user', user.id)
      .eq('status', 'pending');

    if (error) {
      console.error('Error loading invitations:', error);
    } else {
      const invitations = data.map(inv => ({
        ...inv,
        from_username: inv.from_profile.username,
      }));
      setGameInvitations(invitations);
    }
  };

  const sendGameInvitation = async (playerId: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('game_invitations')
      .insert([
        {
          from_user: user.id,
          to_user: playerId,
          status: 'pending',
        }
      ]);

    if (error) {
      Alert.alert('Error', 'Failed to send invitation');
    } else {
      Alert.alert('Success', 'Game invitation sent!');
    }
  };

  const respondToInvitation = async (invitationId: string, accept: boolean) => {
    const { error } = await supabase
      .from('game_invitations')
      .update({ status: accept ? 'accepted' : 'declined' })
      .eq('id', invitationId);

    if (error) {
      Alert.alert('Error', 'Failed to respond to invitation');
    } else {
      if (accept) {
        Alert.alert('Game Starting!', 'Redirecting to game...');
        // Here you would navigate to the game screen
      }
      loadGameInvitations();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadOnlinePlayers(), loadGameInvitations()]);
    setRefreshing(false);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text>Creating your account...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.headerGradient}
      >
        <Users size={24} color="white" />
        <Text style={styles.title}>Online Players</Text>
        <Text style={styles.subtitle}>Find opponents and send challenges</Text>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {gameInvitations.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Game Invitations</Text>
            {gameInvitations.map((invitation) => (
              <View key={invitation.id} style={styles.invitationCard}>
                <View style={styles.invitationInfo}>
                  <Text style={styles.invitationText}>
                    {invitation.from_username} wants to play!
                  </Text>
                  <Text style={styles.invitationTime}>
                    {new Date(invitation.created_at).toLocaleTimeString()}
                  </Text>
                </View>
                <View style={styles.invitationActions}>
                  <Pressable
                    style={[styles.invitationButton, styles.acceptButton]}
                    onPress={() => respondToInvitation(invitation.id, true)}
                  >
                    <Check size={16} color="white" />
                  </Pressable>
                  <Pressable
                    style={[styles.invitationButton, styles.declineButton]}
                    onPress={() => respondToInvitation(invitation.id, false)}
                  >
                    <X size={16} color="white" />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Available Players ({onlinePlayers.filter(p => p.online).length} online)
          </Text>
          {onlinePlayers.map((player) => (
            <View key={player.id} style={styles.playerCard}>
              <View style={styles.playerInfo}>
                <View style={styles.playerHeader}>
                  <Text style={styles.playerName}>{player.username}</Text>
                  <View style={[
                    styles.statusIndicator,
                    { backgroundColor: player.online ? '#10B981' : '#6B7280' }
                  ]}>
                    <Circle size={8} color="white" fill="white" />
                  </View>
                </View>
                <Text style={styles.playerRating}>Rating: {player.rating}</Text>
                {!player.online && (
                  <Text style={styles.playerLastSeen}>
                    Last seen: {new Date(player.lastSeen).toLocaleString()}
                  </Text>
                )}
              </View>
              {player.online && (
                <Pressable
                  style={styles.challengeButton}
                  onPress={() => sendGameInvitation(player.id)}
                >
                  <Send size={16} color="white" />
                </Pressable>
              )}
            </View>
          ))}
          
          {onlinePlayers.length === 0 && (
            <View style={styles.emptyState}>
              <UserPlus size={48} color="#6B7280" />
              <Text style={styles.emptyStateText}>No players found</Text>
              <Text style={styles.emptyStateSubtext}>
                Pull down to refresh or wait for other players to join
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  invitationCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  invitationInfo: {
    flex: 1,
  },
  invitationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400E',
  },
  invitationTime: {
    fontSize: 12,
    color: '#92400E',
    marginTop: 4,
  },
  invitationActions: {
    flexDirection: 'row',
    gap: 8,
  },
  invitationButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: '#10B981',
  },
  declineButton: {
    backgroundColor: '#EF4444',
  },
  playerCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  playerInfo: {
    flex: 1,
  },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerRating: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  playerLastSeen: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  challengeButton: {
    backgroundColor: '#3B82F6',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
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