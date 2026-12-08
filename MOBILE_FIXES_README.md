# The Green Sash — Android mobile fixes (round 2)

## Files changed
- `src/components/VictoryCredits.tsx` — Credits scroller: removed `backdrop-blur` (re-blurs the live canvas every frame; can stall scrolling on phones), added a touch drag-to-scroll safety net (`useTouchScrollFallback`) that only acts if native panning is blocked.
- `src/index.css` — `.credits-scroll` now always allows `touch-action: pan-y` (previously only inside the game-controls media query), `overscroll-behavior-y: contain`, safe-area padding so the bottom buttons clear gesture bars, and a compact layout for short landscape screens.
- `src/game/audio.ts` — `AudioContext({latencyHint:'playback'})` (bigger Android buffers); convolution reverb now mono/1.7 s instead of stereo/2.3 s (about half of the music CPU cost); music gain and reverb send restored to the original levels (the previous round had made the music quieter); scheduler look-ahead 0.45 s; audio suspends/resumes with app visibility; **fixed a missing `noiseBuffer`** (never created, so footsteps, doors, Lady Bertilak's steps, heavy gate and the YOU DIED sound were silently skipped, and `tsc` failed); removed dead `ambient*` references.
- `android/app/src/main/res/**` — new launcher icon (see below).
- `resources/icon*.png` — 1024 px master, foreground, background and 512 px Play-store versions (usable with `@capacitor/assets`).
- `dist/` — rebuilt.

## Why the old icon never showed
The Capacitor template ships `drawable-v24/ic_launcher_foreground.xml`. The previous patch named its foreground `drawable/ic_launcher_foreground.png`; on API 24+ the `-v24` default wins, so modern phones kept the default icon. The new adaptive layers use unique names (`ic_launcher_gs_*` in `drawable-nodpi/`), and `mipmap-*/ic_launcher*.png` (legacy, round, and the template's foreground PNGs) are overwritten. Adaptive icon includes a monochrome layer (Android 13 themed icons).

## Build the APK
```cmd
npm install
npm run mobile:sync
```
(If `android/` does not exist yet: `npx cap add android` first, then extract this ZIP over the project so the icon resources overwrite the template, then `npm run mobile:sync`.)
Open it with `npm run mobile:android`, then in Android Studio: **Build > Clean Project**, then **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
Or: `cd android && gradlew.bat clean assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.
Uninstall the old app from the phone before installing, so the launcher drops its cached icon.
Optional landscape lock: add `android:screenOrientation="landscape"` to `MainActivity` in `AndroidManifest.xml`.

## Final mobile refinements

- The **Quest Completed / Victory** summary (the screen showing `Time Inside Hautdesert`) now uses its own vertical scroll container, safe-area padding, compact spacing on short landscape displays, and the same touch drag fallback as Credits.
- Added a dedicated **SPRINT** toggle beside **INTERACT** on mobile. When enabled, sprint is available while moving in any direction, not only when the joystick is pushed upward. The existing upward joystick flick remains available as a temporary sprint gesture.
- Sprint lock automatically turns off when stamina reaches zero. The player must tap **SPRINT** again after stamina has recovered to use the lock again.
- Desktop keyboard sprint behavior is unchanged.

To build after replacing the project files, run `npm install`, then `npm run mobile:sync`, then build the APK from Android Studio.
