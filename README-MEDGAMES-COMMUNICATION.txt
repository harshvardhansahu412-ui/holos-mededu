HOLOS MedGames – Room Communication (Text + Voice)

Included in this update
- Room text chat in the lobby and during live matches.
- Messages are sent through the existing Supabase Realtime room channel; no new database table or SQL migration is required.
- Voice chat uses browser WebRTC peer-to-peer audio, with microphone permission requested only after the player selects “Join voice”.
- Microphone mute/unmute and speaker mute/unmute controls.
- Audio-only communication; no recording is implemented.

Important voice networking note
- This starter implementation uses Google's public STUN endpoint for peer discovery. STUN-only WebRTC does not work on every network. Some players may need a TURN relay to connect through restrictive NATs/firewalls.
- The implementation is a peer mesh intended for small rooms (up to 8 participants). Each participant may create one audio peer connection per other voice-enabled participant. A managed SFU is recommended before scaling to larger rooms.
- No TURN credentials or paid provider is configured. Do not publish private TURN credentials in frontend code. If TURN is added later, use short-lived credentials issued securely by a backend.
- Voice requires HTTPS (the deployed Vercel site qualifies) or localhost, a supported browser, and microphone permission.

Privacy and moderation
- Microphone is off by default and only starts after a player clicks Join voice.
- Leaving the room or turning voice off stops local microphone tracks and closes peer connections.
- Text chat is ephemeral Realtime broadcast and is not persisted in a database.
- This version does not include report/block/moderator tools or chat history persistence; those should be added before opening public rooms.

No Supabase SQL migration is required for this communication update. Existing Supabase Realtime must remain enabled. Existing environment variables and authentication are unchanged.

Testing checklist
1. Open the same room in two different signed-in accounts/devices.
2. Send messages in both directions.
3. Click Join voice on both devices and allow microphone access.
4. Test mute/unmute and speaker controls.
5. Test on mobile and desktop browsers, and on different networks.
6. If signalling connects but audio does not, a TURN relay may be required.
