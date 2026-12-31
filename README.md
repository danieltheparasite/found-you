# Found You: Tag

## Run
Node 18+. `npm install`, then `npm run dev`.

## Play online (no account or keys needed)
1. Push the whole project, including `src` and `public`, to GitHub.
2. Import it into Vercel Hobby (framework: Vite). Deploy.
3. One player presses **Create room** and shares the 5-letter code. Up to 3 others open the same link and press **Join room**.

In a room the map follows the number of players: 2 = 60 m, 3 = 90 m, 4 = 120 m. A lone host gets one bot.

## Keeping it fast
- The host should have the best connection and keep the tab visible, because the host runs the timer and tags.
- Play in the same region. Ping to the host decides how quick tags and powers feel.
- Each player moves their own character instantly; positions sync 20 times a second.

## Limits
PeerJS's free public server introduces players; game data then goes directly between browsers. Only STUN is used, so some school, office or mobile networks cannot connect. Peer hosting is casual and not cheat-proof.

Art: KayKit Dungeon Remastered and Adventurers by Kay Lousberg (CC0).
