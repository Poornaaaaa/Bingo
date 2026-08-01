🎯 Pc | HyperBingo 5x5 Multiplayer Game
HyperBingo is a high-fidelity, real-time multiplayer 5x5 Bingo web application and interactive gaming platform. Built with vanilla web technologies, WebSockets, and Web Audio API synthesis, it combines live room-based multiplayer synchronization with retro soundscapes, custom SVG line drawing, and dynamic visual celebrations.

✨ Features
🎲 1. Interactive 5x5 Grid & Strike Engine
Randomized Number Matrix: Generate 5x5 boards with numbers 1–25, customizable per player session.
Instant Tile Shuffling: Single-click shuffle button to re-arrange board layout before match start.
Real-Time Strike Lines: Dynamic SVG stroke overlay draws animated strike lines across completed rows, columns, and diagonals.
B-I-N-G-O Progress Bar: Visual letter illuminated tracker (B • I • N • G • O) that fills up as completed lines accumulate.
👥 2. Real-Time WebSocket Multiplayer Rooms
URL Hash Room Sharing: Join or host game rooms effortlessly using room hash codes (e.g., http://localhost:8000/#ROOMCODE).
Live Strike Syncing: Strike actions broadcast instantaneously across all connected players in the same room.
Synchronized Game Resets: Room hosts can initiate board resets that sync instantly to opponents' screens.
🎵 3. Web Audio API Retro Sound Synthesizer
Asset-less Sound Synthesis: Zero external MP3/WAV dependencies; sound frequencies generated directly via JavaScript's AudioContext.
Dynamic Audio Feedback: Distinct retro acoustic chimes for tile taps, line strikes, reset commands, and victory fanfares.
Audio Controls: One-click mute/unmute toggle state persisted across sessions.
🎨 4. Dynamic Themes & Visual Effects
Glassmorphism UI: Premium translucent glass cards, floating ambient background blobs, and backdrop blur filters.
Interactive Background Canvas: HTML5 Canvas running ambient floating particle physics.
Light / Dark Mode Switcher: Seamlessly toggle between dark sci-fi mode and clean light mode.
🎉 5. Victory Celebration & Confetti Engine
Fullscreen Victory Modal: Animated modal popup displaying completed line metrics and match summary.
Custom Confetti System: Dynamic HTML5 Canvas physics engine triggering celebratory multi-colored confetti bursts on victory.
Match Verification: Inspect final board layout and verify opponent lines before starting a new round.
💾 6. State Persistence & Responsive UX
Automatic Progress Saving: Board state, struck tiles, completed lines, and theme preferences saved automatically to localStorage.
Mobile-First Responsive Layout: Optimized touch targets and scales cleanly across smartphones, tablets, and desktop displays.
🛠️ Tech Stack
Component	Technology
Frontend Framework	HTML5 + Vanilla CSS3 (Glassmorphism Utilities)
Logic & Interactivity	Pure JavaScript (ES6+ Vanilla JS)
Real-Time Server	Node.js + Express
Networking & Sockets	WebSockets (ws library) for room broadcasting
Audio Engine	Web Audio API (Frequency & Gain Synthesis)
Graphics & FX	HTML5 <canvas> (Confetti & Background Particles) + SVG
Typography	Google Fonts (Outfit)
