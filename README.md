# THE GREEN SASH
### A Tale of Hautdesert

*A pixel-art stealth adventure inspired by the world of Arthurian legend.*

**Explore the castle. Find the keys. Claim the Green Sash. Escape unseen.**

## 🎮 Download The Game

[⬇️ Download The Green Sash for Windows](https://github.com/Wiltadw/THE-GREEN-SASH-A-TALE-OF-HAUTDESERT/releases/latest)

[⬇️ Download The Green Sash for Android (.apk)](https://github.com/Wiltadw/THE-GREEN-SASH-A-TALE-OF-HAUTDESERT/releases/download/android-v1.0.0/The-Green-Sash.apk)

For Android: download the APK on your phone, open it, and allow installation from your browser or file manager if Android asks.

Download the Windows installer, run it, and follow the installation instructions.

</div>


## About the Game

**The Green Sash: A Tale of Hautdesert** is a browser-based, pixel-art stealth adventure built with React, TypeScript, Vite, Canvas 2D, and the Web Audio API.

Step into Sir Gawain's shoes as you explore Hautdesert Castle, search for hidden keys, avoid Lady Bertilak, and retrieve the mysterious Green Sash.

The game runs locally. Its gameplay, procedural artwork, and synthesized soundtrack do not require a game server.

## Screenshots

_Add screenshots or a gameplay GIF here._

<!--
To add screenshots:
1. Create a folder named `screenshots` in the repository.
2. Add your images there.
3. Replace this comment with Markdown image links, for example:
   ![Gameplay](screenshots/gameplay.png)
-->

## Download & Install (Windows)

1. Open the **[Releases](../../releases)** page.
2. Download the latest **The Green Sash Setup** `.exe` file.
3. Run the installer and follow the setup steps.
4. Launch **The Green Sash** from the Desktop or Start Menu shortcut.

> **Note:** Download the installer from the Releases page. The source-code ZIP files on GitHub are for developers and are not the normal way to install the game.

The packaged Windows version is intended to run without requiring players to install Node.js or development tools.

## How to Play

Your objective is to find three keys hidden around the castle:

- The green book
- The green carpet
- The Green Sash portrait

Use all three keys to unlock the northern chest and take the sash. Then make your way to the southern gate in the Entrance Hall, leave the castle, and deliver the sash to Lord Bertilak outdoors.

Be careful: **Lady Bertilak is hunting for you.** Use walls, doors, and furniture to break her line of sight and avoid being caught.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Arrow keys | Move |
| `E` | Interact with objects, doors, and characters; advance dialogue |
| `Shift` | Sprint |
| `M` | Toggle the castle floorplan |
| `Escape` | Pause the game |

Audio controls and key bindings are also available in the in-game Settings menu.

## Features

- Pixel-art castle exploration and stealth gameplay
- Procedurally generated artwork and an original synthesized soundtrack
- Enemy patrol and detection behavior
- Interactive objects, keys, doors, and dialogue
- In-game settings for audio, display, and controls
- A standalone local game build; no hosted game server required

## Build From Source

If you want to run or modify the project, you will need:

- A recent [Node.js LTS](https://nodejs.org/) release
- npm (included with Node.js)

Clone the repository:

```bash
git clone https://github.com/Wiltadw/THE-GREEN-SASH-A-TALE-OF-HAUTDESERT.git
cd the-green-sash
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed in the terminal.

### Build the Game

Create the standalone web build:

```bash
npm run build
```

The production output is generated in `dist/`. The Vite configuration uses `vite-plugin-singlefile` to bundle the game into a standalone `dist/index.html`.

### Build the Windows Installer

On Windows, run:

```bash
npm run dist
```

Or double-click `BUILD-INSTALLER.bat`.

The installer output is generated in the `release/` folder. The first build requires an internet connection so npm can download dependencies and Electron Builder can retrieve its required build resources.

The installer is configured to:
- Let the player choose the installation directory
- Create a Desktop shortcut
- Create a Start Menu shortcut

## Offline Notes

- The game itself, its procedural artwork, and its synthesized soundtrack work without a game server or an internet connection.
- The optional Google Fonts stylesheet requires internet access. System fallback fonts are used when offline.
- Game progress is not saved between sessions.
- Browser storage availability may affect whether preferences persist when running the standalone HTML file locally.

## Sound Troubleshooting

If you cannot hear the game:

1. Click **Enable Sound** in the main menu or the in-game sound controls. Browsers may require a user interaction before allowing audio.
2. Open **Settings → Audio & Display**.
3. Click **Restore Audio**, then use **Test Sound**.
4. Check that Master, Music, and Sound Effects volumes are not set to zero.
5. Check that the browser tab, operating-system volume mixer, and selected audio output are not muted.

If audio pauses after switching tabs or locking the screen, click inside the game or use **Enable Sound** again.

## Credits

| Role | Credit |
| --- | --- |
| Director | Sajjad Khorram |
| Design | SleepySaye & Sed MMD |
| Developer | Andrew |

## Technology

- React
- TypeScript
- Vite
- Canvas 2D
- Web Audio API
- Electron
- electron-builder (NSIS)

---

<div align="center">

**The Green Sash: A Tale of Hautdesert**

*Thank you for playing.*

</div>
