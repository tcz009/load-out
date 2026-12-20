# LOAD OUT phone builds

The iOS and Android apps use the **same** Three.js game and assets as the web version. They load the packaged files, not a copy hosted on a server. The mobile Vite build disables the web service worker and writes to `dist-mobile/`. The regular `dist/`, GitHub Pages and NAS are unchanged. Installs have their own save data; browser saves aren't imported.

## On your Mac
Start in this repo with Node 22 or newer, then run `npm ci`.

| Command | Result |
|---|---|
| `npm run mobile` | Builds the game and syncs both native projects. No phone SDKs needed. |
| `npm run mobile -- android` | Builds an installable **debug APK** in `mobile-output/`. Requires JDK 21 and Android SDK Platform 36 from Android Studio. For upgrades to the same test install, keep the same debug signing key. |
| `npm run mobile -- ios` | Compiles an unsigned **simulator** app. Requires full Xcode 26 or newer. Cannot be installed on an iPhone. |
| `npm run mobile -- all` | Builds both of those outputs from a single game bundle. |
| `npm run mobile -- ios-open` | Syncs the game and opens Xcode for a **real iPhone** install. |

For a real iPhone: connect and trust your iPhone, choose your Apple ID team under **Signing & Capabilities**, select the device and press Run in Xcode. If Xcode cannot register the default bundle ID to your team, use a unique ID for your local build. Configure Developer Mode on the iPhone if prompted. No Apple credentials or signing keys belong in Git. TestFlight/App Store and Google Play releases are not part of these commands.

## GitHub Actions
The optional workflow template is in `scripts/mobile-builds.workflow.yml`. To enable it, copy it to `.github/workflows/mobile-builds.yml` using a GitHub login that can edit Actions workflows. Once enabled, it checks Android and the iOS simulator build on the `mobile-builds` branch. Once the workflow is on the default branch, it can also be run from Actions using **Run workflow**. Choose the optional APK upload if you want to download an Android test build from the run (note the repo is public). The workflow does not sign an iPhone build, deploy a website or upload to app stores.

## Before calling it ready
On each real phone, turn on airplane mode before first launch. Start **First Day, First Deck**, check rotation and drag, play the music and Gaffer audio, then save and quit. Force-close and reopen the app, use **Resume Shift**, and finish the job. Check edge-to-edge menus on Android and verify that tapping cutouts or system gesture areas never hides a control. A successful simulator build does not replace this check.
