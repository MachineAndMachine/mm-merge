/* MM-MERGE — Suika-style fruit merge with Phaser Matter physics.
   Drop blobs from the top. Same-size blobs merge into bigger blobs. Fill the bin = lose.
*/

MMArcade.config({
  game: "mm-merge",
  leaderboardUrl: "https://mm-arcade-leaderboard.machineandmachine.workers.dev",
  secret: "37361f66cfccb080893d5146a0933a59ab1619b2fb5f9f5733a43e18d94b80f7",
  tracks: [
    { title: "Track 1", src: "audio/track1.mp3" },
    { title: "Track 2", src: "audio/track2.mp3" },
  ],
});

const W = Math.min(window.innerWidth, 480);
const H = window.innerHeight;
const TIERS = [
  { r: 16, color: 0x14f195 },
  { r: 22, color: 0x4be9b3 },
  { r: 30, color: 0x80dac9 },
  { r: 40, color: 0xb6cbd6 },
  { r: 52, color: 0xb29be0 },
  { r: 64, color: 0x9c7be5 },
  { r: 78, color: 0x9968e8 },
  { r: 92, color: 0x9945ff }, // top-tier violet
];
const DEATH_LINE = 100; // y-coord; if a settled blob is above this, game over

class MergeScene extends Phaser.Scene {
  constructor() { super("merge"); }

  create() {
    this.cameras.main.setBackgroundColor("#000000");
    this.matter.world.setBounds(0, 0, W, H);

    // Walls (static)
    const wallStyle = { isStatic: true };
    this.matter.add.rectangle(W / 2, H - 4, W, 8, wallStyle);
    this.matter.add.rectangle(4, H / 2, 8, H, wallStyle);
    this.matter.add.rectangle(W - 4, H / 2, 8, H, wallStyle);

    // Death line (visual)
    this.add.line(W / 2, DEATH_LINE, 0, 0, W, 0, 0x9945ff, 0.4).setLineWidth(1);

    // Score
    this.score = 0;
    this.scoreText = this.add.text(16, 16, "0", { fontSize: "32px", color: "#14f195", fontFamily: "system-ui", fontStyle: "bold" });

    // Cursor preview blob (next to drop)
    this.previewTier = 0;
    this.previewX = W / 2;
    this.previewG = this.add.circle(this.previewX, 40, TIERS[0].r, TIERS[0].color);

    // Input: pointer move sets x, pointer up drops a blob
    this.input.on("pointermove", (p) => {
      this.previewX = Phaser.Math.Clamp(p.x, TIERS[this.previewTier].r + 8, W - TIERS[this.previewTier].r - 8);
      this.previewG.x = this.previewX;
    });
    this.input.on("pointerup", () => this.drop());

    // Music
    MMArcade.music.play();

    // Track all blobs
    this.blobs = new Set();

    // Collision-based merging
    this.matter.world.on("collisionstart", (event) => {
      const pairs = event.pairs;
      for (const pair of pairs) {
        const a = pair.bodyA.gameObject;
        const b = pair.bodyB.gameObject;
        if (!a || !b) continue;
        if (a._tier === undefined || b._tier === undefined) continue;
        if (a._tier !== b._tier) continue;
        if (a._merged || b._merged) continue;
        if (a._tier >= TIERS.length - 1) continue; // max tier, no merge
        a._merged = true; b._merged = true;
        const newTier = a._tier + 1;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        this.blobs.delete(a); this.blobs.delete(b);
        a.destroy(); b.destroy();
        const big = this.spawnBlob(mx, my, newTier, false);
        this.score += (newTier + 1) * 2;
        this.scoreText.setText(String(this.score));
      }
    });

    this.dead = false;
  }

  drop() {
    if (this.dead) return;
    const tier = this.previewTier;
    this.spawnBlob(this.previewX, 40, tier, true);
    this.previewTier = Phaser.Math.Between(0, 3); // small starter blobs only
    this.previewG.setRadius(TIERS[this.previewTier].r);
    this.previewG.fillColor = TIERS[this.previewTier].color;
    // Re-clamp x for new size
    this.previewX = Phaser.Math.Clamp(this.previewX, TIERS[this.previewTier].r + 8, W - TIERS[this.previewTier].r - 8);
    this.previewG.x = this.previewX;
  }

  spawnBlob(x, y, tier, dropped) {
    const t = TIERS[tier];
    const g = this.add.circle(x, y, t.r, t.color);
    this.matter.add.gameObject(g, { shape: { type: "circle", radius: t.r }, restitution: 0.05, friction: 0.8 });
    g._tier = tier;
    g._merged = false;
    g._hasDescended = false;
    this.blobs.add(g);
    return g;
  }

  update() {
    if (this.dead) return;
    for (const b of this.blobs) {
      if (!b || !b.body) continue;
      if (!b._hasDescended && b.y > DEATH_LINE + 20) b._hasDescended = true;
      if (b._hasDescended && b.y > 0 && b.y < DEATH_LINE && Math.abs(b.body.velocity.y) < 0.6) {
        return this.die();
      }
    }
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.cameras.main.shake(180, 0.012);
    MMArcade.music.pause();
    this.time.delayedCall(400, () => {
      MMArcade.showGameOver({
        score: this.score,
        onRestart: () => this.scene.restart(),
      });
    });
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game-container",
  width: W,
  height: H,
  backgroundColor: "#000000",
  physics: { default: "matter", matter: { gravity: { y: 1.0 }, debug: false } },
  scene: [MergeScene],
  scale: { mode: Phaser.Scale.NONE },
});
