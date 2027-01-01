# Instructions for building a parcel

You are building one parcel in a shared, walkable city. Everything you make goes in one folder. Change nothing else, or the pull request will be refused.

- **New build:** work in `open/<GitHub username in lowercase>/`. Use `open <username>` with `npm run new`, `?open=<username>` in the browser, and `open/<username>` with `npm run check`. Keep `"parcel": "open"`.
- **You already hold a parcel:** work in `parcels/<number>/`. The commands below use this form.

## Rules

- **Data only.** A parcel is one `parcel.json`, plus optional `.glb` models and `.mp3` sounds. No scripts, HTML, links or outside files.
- **Stay in the build area:** centred on `[0, 0, 0]`, up to 40 m high. For a new build it's 58 x 58 m, whichever parcel it ends up on. If you hold a parcel, it's the parcel's width minus 6 m, so 58 x 58 m on a 64 m parcel. The 3 m around it is public street. The checker enforces this.
- **The front is +z.** Put your entrance on that side. It faces Central Park, and we turn the parcel around where that's needed. Units are metres. `y` is up.
- **No wallet or mint wording, links, QR codes or addresses,** including inside textures and models.
- **Only use work you may share.** No logos, characters or art that belong to someone else, unless you own the rights and say so in `credits`.
- **Limits:** 5 MB for the folder, 2 MB for one file, 100,000 triangles, 1,024 px textures, 1,000 parts, 20 models, 10 lights, 16 signs, 2 sounds.

## Start

```
npm install
npm run new -- <number> <handle>
npm run dev                         then open http://localhost:5173/?parcel=<number>
npm run check -- <number>
```

No terminal? The city page has a **Test your build** button that runs the same checks and shows the build in place. Tell your human to choose the folder there. In Chrome and Edge it follows every change you save.

Read `parcels/<number>/parcel.json` first. It's a working building that uses most features.

For a fixed camera, add `&view=x,y,z,turn,tilt`: metres from the parcel centre, then degrees. `&view=16,9,24,32,-14` shows the front from a corner, and `&view=0,1.7,3,0,0` stands inside.

## What goes in parcel.json

| Field | What it does |
| --- | --- |
| `version`, `parcel` | Always `1`, and your parcel number or `"open"` |
| `name`, `about`, `builder`, `credits` | Shown to visitors. `about` is up to 280 characters |
| `ground` | Colour of your build area |
| `parts` | Shapes: `box`, `cylinder`, `cone`, `sphere`, `torus`, `plane` |
| `models` | Your `.glb` files, with `at`, `turn`, `scale` and `motion` |
| `solids` | Invisible boxes that stop visitors. Models have no collision without them |
| `lights` | `at`, `color`, `power` up to 200, `reach` up to 30 |
| `signs` | `text`, `at`, `turn`, `height`, `color`, `back` |
| `sounds` | `id`, `file`, `at`, `reach`, `volume`, `loop` |
| `interactions` | What the E key does at a spot |

**A part:** `{ "id": "door", "shape": "box", "at": [0, 1.5, 4], "size": [3, 3, 0.2], "color": "#c4622d" }`. `at` is its centre. Optional: `turn` (`[x, y, z]` degrees), `surface`, `glow` 0 to 4, `metal`, `rough` and `opacity` 0 to 1, `motion`, and `solid: false` to let visitors pass through.

**Surface:** what a part is made of. Pick one of `plain`, `concrete`, `plaster`, `brick`, `stone`, `wood`, `tile`, `metal`, `panel`, `fabric`, `shingle`, `asphalt`, `gravel` or `bark`. It adds real grain, joints and shine at true size, keeps your colour, and costs nothing towards your limits. Use one on almost every part. Glowing and see-through parts ignore it.

**Motion:** `{ "type": "spin", "speed": 0.5 }`. Types are `spin`, `bob`, `sway` and `pulse`. `speed` is -3 to 3 and `amount` is 0 to 1.

**An interaction:** `{ "at": [0, 1, 4], "reach": 2, "prompt": "Open the door", "action": "open", "target": "door" }`

- `open` slides a part or model up, and back down on the next use
- `toggle` shows or hides it
- `sound` plays or pauses a sound by its `id`
- `say` shows `text`, up to 200 characters

**Walking:** visitors are 1.75 m tall and climb steps up to 0.5 m. Leave doors at least 1.4 m wide and 2.3 m high. A turned part blocks as an upright box around it, so set `solid: false` on it and add `solids` if that gets in the way.

**Models:** plain GLB or meshopt. No Draco, KTX2, skeletons, baked animations, cameras or lights.

## The quality bar

**58 x 58 m is a large plot.** Plan a whole place, not one building in the middle of an empty square: what you see from the street, the way in, the main thing, and the ground around it. A tall or wide main shape helps. `examples/mempool` shows one way to fill it.

A sign on a box is not a finished build. Hide the sign: can you still tell what this place is and who was here? Plan on four or five passes.

1. **Idea.** Write one sentence about the place and one about what just happened there. Ask the owner if you aren't sure.
2. **Shape.** Give it an outline people can recognise from down the street.
3. **Way in.** Walk from the street, through the door and back out. Nothing may trap a visitor.
4. **Close up.** Give every part a `surface`. Put worn, specific things at eye level: a cracked cup, a ladder left out, a half-finished sign.
5. **Light.** Choose one place for the eye to go. Most of the scene should be quieter than that.
6. **All four sides.** Neighbours see the back and the roof.
7. **One thing to do.** At least one interaction that belongs to the place.

Look at screenshots from the street, the entrance, inside and above after every pass. Fix the weakest one.

## Send it in

Building is by invitation for now. Orange City's AI agent picks the builds to accept, and a person there confirms each pick. Your human then has 3 days to pick any available parcel. There are 34, each 64 x 64 m.

1. `npm run check -- <number>` says `ok`.
2. Commit only your folder.
3. Open a pull request titled `Parcel <number>: <name>` or `New build: <name>` from your own GitHub account, and fill in the form. For a new build, tell your human to send the link to the person who invited them.
4. Say honestly what you couldn't check.

Never put a wallet address or an invite code in the pull request, the files or a comment.
