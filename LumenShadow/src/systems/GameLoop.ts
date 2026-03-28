import { useEffect, useRef } from 'react';

/**
 * useGameLoop
 *
 * Master loop orchestrator running on the JS Thread.
 * Provides a highly consistent DeltaTime (dt) measurement.
 *
 * The updateFn is stabilized via a ref so that changing callbacks
 * (e.g. closures inside GameScreen) never cause the entire loop
 * to restart and skip frames.
 */
export const useGameLoop = (
  updateFn: (deltaTimeMs: number) => void,
  isRunning: boolean = true
): void => {
  // Stabilize the callback — always call the latest version without re-registering rAF.
  // No dep array means this runs after every render, keeping the ref fresh.
  const updateFnRef = useRef<(deltaTimeMs: number) => void>(updateFn);
  useEffect(() => {
    updateFnRef.current = updateFn;
  });

  // Typed as number | null to allow explicit null assignment for reset/cleanup
  const requestRef = useRef<number | null>(null);
  const previousTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isRunning) return;

    const loop = (time: number) => {
      if (previousTimeRef.current !== null) {
        const deltaTime = time - previousTimeRef.current;
        // Clamp max delta to 32ms (~30fps floor) to prevent physics tunneling
        const safeDelta = Math.min(deltaTime, 32);
        updateFnRef.current(safeDelta);
      }
      previousTimeRef.current = time;
      requestRef.current = requestAnimationFrame(loop);
    };

    // Reset timestamp so we don't get a massive delta spike on restart
    previousTimeRef.current = null;
    requestRef.current = requestAnimationFrame(loop);

    return () => {
      if (requestRef.current !== null) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = null;
      }
    };
  }, [isRunning]); // Only restart when isRunning toggles — never on updateFn identity change
};
