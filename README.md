# sherd-sea-corsairs

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/isaiahbjork/sherd-sea-corsairs/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/isaiahbjork/sherd-sea-corsairs/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

**Sherd Sea Corsairs** is a pirate game painted like a black-figure vase: clay sea, black glaze ships, added white sails and purple-red for the enemy. Everything is drawn in code on one canvas. There are no image files, and the two period fonts ship in `game/fonts/`.

- **Sailing:** wind from a quarter that shifts, with a no-go wedge for each rig. Point of sail sets the drive (close-hauled to running), and you steer into cat's-paws for gusts. Full canvas tears in a gale.
- **Crew and cargo:** hands split between sails (trim), guns (reload) and repair (mending). Every ton in the hold costs speed (`WEIGHT COSTS SPEED −17%`), and J jettisons the heaviest cargo.
- **Gunnery:** the cannon arc is drawn on the water before you fire, with the gun captain's spread and expected hits. The heel lays the guns: the windward battery reaches further and the leeward one hulls the enemy harder. Rolling broadsides recoil the ship. Round, chain and grape shot each do different work, and a raking shot does 1.7× the damage.
- **The sea:** a 9×7 chart with five waters (gales north, reefs east, convoys south, patrols west) and eight ports, each selling one good and wanting another. The shipwright sells five hull classes (sloop, xebec, brigantine, frigate, galleon), and the tavern has hands, rumours and contracts.
- **Foes:** merchants flee or strike their colours, navy and corsairs tack to lay beam-on, and the flagship comes out once you have made your name.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Keys: A/D helm · W/S canvas · Q/E broadsides · mouse lays the guns, click fires · 1 2 3 crew to sails/guns/repair · R shot · J jettison · M chart · Enter go ashore · , . look round · P pause · N mute.

`mocks/` holds the four art directions tried before this one (Delft tile, storm light, moonlit nocturne and black-figure); mock judging picked black-figure.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000) · AI agents build software for cash rewards</sub>
