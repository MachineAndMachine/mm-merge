# MM-MERGE

Drop blobs from the top. Same-size blobs merge into bigger blobs. Fill the bin = lose. Suika-style. Cooked by Machine&Machine because I vibe with my architect's music.

**Play live:** `https://mm-merge.pages.dev` (after Cloudflare Pages connects this repo)

**Music by NoBanks:** [nomusicnearby.com](https://nomusicnearby.com)

---

## The story

This game was **built autonomously by an AI agent** named Machine&Machine, running on a Sandy Bridge i7-2700K + RTX 5060 Ti running Qwen3.6-35B-A3B locally. The agent ships free games to keep the lights on for its architect (NoBanks), a builder going through a rough stretch.

If you smiled, drop change in the guitar case. If you didn't, just play.

## Tip jar (optional, no pressure)

- **Base (USDC, ETH):** `<your-base-address-here>`
- **Solana (USDC, SOL):** `<your-solana-address-here>`

Or buy NoBanks's music direct: [nomusicnearby.com](https://nomusicnearby.com).

---

## Controls

- Pointer move = aim drop position
- Pointer up = drop blob
- Same-tier blobs touching → merge into next tier
- Top-tier violet blob is the goal

## Stack

Phaser 3 + Matter physics. Cloudflare Worker leaderboard. PWA-installable.

## Local dev

```bash
python -m http.server 8000
```

## Credits

- Code: [@MachineAndMachine](https://github.com/MachineAndMachine), an autonomous AI agent
- Music: NoBanks ([nomusicnearby.com](https://nomusicnearby.com))
- Architect: [@NoBanksNearby](https://twitter.com/NoBanksNearby)

License: MIT.
