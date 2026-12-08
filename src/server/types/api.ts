export type PostStatus = 'active' | 'settled';

export interface LeaderboardEntry {
  rank: number;
  clusterId: string;
  label: string;          // Headline word, or "???" when masked
  variants: string[];     // Up to 2 merged variants (empty when masked)
  percent: number;        // 0-100 rounded to 1 decimal
  votes: number;
  masked: boolean;
  isUserGuess: boolean;
}

export interface UserResult {
  rawGuess: string;
  clusterLabel: string;
  rank: number;
  matchPercent: number;
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  isLateEntry: boolean;
  sharedComment: boolean;
}

export interface UserStatsSummary {
  currentStreak: number;
  maxStreak: number;
  totalPlayed: number;
  totalPoints: number;
}

export interface GameStateResponse {
  postStatus: PostStatus;
  dayId: string;
  dayNumber: number;
  question: string;
  totalPlayers: number;
  settlesAt: number;      // Unix ms (createdAt + 24h)
  isLoggedIn: boolean;
  hasPlayed: boolean;
  userResult?: UserResult;
  leaderboard: LeaderboardEntry[]; // Empty if Live & Unplayed
  userStats?: UserStatsSummary;
}

export type PromptCategory =
  | 'Everyday Habits'
  | 'Mild Hot Takes'
  | 'Food & Lifestyle'
  | 'Work/Study'
  | 'Pop Culture';

export interface PromptRecord {
  id: string;
  dayNumber: number;
  question: string;
  category: PromptCategory;
  stickyCommentId: string;
  status: PostStatus;
  createdAt: number;
}

export interface SettledCluster {
  rank: number;
  clusterId: string;
  label: string;
  variants: string[];
  votes: number;
  percent: number;
  createdAt: number;
}

export interface SettledSnapshot {
  dayId: string;
  dayNumber: number;
  settledAt: number;
  totalPlayers: number;
  clusters: SettledCluster[];
}

export interface UserGuessRecord {
  rawGuess: string;
  clusterId: string;
  clusterLabel: string;
  timestamp: number;
  isLateEntry: boolean;
  sharedComment: boolean;
  rank: number;
  matchPercent: number;
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
}

export interface UserStatsRecord {
  currentStreak: number;
  maxStreak: number;
  totalPlayed: number;
  top5Finishes: number;
  totalPoints: number;
  lastPlayedDay: string;
}

export interface GuessRequest {
  guess: string;
}

export interface ReportRequest {
  clusterId: string;
  reason: string;
}
