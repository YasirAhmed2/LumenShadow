import { useCallback, useRef, useState } from "react";

export interface ScoreState {
  elapsedMs: number;
  score: number;
  deaths: number;
  isComplete: boolean;
  completedAtMs: number | null;
}

export interface PerformanceRating {
  stars: number;
  label: string;
}

export interface PerformanceRatingConfig {
  perfectMaxTimeMs: number;
  moderateMaxTimeMs: number;
  moderateMaxDeaths: number;
}

export const DEFAULT_PERFORMANCE_RATING_CONFIG: PerformanceRatingConfig = {
  perfectMaxTimeMs: 45000,
  moderateMaxTimeMs: 90000,
  moderateMaxDeaths: 2,
};

const HUD_SYNC_INTERVAL_MS = 100;
const JUMP_BONUS_POINTS = 5;
const HAZARD_CROSS_BONUS_POINTS = 10;

export function createInitialScoreState(): ScoreState {
  return {
    elapsedMs: 0,
    score: 0,
    deaths: 0,
    isComplete: false,
    completedAtMs: null,
  };
}

export function formatElapsedTime(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(safeMs / 60000);
  const seconds = Math.floor((safeMs % 60000) / 1000);
  const centiseconds = Math.floor((safeMs % 1000) / 10);

  const minutePart = String(minutes).padStart(2, "0");
  const secondPart = String(seconds).padStart(2, "0");
  const centisecondPart = String(centiseconds).padStart(2, "0");

  return `${minutePart}:${secondPart}.${centisecondPart}`;
}

export function getDisplayedElapsedMs(scoreState: ScoreState): number {
  return scoreState.completedAtMs ?? scoreState.elapsedMs;
}

export function calculatePerformanceRating(
  elapsedMs: number,
  deaths: number,
  config: PerformanceRatingConfig = DEFAULT_PERFORMANCE_RATING_CONFIG,
): PerformanceRating {
  const safeElapsedMs = Math.max(0, elapsedMs);
  const safeDeaths = Math.max(0, deaths);

  // 3 stars: perfect run (fast and no deaths)
  if (safeElapsedMs <= config.perfectMaxTimeMs && safeDeaths === 0) {
    return { stars: 3, label: "Perfect" };
  }

  // 2 stars: moderate run (reasonable time and limited mistakes)
  if (
    safeElapsedMs <= config.moderateMaxTimeMs &&
    safeDeaths <= config.moderateMaxDeaths
  ) {
    return { stars: 2, label: "Moderate" };
  }

  // 1 star: level completed with visible mistakes
  return { stars: 1, label: "Completed with mistakes" };
}

export function useScoreSystem() {
  const scoreRef = useRef<ScoreState>(createInitialScoreState());
  const [scoreState, setScoreState] = useState<ScoreState>(scoreRef.current);
  const lastHudSyncElapsedMsRef = useRef(0);

  const publish = useCallback(() => {
    setScoreState({ ...scoreRef.current });
  }, []);

  const tick = useCallback((deltaTimeMs: number) => {
    if (scoreRef.current.isComplete) return;

    const safeDelta = Math.max(0, deltaTimeMs);
    scoreRef.current.elapsedMs += safeDelta;

    if (
      scoreRef.current.elapsedMs - lastHudSyncElapsedMsRef.current >=
      HUD_SYNC_INTERVAL_MS
    ) {
      lastHudSyncElapsedMsRef.current = scoreRef.current.elapsedMs;
      publish();
    }
  }, [publish]);

  const registerDeath = useCallback(() => {
    scoreRef.current.deaths += 1;
    const deathPenalty = scoreRef.current.deaths * 5;
    scoreRef.current.score = Math.max(0, scoreRef.current.score - deathPenalty);
    publish();
    return scoreRef.current.deaths;
  }, [publish]);

  const registerJump = useCallback(() => {
    scoreRef.current.score += JUMP_BONUS_POINTS;
    publish();
  }, [publish]);

  const registerHazardCross = useCallback(() => {
    scoreRef.current.score += HAZARD_CROSS_BONUS_POINTS;
    publish();
  }, [publish]);

  const markLevelComplete = useCallback(() => {
    if (scoreRef.current.isComplete) return;

    scoreRef.current.isComplete = true;
    scoreRef.current.completedAtMs = scoreRef.current.elapsedMs;
    publish();
  }, [publish]);

  const reset = useCallback(() => {
    scoreRef.current = createInitialScoreState();
    lastHudSyncElapsedMsRef.current = 0;
    publish();
  }, [publish]);

  const getCurrentScoreState = useCallback(() => scoreRef.current, []);

  return {
    scoreState,
    tick,
    registerJump,
    registerHazardCross,
    registerDeath,
    markLevelComplete,
    reset,
    getCurrentScoreState,
  };
}
