# The Green Sash — Android build notes

This branch adds an Android/Capacitor path while keeping the existing Windows/Electron release on `main` unchanged.

## Current mobile controls

- Landscape gameplay layout.
- Left joystick sits inset from the screen edge and is deliberately medium-large.
- Push the joystick upward past its upper threshold to latch sprint on.
- Sprint stays latched while that same finger remains on the joystick, even if the direction changes.
- Lifting the finger releases movement and sprint.
- Interact is on the right.
- Existing HUD sound and pause controls remain at the upper-right.

Keyboard controls are preserved for desktop.

## Build the Android project (Windows)

Requirements: Node.js LTS and Android Studio with an Android SDK installed.

From the repository root on the `mobile-port` branch:

```bash
npm install
npx cap add android
npm run mobile:sync
npm run mobile:android
```

The first `cap add android` creates the native `android/` project locally. To force landscape, open `android/app/src/main/AndroidManifest.xml` and add `android:screenOrientation="landscape"` to the `MainActivity`'s `<activity>` element. Keep the existing theme, launch mode, and config-change attributes.

Then use Android Studio's Build > Build Bundle(s) / APK(s) > Build APK(s), or run:

```bash
cd android
gradlew.bat assembleDebug
```

The debug APK is written under `android/app/build/outputs/apk/debug/`.

After any web-source change, run `npm run mobile:sync` again before building.

## First-device test checklist

1. Confirm the app opens in landscape and the full game remains visible.
2. Check that the joystick is comfortably inset from the lower-left corner and does not cover the quest UI.
3. Walk in all four directions and diagonally; check collision against walls and doors.
4. Push upward past the sprint threshold, then steer sideways without lifting: sprint should remain active.
5. Lift the joystick finger: movement and sprint should stop immediately.
6. Use Interact on the right for the book, carpet, portrait, chest, and NPC interactions.
7. Test pause, resume, sound, map, cutscenes, scene transitions, and death/retry.
8. Play for 10–15 minutes and watch for overheating, battery drain, frame drops, and audio interruptions.

## Notes

- The Android native project is generated locally by Capacitor; this repository branch contains the web-side mobile implementation and build configuration.
- No performance claim is made until the game has been profiled on a real phone. The existing canvas renderer and AI still need device testing.
- Do not merge this branch into `main` until the mobile build and gameplay tests pass.
