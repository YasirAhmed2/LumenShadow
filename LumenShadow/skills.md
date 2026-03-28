# Skills Configuration

## Project Overview
This is a 2D mobile puzzle platformer game built with React Native (Expo).
The core mechanic is controlling a light source to manipulate shadows that act as platforms.

---

## Core Stack
- React Native (Expo)
- JavaScript (ES6+)
- react-native-svg (rendering game objects)
- react-native-reanimated (smooth animations)
- react-native-gesture-handler (touch controls)
- expo-av (audio system)
- AsyncStorage (local data persistence)

---

## Code Style
- Use clean, modular, reusable components
- Prefer functional components with React hooks
- Keep files small and focused
- Use clear, descriptive naming conventions
- Avoid unnecessary complexity and nested logic
- No inline hacks or quick fixes

---

## Architecture
- Follow structured folder organization:

  assets/      → images, audio
  components/  → reusable UI/game components
  systems/     → core logic (physics, collision, shadow, score)
  screens/     → full screens (GameScreen, Menu, Summary)
  ui/          → buttons, overlays, HUD

- Separate UI, logic, and rendering
- Keep game systems independent and reusable

---

## Game Systems
Implement and maintain separation of concerns:

- Player System (movement, gravity, jump)
- Light System (drag interaction, position tracking)
- Shadow System (dynamic projection rendering)
- Collision System (player vs platforms & shadows)
- Level System (level data, reset, progression)
- Score System (time, deaths, performance)
- Game State Management (play, pause, game over)

---

## Score & Stats System
- Track:
  - Time taken per level
  - Number of deaths
  - Optional: move count

- Calculate performance rating:
  - 3 stars = fast completion, no deaths
  - 2 stars = moderate performance
  - 1 star = completed with mistakes

- Store best scores locally using AsyncStorage
- Only update stored score if performance improves

---

## Audio System
- Use expo-av for playback
- Preload all audio assets before gameplay
- Separate:
  - Background music (looped)
  - Sound effects (event-based)

- Ensure:
  - Seamless looping for music
  - No overlapping sound clutter
  - Optimized memory usage

---

## Audio UX Rules
- Keep sounds subtle and non-intrusive
- Sync audio precisely with player actions
- Maintain immersive ambient experience
- Allow:
  - Music toggle
  - SFX toggle
  - Volume control

---

## Rendering Rules
- Use react-native-svg for shapes and game objects
- Use absolute positioning for layout
- Avoid unnecessary heavy images
- Optimize rendering to prevent frame drops

---

## Animation Rules
- Use react-native-reanimated (preferred)
- Use shared values for smooth motion
- Avoid janky or abrupt transitions
- Keep animations subtle and polished

---

## Performance Rules
- Target smooth 60 FPS gameplay
- Avoid heavy calculations inside render cycles
- Move logic to system files where possible
- Minimize re-renders using memoization if needed

---

## UI/UX Rules
- Maintain a clean, minimal interface
- Use dark theme with glowing accents (blue/purple)
- Provide clear feedback:
  - Win
  - Loss
  - Interaction

- Ensure mobile responsiveness across screen sizes
- Use smooth transitions between screens

---

## Game Loop
- Use efficient update loop (animation frame or equivalent)
- Separate update logic from rendering
- Keep physics calculations lightweight

---

## Code Quality Expectations
- Always output complete working code
- Include all imports and dependencies
- Ensure compatibility with Expo
- Maintain readability and scalability
- Avoid breaking existing structure

---

## Output Expectations (for Antigravity)
- Production-ready code only
- No placeholder logic unless specified
- Modular and reusable components
- Clear separation of concerns
- Well-structured and maintainable files