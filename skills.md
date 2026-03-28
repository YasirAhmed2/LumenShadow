# Skills Configuration

## Core Stack
- React Native (Expo)
- JavaScript (ES6+)
- react-native-svg
- react-native-reanimated
- react-native-gesture-handler

## Code Style
- Clean, modular, reusable components
- Functional components with hooks
- Descriptive naming
- No unnecessary complexity

## Architecture
- Folder structure:
  - components/
  - systems/
  - screens/
  - ui/
  - assets/

## Game Systems
- Player system
- Light system
- Shadow system
- Collision system
- Level system
- Score system
- Game state management

## Score & Stats System
- Track:
  - Time taken per level
  - Number of deaths
  - Moves (optional)
- Store best score locally
- Calculate performance rating (e.g., 1–3 stars)

## UI/UX Rules
- Clean minimal UI
- Smooth transitions between screens
- Clear feedback (win/lose)
- Mobile-first responsive layout

## Rendering Rules
- Use react-native-svg
- Optimize rendering performance
- Avoid unnecessary re-renders

## Animation Rules
- Use reanimated shared values
- Smooth transitions (no jank)

## Performance Rules
- Optimize for 60 FPS
- Avoid heavy computations in render loop

## Audio System
- Use expo-av for sound playback
- Preload all sounds for performance
- Separate music and sound effects control
- Add volume control (music + SFX)
- Ensure seamless looping for background music

## Audio UX Rules
- Keep sounds subtle and not annoying
- Sync sound with player actions
- Avoid overlapping excessive sounds
- Maintain immersive experience


## Output Expectations
- Production-ready code
- Fully working components
- Clean structure and scalability