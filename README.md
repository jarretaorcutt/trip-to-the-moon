# The Eye of the Moon

![A shopper in a green coat walks across a painted purple moon, past lamps with smiling faces](public/media/share.jpg)

**[Play it in your browser](https://jarretaorcutt.github.io/trip-to-the-moon/)**. Free, nothing to install. You need a keyboard and a mouse.

Opus 5.6 dropped, so I decided to check out the new model really quick and build out a fully formed game. This is
the game. I talked, Claude built.

## The mash-up

- **A Trip to the Moon (1902).** One of the very first films ever made: a rocket lands in the eye of the moon.
  Painted sets, stars with faces, moon people who burst into smoke. We kept the stage set, gave it full color and
  let it grow for 120 more years.
- **H. P. Lovecraft's Dreamlands.** Pale, eyeless moon-beasts on the side of the moon nobody sees.
- **A Christmas shopper with an umbrella.** He came in for a gift.

## The story

Christmas Eve, the 1920s. A shopper finds an old film camera in an antique store. It would make an amazing gift. He
touches it, and poof: the colors slide off the world and he passes out. He wakes up in an empty theater with a film
running, and things start climbing out of the screen.

There is a prison on the moon. It belongs to Nyarlathotep, and Cthulhu just let everybody out. It is a distraction,
and nobody knows from what. You do not have to understand the plan to ruin it.

This repo is **reel one of five**, playable from start to finish in a few minutes. The rest of the story is mapped
out in **[docs/STORY.md](docs/STORY.md)**.

## Controls

| | |
|---|---|
| WASD or arrows | Move. Steps, seats and the stage are climbed for you |
| Mouse | Look and aim. Click once and the game holds the mouse until Esc |
| Left click | Shoot, hold to keep firing |
| Right click | Snap the umbrella open: throws everything near you back |
| E | Start or whack things |
| If you like | Space jumps, Shift dashes, [ and ] change aim speed, Esc pauses |

## I teach AI

If you want to make things like this, come take a class. **AI: Workflows, GPTs, and Intelligent Agents** is one day,
9 AM to 3 PM, $99, through Truckee Meadows Community College.

- [Online, Saturday, February 20, 2027](https://truckee.augusoft.net/connect/ClassInfo/ClassInformation?int_class_id=36526)
- [In person in Reno, Saturday, April 24, 2027](https://truckee.augusoft.net/connect/ClassInfo/ClassInformation?int_class_id=36527)

Jarret Orcutt

## Run the code

```
npm install
npm run dev
```

Then open http://localhost:8695. `npm run build` writes a static site to `dist/` that any web host can serve, and
`npm run deploy` puts it on GitHub Pages.

The game has no picture or sound files in it. Scenery, monsters, music and sound are all made by code with
[three.js](https://threejs.org) and Web Audio. The clips on the front page were filmed in the game.

| Folder | What is in it |
|---|---|
| `index.html`, `site/` | The front page |
| `play/`, `src/` | The game |
| `docs/` | [The story](docs/STORY.md), [design notes](docs/DESIGN.md), [research and sources](docs/RESEARCH.md) |
| `tools/playtest.js` | A clumsy scripted player for checking difficulty |

## Build your own prototype

For a starting point on your own game, try my [AI prototyping exercise](https://jarretaorcutt.github.io/ai-tutoring/building-with-ai/) or [see my AI classes](https://jarretaorcutt.github.io/ai-classes/).

## License

[MIT](LICENSE). The fonts and three.js keep [their own licenses](public/licenses.txt).
