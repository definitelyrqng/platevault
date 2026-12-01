# Orb Collector Simulator — Roblox

A complete, ready-to-launch collector/clicker simulator built on the proven
pet-sim money loop: **collect orbs → sell → upgrade → unlock zones → rebirth.**
No custom models, no paid assets, no plugins. Three scripts and you're live.

---

## 1. What's in the box

This is a **Rojo project**. The filesystem maps straight into Roblox services via
`default.project.json`:

| File | Syncs into Studio as | Instance type |
|------|----------------------|---------------|
| `src/ReplicatedStorage/GameConfig.lua` | `ReplicatedStorage.GameConfig` | **ModuleScript** |
| `src/ServerScriptService/Server.server.lua` | `ServerScriptService.Server` | **Script** |
| `src/StarterPlayerScripts/Client.client.lua` | `StarterPlayer.StarterPlayerScripts.Client` | **LocalScript** |

(The `.server`/`.client` suffixes are how Rojo knows the instance class. You don't
rename anything.) The scripts build the whole world (floor, zones, orbs, sell pad),
the entire UI, and all the RemoteEvents **at runtime** — no Instances by hand.

---

## 2. Sync it in with Rojo (2 minutes)

**One-time:** install the **Rojo plugin** inside Studio (Plugins → Manage Plugins →
search "Rojo", or `rojo plugin install` from a terminal). You've already got the
Rojo CLI.

1. In a terminal, from this folder, start the server:
   ```powershell
   rojo serve
   ```
   It prints something like `Rojo server listening on port 34872`.
2. Open **Roblox Studio** → **New** → **Baseplate** (an empty place is fine — the
   game builds its own floor and spawn).
3. Click the **Rojo** plugin button in the toolbar → **Connect**. The three scripts
   appear in their services instantly, and edits you make to the files sync live.
4. Press **Play** (F5). You spawn in "Grassy Fields" with glowing orbs, a HUD up
   top, and the menu buttons down the left.

> **Build instead of sync?** `rojo build default.project.json -o OrbSim.rbxlx`
> produces a `.rbxlx` place file you can open directly in Studio.

> ⚠️ **Turn on saving before publishing:** Game → **Game Settings** → **Security** →
> enable **Enable Studio Access to API Services**. Without it, DataStores (coin
> saving) won't work when testing in Studio. They always work on the published game.

---

## 3. How the game plays

- **Walk into orbs** to collect them — your 🎒 backpack fills up. **Golden orbs** are rare and worth **25×**.
- **Walk onto the green SELL pad** (or the big **SELL ALL** button) to turn orbs into 💰 coins.
- **🛒 Shop** — Backpack (carry more), Coin Multiplier (earn more), Walk Speed (collect faster), **Luck** (more golden orbs & rare pets).
- **🥚 Pets** — hatch eggs with coins to get pets. **18 pets across 6 rarities** (Common → Mythic). Equip your best (4 slots, more via Gems/pass); each equipped pet boosts coins and **orbits your character**.
- **🗺️ Zones** — **12 zones**; unlock richer ones with coins and teleport between them.
- **🔁 Rebirth** — wipe your run for a **permanent coin multiplier** *and* **💎 Gems**.
- **💎 Prestige Shop** — spend Gems on permanent boosts that survive rebirth (+Coins, +Luck, +Pet Slots).
- **🎁 Daily Reward** — a 7-day streak (coins, gems, boosts; day 7 jackpot).
- **🎟️ Codes** — redeem for free rewards. Starter codes: `RELEASE`, `ORBS`, `LAUNCH`, `CRAZY` (edit them in `GameConfig.Codes`).
- **⚡ Boosts** — timed coin multipliers from codes, daily rewards, and a Robux product.
- **🏆 Leaderboard podium** behind spawn shows the global top coin holders.

Everything is tuned in `GameConfig.lua` — zones, upgrades, pets, eggs, rarities,
rebirth/gems, codes, daily rewards, and boosts. Change one number, the whole game rebalances.

---

## 4. Turn it into Robux 💸

The money comes from the **💎 Store** panel. It's already built and wired — you
just need to create the items on Roblox and paste their IDs into `GameConfig.lua`.
Leave any ID at `0` and that item is safely hidden, so you can launch now and add
monetization later.

### Game passes (one-time perks)
Create at **Creator Dashboard → your game → Associated Items → Passes**:

| Pass | Suggested price | What it does (already coded) |
|------|-----------------|------------------------------|
| x2 Coins | 199 R$ | Doubles coins from every sale |
| Auto Collect | 299 R$ | Collects nearby orbs automatically |
| VIP | 149 R$ | +25% coins, golden trail |
| +250 Backpack | 99 R$ | +250 carry capacity |
| Triple Hatch | 249 R$ | Hatch 3 eggs at once |
| Lucky | 199 R$ | +100% Luck (better goldens & hatches) |
| +2 Pet Slots | 149 R$ | Equip 2 more pets |

Copy each pass's ID into `GameConfig.GamePasses` (the `Id = 0` fields).

### Dev products (repeatable)
Create at **Creator Dashboard → Developer Products**:

| Product | Suggested price | Grants |
|---------|-----------------|--------|
| 10,000 Coins | 99 R$ | 10,000 coins |
| 100,000 Coins | 499 R$ | 100,000 coins |
| 1,000,000 Coins | 1,999 R$ | 1,000,000 coins |
| 50 Gems | 99 R$ | 50 gems |
| 250 Gems | 399 R$ | 250 gems |
| x2 Coins (1 hour) | 149 R$ | 1-hour coin boost |

Copy each product's ID into `GameConfig.DevProducts`. Products showing "Soon"
turn into "Buy" automatically once you add a real ID.

> You also earn **Premium Payouts** passively based on how long Premium members
> play — so retention (the rebirth grind) literally pays you.

---

## 5. Publish

1. **File → Publish to Roblox As…** → Create new → name it, set a genre, save.
2. On the **Creator Dashboard**, open the game → set it to **Public**.
3. Add a good **icon** and **thumbnail** (this is 80% of whether people click).
4. Write a title with searchable words (e.g. *"Orb Collector Simulator 🔮 x2 CODES"*).

---

## 6. Honest expectations

Most Roblox games earn little — the difference is **retention and discovery**.
This game is built on the loop that monetizes, but to actually earn you'll want to:

- Ship **regular updates** (new zones are one line each in `GameConfig`).
- Add **codes**, **daily rewards**, and **limited-time pets/eggs** later (easy extensions).
- Promote it (TikTok clips of big rebirths do numbers).
- Make the **icon/thumbnail** pop — test a few.

Tell me what to build next and I'll extend it: an egg/pet system, redeem codes,
a global leaderboard board in-world, daily rewards, or a trading system.
