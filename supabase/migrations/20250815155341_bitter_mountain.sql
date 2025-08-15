/*
  # Chess Game Database Schema

  1. New Tables
    - `profiles`
      - `id` (uuid, primary key, references auth.users)
      - `username` (text, unique)
      - `rating` (integer, default 1200)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

    - `user_presence`
      - `user_id` (uuid, primary key, references profiles)
      - `online` (boolean, default false)
      - `last_seen` (timestamp)

    - `game_invitations`
      - `id` (uuid, primary key)
      - `from_user` (uuid, references profiles)
      - `to_user` (uuid, references profiles)
      - `status` (text, enum: pending/accepted/declined)
      - `created_at` (timestamp)

    - `games`
      - `id` (uuid, primary key)
      - `white_player` (uuid, references profiles)
      - `black_player` (uuid, references profiles)
      - `status` (text, enum: active/completed/abandoned)
      - `current_position` (text, FEN notation)
      - `move_history` (jsonb)
      - `winner` (uuid, references profiles, nullable)
      - `result` (text, enum: white_wins/black_wins/draw, nullable)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

    - `game_moves`
      - `id` (uuid, primary key)
      - `game_id` (uuid, references games)
      - `player_id` (uuid, references profiles)
      - `move_number` (integer)
      - `move_notation` (text)
      - `position_after` (text, FEN notation)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Add policies for game access and real-time updates
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL,
  rating integer DEFAULT 1200,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read all profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- User presence table
CREATE TABLE IF NOT EXISTS user_presence (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  online boolean DEFAULT false,
  last_seen timestamptz DEFAULT now()
);

ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read all presence"
  ON user_presence
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can manage own presence"
  ON user_presence
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Game invitations table
CREATE TABLE IF NOT EXISTS game_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  to_user uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE game_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their invitations"
  ON game_invitations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = from_user OR auth.uid() = to_user);

CREATE POLICY "Users can create invitations"
  ON game_invitations
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = from_user);

CREATE POLICY "Users can update received invitations"
  ON game_invitations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = to_user);

-- Games table
CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  white_player uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  black_player uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  current_position text DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  move_history jsonb DEFAULT '[]'::jsonb,
  winner uuid REFERENCES profiles(id),
  result text CHECK (result IN ('white_wins', 'black_wins', 'draw')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players can read their games"
  ON games
  FOR SELECT
  TO authenticated
  USING (auth.uid() = white_player OR auth.uid() = black_player);

CREATE POLICY "Players can update their games"
  ON games
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = white_player OR auth.uid() = black_player);

CREATE POLICY "Users can create games"
  ON games
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = white_player OR auth.uid() = black_player);

-- Game moves table
CREATE TABLE IF NOT EXISTS game_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  player_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  move_number integer NOT NULL,
  move_notation text NOT NULL,
  position_after text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE game_moves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read moves from their games"
  ON game_moves
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM games 
      WHERE games.id = game_moves.game_id 
      AND (games.white_player = auth.uid() OR games.black_player = auth.uid())
    )
  );

CREATE POLICY "Players can insert moves in their games"
  ON game_moves
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = player_id 
    AND EXISTS (
      SELECT 1 FROM games 
      WHERE games.id = game_moves.game_id 
      AND (games.white_player = auth.uid() OR games.black_player = auth.uid())
    )
  );

-- Functions and triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at 
  BEFORE UPDATE ON profiles 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_games_updated_at 
  BEFORE UPDATE ON games 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_presence_online ON user_presence(online);
CREATE INDEX IF NOT EXISTS idx_game_invitations_status ON game_invitations(status);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_game_moves_game_id ON game_moves(game_id);