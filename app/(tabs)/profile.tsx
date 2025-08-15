import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { User, CreditCard as Edit, Settings, LogOut, Trophy, Target, TrendingUp, Star } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

export default function ProfileScreen() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setIsLoading(true);
    
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      
      if (user) {
        setUser(user);
        
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        
        if (!profileError && profileData) {
          setProfile(profileData);
        }
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.auth.signOut();
            if (error) {
              Alert.alert('Error', 'Failed to sign out');
            }
          },
        },
      ]
    );
  };

  const handleEditProfile = () => {
    Alert.alert('Edit Profile', 'Profile editing coming soon!');
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 1400) return '#10B981';
    if (rating >= 1200) return '#F59E0B';
    return '#6B7280';
  };

  const getRatingTitle = (rating: number) => {
    if (rating >= 1600) return 'Expert';
    if (rating >= 1400) return 'Advanced';
    if (rating >= 1200) return 'Intermediate';
    return 'Beginner';
  };

  if (isLoading || !user || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text>Loading profile...</Text>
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
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <User size={40} color="white" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.username}>{profile.username}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
          </View>
          <Pressable style={styles.editButton} onPress={handleEditProfile}>
            <Edit size={18} color="white" />
          </Pressable>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content}>
        {/* Rating Card */}
        <View style={styles.ratingCard}>
          <View style={styles.ratingHeader}>
            <Star size={24} color={getRatingColor(profile.rating)} />
            <Text style={styles.ratingTitle}>{getRatingTitle(profile.rating)}</Text>
          </View>
          <Text style={styles.ratingValue}>{profile.rating}</Text>
          <Text style={styles.ratingLabel}>Current Rating</Text>
          
          <View style={styles.ratingProgress}>
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill,
                  { 
                    width: `${Math.min((profile.rating / 2000) * 100, 100)}%`,
                    backgroundColor: getRatingColor(profile.rating)
                  }
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {Math.floor((profile.rating / 2000) * 100)}% to Master
            </Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Trophy size={20} color="#F59E0B" />
            <Text style={styles.statValue}>8</Text>
            <Text style={styles.statLabel}>Wins</Text>
          </View>
          
          <View style={styles.statCard}>
            <Target size={20} color="#3B82F6" />
            <Text style={styles.statValue}>53%</Text>
            <Text style={styles.statLabel}>Win Rate</Text>
          </View>
          
          <View style={styles.statCard}>
            <TrendingUp size={20} color="#10B981" />
            <Text style={styles.statValue}>15</Text>
            <Text style={styles.statLabel}>Games</Text>
          </View>
        </View>

        {/* Settings */}
        <View style={styles.settingsSection}>
          <Text style={styles.sectionTitle}>Settings</Text>
          
          <Pressable style={styles.settingItem}>
            <Settings size={20} color="#6B7280" />
            <Text style={styles.settingText}>Game Preferences</Text>
          </Pressable>
          
          <Pressable style={styles.settingItem}>
            <User size={20} color="#6B7280" />
            <Text style={styles.settingText}>Account Settings</Text>
          </Pressable>
          
          <Pressable style={styles.settingItem} onPress={handleSignOut}>
            <LogOut size={20} color="#EF4444" />
            <Text style={[styles.settingText, { color: '#EF4444' }]}>Sign Out</Text>
          </Pressable>
        </View>

        {/* Achievements */}
        <View style={styles.achievementsSection}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          
          <View style={styles.achievementCard}>
            <View style={styles.achievementIcon}>
              <Trophy size={20} color="#F59E0B" />
            </View>
            <View style={styles.achievementInfo}>
              <Text style={styles.achievementTitle}>First Victory</Text>
              <Text style={styles.achievementDescription}>Won your first game</Text>
            </View>
            <Text style={styles.achievementDate}>2 days ago</Text>
          </View>
          
          <View style={[styles.achievementCard, styles.lockedAchievement]}>
            <View style={styles.achievementIcon}>
              <Star size={20} color="#9CA3AF" />
            </View>
            <View style={styles.achievementInfo}>
              <Text style={[styles.achievementTitle, styles.lockedText]}>
                Rising Star
              </Text>
              <Text style={[styles.achievementDescription, styles.lockedText]}>
                Reach 1300 rating
              </Text>
            </View>
            <Text style={[styles.achievementDate, styles.lockedText]}>Locked</Text>
          </View>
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
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  username: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  userEmail: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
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
  ratingCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  ratingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  ratingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  ratingValue: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  ratingLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  ratingProgress: {
    width: '100%',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  settingsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  settingText: {
    fontSize: 16,
    color: '#1F2937',
    flex: 1,
  },
  achievementsSection: {
    marginBottom: 24,
  },
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
  lockedAchievement: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  achievementDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  achievementDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  lockedText: {
    color: '#9CA3AF',
  },
});