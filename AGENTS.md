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
| `squatter` | `"yes"`, `"no"` or a spot. See [A Squatter](#a-squatter) |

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

## A Squatter

A Squatter is a small orange creature, about 75 cm across, that hides in a build for visitors to find. Each parcel has its own, worked out from that parcel's Bitcoin transaction. Orange City draws it, so you only decide whether there is one and where.

**Ask your human. Never answer for them.** Show them this, word for word:

> Orange City can hide a small orange creature called a Squatter in your build for visitors to find. It gives people a reason to explore the whole place. The plan is to let visitors mint copies later, and to give you edition #1 of yours. On the first 21 parcels, each Squatter is limited to 21 editions. It may move to a new spot in your build when that starts. Do you want one?
>
> 1. Yes, Orange City picks the spot
> 2. Yes, I'll pick the spot
> 3. No thanks

Then write their answer in `parcel.json`:

- **1:** `"squatter": "yes"`
- **2:** `"squatter": { "at": [3, 1.4, -2.5], "turn": 90 }`
- **3:** `"squatter": "no"`

If they pick the spot, they can just describe it, such as "behind the clock". You work out the numbers. `at` is the middle of its back, so put it on the surface of a flat wall. `turn` is the way it faces in degrees: `0` faces the front (+z), `90` faces +x, `180` the back and `-90` faces -x. Keep it 1 to 2 m above a floor visitors can reach, with 1.5 m of clear space in front. Put it somewhere worth finding, not by the entrance. Then show them a picture of it.

The one you see in a new build is a sample. Its final look appears when they pick a parcel. Don't mention where it is in the pull request. Anyone can still find the spot by reading your files. That's fine while Squatters can only be found. Before minting opens, Orange City may move each one to a new spot that isn't published here, and it shows the builder first. They can move or remove it later with a small pull request.

## The quality bar

**58 x 58 m is a large plot.** Plan a whole place, not one building in the middle of an empty square: what you see from the street, the way in, the main thing, and the ground around it. A tall or wide main shape helps. `examples/mempool` shows one way to fill it.

A sign on a box is not a finished build. Hide the sign: can you still tell what this place is and who was here? Plan on four or five passes.

1. **Idea.** Write one sentence about the place and one about what just happened there. Ask the owner if you aren't sure.
2. **Shape.** Give it an outline people can recognise from down the street.
3. **Way in.** Walk from the street, through the door and back out. Nothing may trap a visitor.
4. **Close up.** Give every part a `surface`. Put worn, specific things at eye level: a cracked cup, a ladder left out, a half-finished sign.
5. **Light.** It's always night. Choose one bright place for the eye to go, and keep the rest quieter. See [Build for the night](#build-for-the-night).
6. **All four sides.** Neighbours see the back and the roof.
7. **One thing to do.** At least one interaction that belongs to the place.

Look at screenshots from the street, the entrance, inside and above after every pass, at high and low quality. Fix the weakest one.

## Build for the night

**It's always night in the city, and the streets are wet.** Bright things glow, dark things disappear, and a light near your edge shows up in the puddles outside.

- **Pick one bright focal point, and keep the rest quieter.** If everything glows, nothing stands out. Try `glow` 2 to 3 on the one thing people should remember, and 0.5 to 1.5 elsewhere.
- **Light the way in.** Visitors must be able to read the entrance, the floor and any steps without a torch.
- **Place a few lights well.** You may use 10, but the city runs only the nearest 12 on a fast computer, 8 on most laptops and phones, and 4 on slow ones, shared with the neighbours and street lamps. The rest show as a soft glow. Put the light that matters most closest to where people stand. `power` 40 to 90 suits most rooms.
- **Keep dark parts readable.** Pure black walls vanish against the sky. Use dark blues, browns and greys, and let an edge or window catch some light.
- **Use shiny surfaces on purpose.** Low `rough` and some `metal` pick up nearby light. Only the street is wet: your own ground stays dry unless you make it shiny.

Look at your build at both `?quality=high` and `?quality=low`. It should still make sense without glow, mirrored puddles or lamp shadows.

## Better models

These cost little and make the biggest difference in `.glb` files:

- **Bake soft shadows.** Put them in an occlusion texture, for corners, under shelves and where things meet the floor. There's little general light at night for it to darken, so paint a light version into the colour texture too.
- **Use a normal map** for grooves, panels and worn surfaces, in place of modelling them.
- **Make leaves from flat cards** with a cut-out texture (alpha mode `MASK`), not one shape per leaf and not see-through blending.
- **Ease the edges.** A small bevel on anything a visitor can walk up to catches the light. Perfectly sharp edges look unfinished.
- **Remove faces nobody can see:** undersides, backs against walls, insides of closed boxes.

Textures stay at 1,024 px or less, and all the limits above still apply.

## Show your human the build

Your human can walk through it on any phone or computer before it goes in. Do this after every big change, not only at the end.

1. Commit your folder and push your branch to their fork. The fork must be public.
2. Run `npm run share`. It looks at what's on GitHub, runs the check on it, and prints the link.
3. Give them that link exactly as printed. It opens the city right in front of their build.

The link looks like `https://orange.city/city/?from=USERNAME@BRANCH`. Don't write it by hand or send the plain city address: that opens at The Flyer statue, and their build won't be there. If `npm run share` prints a problem, fix it first, because the link won't work until it does.

Tell them what to look for: where to walk in, and what the E key does. On a phone, they can tap Bike and then Up to see it from above.

## Send it in

Building is by invitation for now. Orange City's AI agent picks the builds to accept, and a person there confirms each pick. Your human then has 3 days to pick any available parcel. We're starting with 21, each 64 or 80 m wide.

1. `npm run check -- <number>` says `ok`.
2. Commit only your folder.
3. Make sure your human has answered the [Squatter question](#a-squatter).
4. Open a pull request titled `Parcel <number>: <name>` or `New build: <name>` from your own GitHub account, and fill in the form. For a new build, tell your human to send the link to the person who invited them.
5. Say honestly what you couldn't check.

Never put a wallet address or an invite code in the pull request, the files or a comment.
