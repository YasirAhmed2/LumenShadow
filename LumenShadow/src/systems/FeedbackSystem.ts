export interface FxParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  ageMs: number;
  size: number;
  color: string;
}

let nextParticleId = 1;

export const spawnBurst = (
  x: number,
  y: number,
  count: number,
  color: string,
  speed: number,
): FxParticle[] => {
  const particles: FxParticle[] = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const magnitude = speed * (0.55 + Math.random() * 0.8);

    particles.push({
      id: nextParticleId++,
      x,
      y,
      vx: Math.cos(angle) * magnitude,
      vy: Math.sin(angle) * magnitude - 10,
      lifeMs: 420 + Math.random() * 320,
      ageMs: 0,
      size: 2 + Math.random() * 3,
      color,
    });
  }

  return particles;
};

export const spawnAmbientAroundLight = (x: number, y: number): FxParticle => {
  const angle = Math.random() * Math.PI * 2;
  const radius = 22 + Math.random() * 28;
  return {
    id: nextParticleId++,
    x: x + Math.cos(angle) * radius,
    y: y + Math.sin(angle) * radius,
    vx: (Math.random() - 0.5) * 8,
    vy: -6 - Math.random() * 12,
    lifeMs: 700 + Math.random() * 500,
    ageMs: 0,
    size: 1.5 + Math.random() * 2.5,
    color: "rgba(255, 244, 190, 0.95)",
  };
};

export const updateParticles = (
  particles: FxParticle[],
  deltaTimeMs: number,
): FxParticle[] => {
  const dt = Math.max(0, deltaTimeMs);
  const gravity = 0.0012;

  const updated: FxParticle[] = [];

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const ageMs = p.ageMs + dt;
    if (ageMs >= p.lifeMs) continue;

    const nextVy = p.vy + gravity * dt;

    updated.push({
      ...p,
      ageMs,
      x: p.x + p.vx * (dt / 1000),
      y: p.y + nextVy * (dt / 1000),
      vy: nextVy,
    });
  }

  return updated;
};

export const getShakeOffset = (
  elapsedMs: number,
  durationMs: number,
  amplitude: number,
): number => {
  if (elapsedMs >= durationMs) return 0;

  const t = elapsedMs / durationMs;
  const damping = 1 - t;
  return Math.sin(elapsedMs * 0.085) * amplitude * damping;
};
