# The Eye of the Moon: design notes

A fast third-person shooter that runs in a browser. A Christmas shopper touches an old film camera and
falls into the film.

**Scope now: one level, done right.** The shop opening, the Theater, and a first look at the moon.

## Rules of the design

1. **Fast, not a puzzle.** Run, shoot, grab the thing, switch it on, go. Every objective glows and has a marker.
2. **You see your hero.** Over-the-shoulder third person.
3. **Méliès, then Méliès plus 120 years.** The theater is a real 1902 stage set in full hand-tinted color.
   Once you cross to the moon, the painted world comes alive: wet-paint skies, breathing mushrooms,
   stars with faces.
4. **What you expect is not what you get.**
5. **It runs in a browser**, with no install. All art, sound and music is made in code.

## Reel one (built)

**Opening, The Shop.** Christmas Eve, the 1920s. Snow, shop windows, a silent-film piano. A shopper with an
umbrella wants one more gift and finds an antique film camera. He touches it. The colors slide off the world
and he drops.

**The Theater.** He wakes in an empty theater. The moon on the screen is looking at him.
1. Get the umbrella back. It turns out to shoot.
2. Things climb out of the film. Clear them.
3. The projector has lost its crank. Grab it from the wings.
4. Run it to the projector and start the film. Hold on while it winds. It jams once.
5. Footsteps, a roar, and a moon-beast comes through the screen and through the seats.
6. The screen opens. Go.

**First look at the moon.** Lights lead over a hill. Something enormous stands up behind it.

## Later reels (not built)

The full story, reel by reel, is in [STORY.md](STORY.md).

## Cast

| Who | What they do |
|---|---|
| The Shopper (you) | Bowler hat, long green coat, red scarf, the umbrella |
| Selenites | Quick acrobats. Leap and claw. Burst into colored smoke, as in the film |
| Paper Stars | Float on wires and spit light |
| Moon-beasts | Big, pale, eyeless, pink feelers. Charge and slam |
| Cthulhu | Seen once, far off. For now |

## The umbrella

- **Starlight** (left click). From the tip. Endless, quick, accurate.
- **The Bloom** (right click). It snaps open and throws everything near you back, stunned. This is how you make room.

Fair fights: monsters circle and take turns, one behind you waits before it jumps, and nothing can stand inside
you. The camera never rolls. Check difficulty with the clumsy player in `tools/playtest.js`, not a perfect one.

Kills drop starlight, which heals. Standing still is the losing move.
