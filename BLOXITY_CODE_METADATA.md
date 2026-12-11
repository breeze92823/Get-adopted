---
canDie: false
hasScore: true
rewards: false
clientDir: .
buildCommand: npm run build
distDir: dist
---

# Get Adopted! — Bloxity integration notes

- **canDie**: no. Nobody gets knocked out; there is no death screen.
- **hasScore**: yes. Leaderboards `adoptions` (Times Adopted), `families` (Families Collected) and `coins` (Richest Kids) are declared by the client (`LEADERBOARDS` in `src/config.js`) and submitted by the game server for verified accounts (`../Get-adopted-backend/src/bloxity.ts`).
- **rewards**: no rewarded ads in the game right now (the plumbing is kept in bloxity.js / the backend for later).
- **Room size**: Bloxity's default seatCap of 50 = the room's maxClients (`ROOM_MAX_CLIENTS` in the backend). Hosted on Bloxity Legion through the matchmaker, so party play and Play with friends work.
- Every player in a room is one of the kids (or a visiting parent); the staff and the families are each client's own NPCs.
- No Gems: nothing in the game is bought with premium currency. Everything costs in-game coins.
