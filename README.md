# SpacePigs 3D

A silly space platform game that runs in the browser.

**Play it: https://shaggydjr.github.io/spacepigs/**

To run your own copy, open `index.html`; there is nothing to install or build. It needs WebGL 2, which every current browser has.

A crew of hams is stuck on a badly run spaceship full of robot chickens. Collect truffles and
vindaloos, reach the transporter on each of the nine decks, and mind Darth Layer: the last
transporter stays jammed until you have stomped him three times.

The decks, in playing order (the numbering is a joke):

1. **IV: A New Hog** - cargo bay. A gentle start.
2. **V: The Empire Strikes Bacon** - reactor.
3. **I: The Phantom Menu** - diner, with moving lifts.
4. **II: Attack of the Scones** - space station at half gravity.
5. **III: Revenge of the Swill** - mining ship with conveyor belts.
6. **VII: The Farce Awakens** - a television set, with plywood walls and pointless crushing machines.
7. **VIII: The Last Delivery** - a city of the future, with pneumatic tubes instead of lifts.
8. **IX: The Rise of Skyporker** - a black-and-white 1950s film, with saucers on strings.
9. **VI: Return of the Jowl** - city towers and Darth Layer.

## Controls

| Action | Keys | Gamepad |
|---|---|---|
| Choose your star, episode (title screen) | Up / Down, Left / Right | D-pad |
| Run | Left / Right or A / D | Stick or D-pad |
| Jump, then jets in mid-air | Space, Up, W, Z, X or Left Shift | A or B |
| Drop through a platform | Down or S | Down |
| Skip the logo or the opening crawl | Enter or Space | A |
| Pause, restart, quit | Esc or P, R, Q while paused | Start |
| Sound, full screen | M, F | |

On a phone or tablet, buttons appear on the screen: arrows, drop and jump at the bottom, pause at the top
right, and sound and full screen on the menus and while paused. Hold the phone sideways. iPhones only offer
full screen through Share, Add to Home Screen, and then opening it from there.

All the crew handle the same, except that the Ensign has only one heart.

## Things to find

- **Guide pages** - two per deck, from the Hitch-Hogger's Guide.
- **Towel** - on decks 1, 3, 4, 7, 8 and 9. Wear it and it soaks up one hit, laser swords included.
- **Red button** - on deck 4. For 14 seconds the poultry become sofas, whales and petunias. They still bite.
- **Babble Fish** - on deck 3. Afterwards you can understand the enemies.
- **42** - collect that many truffles on one deck.
- **Tartan speed** - how the ship gets from one deck to the next. Skipped if your system asks for reduced motion.
- **The other band** - every few decks a ska tune replaces the usual music.

## Files

- `banter.js` - everything the characters say, the Guide's pages, the wall signs (`SIGNS`), the logs and the opening crawl.
- `cast.js` - the crew, the villains and the floating oddities.
- `guests.js` - the people you meet, the Skitters, the pick-ups and the passing ships.
- `fixtures.js` - platform styles (`LEDGES`, and `MIX` for which deck uses which) and the sign boards, which find their own clear spots.
- `levels.js` - deck layouts, names, hints, enemies, guests and pick-ups.
- `world.js` - game rules and physics. No drawing.
- `models.js` - the basic pig, its poses, the props and the title. Edit `POSES` to change how pigs move.
- `scenery.js` - builds each deck's 3D scenery. Colours and light are in `THEMES`.
- `gl.js` - the renderer: lighting, shadows, glow, the opening crawl, the old-film look, and the worn-out video tape (`TAPE_FS`).
- `game.js` - input, animation, camera and screens. `PARK` sets how long the logo stays up; `songFor` decides when the ska band plays.
- `music.js` - the band and its tunes, all synthesized. Each tune has its own speed and loudness (`vol`).
- `audio.js` - synthesized effects, and the burbles the crew talk in.
- `logos.js` - the Dream Park logo, embedded as data.
- `map.js` - what each numbered map tile is.
- `icon.png`, `manifest.webmanifest` - the icon and name used when a phone adds the game to its home screen.

## Hosting

Phones can only play it from a website; they do not reliably open a folder of files.

Upload the contents of this folder to any static web host, over HTTPS. There is no server code, login,
tracking or outside library, and the game makes no network requests after loading its own files. The only
thing it stores is best scores, in the player's own browser.

`index.html` carries a content security policy that allows only this folder's files. Some protections
can only be set by the host, so add these response headers if yours allows it:

```
Content-Security-Policy: frame-ancestors 'self'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```

GitHub Pages cannot send these. The game still works there, and the policy inside `index.html` still applies.

Change `frame-ancestors` if you want another site, such as a game portal, to embed the game.

## Detail

At start-up the game times a few frames and picks the highest detail your graphics can hold.
It drops a step during play if frames start arriving late. Touch screens are drawn at most 1280 dots wide.
