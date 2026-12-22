# Help video library (2.9.1)

The menu header **? Help** and in-game **? / How to play** dialog defaults to the existing written guide. Choose **Video guides** for five final gameplay recordings and six separately identified showcase and heritage concept films. Videos are full native MP4 with controls; only opening the video library requests posters and only choosing a film opens its stream. The service worker deliberately excludes all Help media from the installation precache. A connection is required to stream; written help remains available offline.

The five tutorials and final Next Shift reel are the finalized user-reviewed videos from 22 Dec 2026. The other showcase clips are previsualisations, not playable releases. No alternative drafts, raw footage, private links or user downloads are included. The Future Myth concept uses the original synthetic rhythm created specifically for its preview, not the separate personal Suno song “Probably”. Check commercial media rights before external distribution.

The kit registry remains unchanged. Video metadata lives in src/ui/help-videos.ts, and the assets in public/help-videos. Closing Help or switching guides releases native video playback and restores the saved audio preferences, without modifying them. The game remains paused while help is open.

To reduce installed-app update delays, Blueprint GLBs also now use on-demand versioned runtime caching instead of a 51 MB install-time download. Previously visited assets work from cache; unvisited models use the existing procedural fallback offline. Photos, icons, core scripts and the writing guide remain install-time assets.
