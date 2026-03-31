import { Audio, type AVPlaybackSource } from "expo-av";

let isConfigured = false;
let backgroundMusicSound: Audio.Sound | null = null;
let jumpSoundEffect: Audio.Sound | null = null;
let gameOverSoundEffect: Audio.Sound | null = null;
let isMusicMuted = false;
let areEffectsMuted = false;

const BACKGROUND_VOLUME = 0.36;
const EFFECT_VOLUME = 0.94;

async function createSound(
  source: AVPlaybackSource,
  options: {
    isLooping?: boolean;
    volume?: number;
    shouldPlay?: boolean;
  } = {},
): Promise<Audio.Sound> {
  const sound = new Audio.Sound();

  await sound.loadAsync(source, {
    isLooping: options.isLooping ?? false,
    volume: options.volume ?? 1,
    shouldPlay: options.shouldPlay ?? false,
  });

  return sound;
}

async function safeUnload(sound: Audio.Sound | null): Promise<void> {
  if (!sound) return;

  try {
    await sound.stopAsync();
  } catch {
    // Intentionally ignored: sound may already be stopped/unloaded.
  }

  try {
    await sound.unloadAsync();
  } catch {
    // Intentionally ignored: sound may already be unloaded.
  }
}

export async function ensureGameAudioConfigured(): Promise<void> {
  if (isConfigured) return;

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
    shouldDuckAndroid: false,
  });

  isConfigured = true;
}

export async function playBackgroundMusicLoop(
  source: AVPlaybackSource,
): Promise<void> {
  await ensureGameAudioConfigured();

  if (!backgroundMusicSound) {
    backgroundMusicSound = await createSound(source, {
      isLooping: true,
      volume: BACKGROUND_VOLUME,
      shouldPlay: !isMusicMuted,
    });

    await backgroundMusicSound.setIsMutedAsync(isMusicMuted);
    return;
  }

  await backgroundMusicSound.setIsLoopingAsync(true);
  await backgroundMusicSound.setVolumeAsync(BACKGROUND_VOLUME);
  await backgroundMusicSound.setIsMutedAsync(isMusicMuted);

  if (isMusicMuted) return;
  await backgroundMusicSound.playAsync();
}

export async function stopBackgroundMusicLoop(): Promise<void> {
  if (!backgroundMusicSound) return;
  try {
    await backgroundMusicSound.stopAsync();
  } catch {
    // Intentionally ignored: stop can fail if already stopped.
  }
}

export async function pauseBackgroundMusicLoop(): Promise<void> {
  if (!backgroundMusicSound) return;
  try {
    await backgroundMusicSound.pauseAsync();
  } catch {
    // Intentionally ignored: pause can fail if not currently active.
  }
}

export async function resumeBackgroundMusicLoop(): Promise<void> {
  if (!backgroundMusicSound || isMusicMuted) return;

  try {
    await backgroundMusicSound.playAsync();
  } catch {
    // Intentionally ignored: resume can fail if not ready yet.
  }
}

export async function setMusicMuted(muted: boolean): Promise<void> {
  isMusicMuted = muted;
  if (!backgroundMusicSound) return;

  await backgroundMusicSound.setIsMutedAsync(muted);
  if (!muted) {
    await backgroundMusicSound.playAsync();
  }
}

export function setEffectsMuted(muted: boolean): void {
  areEffectsMuted = muted;
}

export async function playJumpSoundEffect(
  source: AVPlaybackSource,
): Promise<void> {
  if (areEffectsMuted) return;
  await ensureGameAudioConfigured();

  if (!jumpSoundEffect) {
    jumpSoundEffect = await createSound(source, {
      volume: EFFECT_VOLUME,
    });
  }

  await jumpSoundEffect.setVolumeAsync(EFFECT_VOLUME);
  await jumpSoundEffect.replayAsync();
}

export async function playGameOverSoundEffect(
  source: AVPlaybackSource,
): Promise<void> {
  if (areEffectsMuted) return;
  await ensureGameAudioConfigured();

  if (!gameOverSoundEffect) {
    gameOverSoundEffect = await createSound(source, {
      volume: EFFECT_VOLUME,
    });
  }

  await gameOverSoundEffect.setVolumeAsync(EFFECT_VOLUME);
  await gameOverSoundEffect.replayAsync();
}

export async function unloadGameAudio(): Promise<void> {
  await Promise.all([
    safeUnload(backgroundMusicSound),
    safeUnload(jumpSoundEffect),
    safeUnload(gameOverSoundEffect),
  ]);

  backgroundMusicSound = null;
  jumpSoundEffect = null;
  gameOverSoundEffect = null;
  isMusicMuted = false;
  areEffectsMuted = false;
  isConfigured = false;
}