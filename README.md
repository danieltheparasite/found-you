# FOUND YOU
### A multiplayer game of tag. Don't get caught.

A real-time, browser-based multiplayer game of tag. Create a room, invite your friends, and see who can survive being chased. No downloads, accounts, or API keys required.

**[PLAY FOUND YOU](https://daniels-tag.vercel.app/)**

---

## THE GAME

- **Create a room** — Generate a unique 5-character room code and invite your friends.
- **Join the chase** — Up to four players can compete in the same session.
- **Dynamic maps** — The playable area scales with the number of players:
  - 2 players: 60 m
  - 3 players: 90 m
  - 4 players: 120 m
- **AI opponent** — Playing alone? A bot joins the game.
- **Real-time movement** — Player positions synchronise 20 times per second.
- **Multiplayer powers** — Use the game's abilities to gain an advantage and avoid getting tagged.

## GETTING STARTED

### Play online

1. Visit **[Found You](https://daniels-tag.vercel.app/)**.
2. One player selects **Create Room**.
3. Share the generated 5-character room code.
4. Up to three other players can join using the code.
5. Start playing.

No account, installation, or API keys needed.

### Run locally

**Requirements:** Node.js 18+

```bash
# Clone the repository
git clone https://github.com/danieltheparasite/found-you.git

# Enter the project directory
cd found-you

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open the local URL provided by Vite.

## DEPLOYMENT

Found You can be deployed for free using Vercel's Hobby plan.

1. Push the complete project to GitHub, including `src` and `public`.
2. Import the repository into [Vercel](https://vercel.com/).
3. Select **Vite** as the framework.
4. Deploy.

The game can then be accessed through your deployed URL.

## HOW MULTIPLAYER WORKS

Found You uses PeerJS to establish connections between players.

- PeerJS's public signalling server helps players discover and connect to one another.
- Game data travels directly between browsers using peer-to-peer connections.
- The room host manages the game timer and tagging logic.
- Player movement is locally responsive, with positions synchronised at approximately 20 updates per second.

### Connection considerations

- The host should have a stable internet connection and keep the game tab visible.
- Players should ideally be in the same geographical region.
- Connection quality affects how responsive tags and abilities feel.
- Only STUN is used for connectivity; networks that require TURN relaying may prevent players from connecting.
- Peer-hosted gameplay is intended for casual play and is not cheat-proof.

## BUILT WITH

- **Vite** — Development and build tooling.
- **TypeScript** — Application logic and type safety.
- **PeerJS** — Peer-to-peer multiplayer connectivity.
- **Three-dimensional assets** — KayKit Dungeon Remastered and Adventurers by Kay Lousberg (CC0).

---

*Made for the thrill of the chase.*

**[PLAY NOW](https://daniels-tag.vercel.app/) · [SOURCE CODE](https://github.com/danieltheparasite/found-you)**
