import React, { useState } from 'react';
import { Award, BarChart3, Clock, Play, Target, Trophy } from 'lucide-react';
import { AchievementCard } from '../components/AchievementCard';
import { NoxMascot } from '../components/NoxMascot';
import type { AchievementItem, Difficulty, PlayerStatistics, RecentGameItem } from '../types/game';
import {
  DIFFICULTIES,
  formatClock,
  formatDateShort,
  formatReadableDuration,
  getDifficultyLabel,
} from '../utils/format';

interface StatisticsScreenProps {
  statistics: PlayerStatistics | null;
  recentGames: RecentGameItem[];
  achievements: AchievementItem[];
  loading: boolean;
  onStartPlaying: () => void;
}

export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({
  statistics,
  recentGames,
  achievements,
  loading,
  onStartPlaying,
}) => {
  const [subTab, setSubTab] = useState<'stats' | 'achievements'>('stats');

  if (loading && !statistics) {
    return (
      <div className="py-12 text-center text-sm text-[var(--text-muted)]">
        Loading your expedition records…
      </div>
    );
  }

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const diffKeys: Difficulty[] = ['easy', 'medium', 'hard', 'extreme'];
  const maxWins = statistics
    ? Math.max(1, ...diffKeys.map((k) => statistics.winsByDifficulty[k] ?? 0))
    : 1;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            Statistics &amp; Awards
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Real persisted performance and unlocked achievements
          </p>
        </div>

        {/* Clean Segmented Sub-Tabs for Stats vs Achievements */}
        <div
          role="tablist"
          aria-label="Statistics sections"
          className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'stats'}
            onClick={() => setSubTab('stats')}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              subTab === 'stats'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Overview &amp; History
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'achievements'}
            onClick={() => setSubTab('achievements')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              subTab === 'achievements'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Achievements ({unlockedCount}/{achievements.length})
            </span>
          </button>
        </div>
      </div>

      {subTab === 'achievements' ? (
        <div className="space-y-4">
          <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-[#0A0A0A]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0}%`,
                background: 'linear-gradient(90deg, var(--accent-gold), var(--accent-orange))',
              }}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((ach) => (
              <AchievementCard key={ach.key} achievement={ach} />
            ))}
          </div>
        </div>
      ) : !statistics || statistics.gamesPlayed === 0 ? (
        <section className="flex flex-col items-center gap-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center">
          <NoxMascot
            mood="idle"
            size="md"
            message="Complete your first secret hunt to record real statistics and personal bests!"
          />
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              No Completed Hunts Yet
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Wins, best score, completion times, and guess history appear here automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartPlaying}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 font-display text-sm font-bold text-[#050505]"
            style={{
              background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
            }}
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Back to Game</span>
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Compact 4-Stat Strip */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Games</span>
                <Target className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                {statistics.gamesPlayed}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{statistics.gamesWon} won</p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Win Rate</span>
                <BarChart3 className="h-4 w-4 text-[var(--accent-warm)]" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--accent-warm)]">
                {statistics.winRate}%
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Avg {statistics.averageGuessesPerWin ?? '—'} guesses
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Best Score</span>
                <Trophy className="h-4 w-4 text-[var(--accent-orange)]" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                {statistics.bestScore.toLocaleString()}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Top: {getDifficultyLabel(statistics.highestDifficultyWon)}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Best Time</span>
                <Clock className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                {formatReadableDuration(statistics.bestTimeMs)}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {statistics.totalGuesses} total guesses
              </p>
            </div>
          </section>

          {/* Wins by Difficulty & Recent History */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Wins by Difficulty */}
            <section className="min-w-0 lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Wins by Difficulty
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {diffKeys.map((key) => {
                const count = statistics.winsByDifficulty[key] ?? 0;
                const pct = Math.round((count / maxWins) * 100);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        {DIFFICULTIES[key].name}
                      </span>
                      <span className="font-mono-num font-bold text-[var(--accent-warm)]">
                        {count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#0A0A0A]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${count === 0 ? 0 : Math.max(5, pct)}%`,
                          background: 'linear-gradient(90deg, var(--accent-gold), var(--accent-orange))',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent History */}
          <section className="min-w-0 lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Recent Games
            </h2>
            {recentGames.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No completed games in history.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-[var(--text-muted)]">
                      <th className="pb-2 font-medium">Mode</th>
                      <th className="pb-2 font-medium">Result</th>
                      <th className="pb-2 font-medium">Secret</th>
                      <th className="pb-2 font-medium">Tries</th>
                      <th className="pb-2 font-medium">Time</th>
                      <th className="pb-2 font-medium text-right">Score</th>
                      <th className="pb-2 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {recentGames.map((g) => (
                      <tr key={g.id}>
                        <td className="py-2 font-medium text-[var(--text-primary)]">
                          {DIFFICULTIES[g.difficulty].name}
                        </td>
                        <td
                          className={`py-2 font-semibold uppercase ${
                            g.status === 'won' ? 'text-[var(--accent-warm)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {g.status}
                        </td>
                        <td className="font-mono-num py-2 text-[var(--text-primary)]">
                          {g.secretNumber}
                        </td>
                        <td className="font-mono-num py-2 text-[var(--text-muted)]">
                          {g.attemptsUsed}
                        </td>
                        <td className="font-mono-num py-2 text-[var(--text-muted)]">
                          {formatClock(g.elapsedTimeMs)}
                        </td>
                        <td className="font-mono-num py-2 text-right font-semibold text-[var(--text-primary)]">
                          {g.status === 'won' ? g.score.toLocaleString() : '—'}
                        </td>
                        <td className="py-2 text-right text-[var(--text-muted)]">
                          {formatDateShort(g.completedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          </div>
        </div>
      )}
    </div>
  );
};
