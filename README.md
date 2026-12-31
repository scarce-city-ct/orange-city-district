# Orange City district

A walkable city on one Bitcoin block, built by the people who own its parcels.

In Bitmap, a block is a district and each transaction in it is a parcel. Here, every parcel is a 32 m square of a shared city. Owners design what stands on their parcel and send it in as a pull request. Once it's approved, it's part of the city.

> **Status: phase 1.** The first parcels are gifts. Some go to invited builders, and the best open call builds are considered for others. The map in this repo is a sample until the district is announced.

## Open call: anyone can build

You don't need an invitation. Design a building, send it in, and the best ones are considered for a parcel.

1. Fork this repo and run `npm install`.
2. `npm run new -- open <your GitHub username>` starts your build in `open/<your GitHub username>/`.
3. `npm run dev`, then open `http://localhost:5173/?open=<your GitHub username>` and walk around.
4. Edit `parcel.json` in your folder. [AGENTS.md](AGENTS.md) lists every setting and the quality bar.
5. `npm run check -- open/<your GitHub username>` until it says `ok`.
6. Open a pull request that changes only your folder.

We judge the idea, the shape from the street, the close-up detail, the way in and out, and whether there's something worth doing. One build per person. Sending one in doesn't guarantee a parcel. If yours is chosen, we give it a number and merge it there, then send you the parcel.

## Build on an invited parcel

If you were given a parcel number, use the prompt that came with your invitation. It covers everything here:

1. Fork this repo and run `npm install`.
2. `npm run new -- <parcel number> <your handle>` starts your parcel from a simple workshop.
3. `npm run dev`, then open `http://localhost:5173/?parcel=<parcel number>` and walk around.
4. Edit `parcels/<parcel number>/parcel.json`. [AGENTS.md](AGENTS.md) lists every setting and the quality bar.
5. `npm run check -- <parcel number>` until it says `ok`.
6. Open a pull request that changes only your folder.

You don't need Blender or any 3D experience. A whole building can be made from the shapes in `parcel.json`. If you have your own models, you can add them as `.glb` files.

## How you receive your parcel

**The parcel is transferred after your first build is approved and merged, not before.** An invitation holds your number for 21 days.

After the merge, we ask for a Bitcoin Ordinals address in the same private conversation your invitation came from. Use a fresh address, and never post it on GitHub.

**We will never ask you for a payment, a wallet connection, a signature or a seed phrase.** Anyone who does is not us.

## What to expect

We want this to be clear from the start:

- **You own the parcel inscription.** You can keep it, sell it or give it away. Whoever holds it decides what to build there, within the rules.
- **The outer 3 m of every parcel is public.** It forms the streets. You build on the 26 x 26 m inside.
- **We plan to fund the district with artifact drops.** Orange City may place collectibles in the public edge of any parcel, including yours, for visitors to find and mint. They will never cover or change your build. The artifacts and the mint proceeds don't belong to the parcel owner.
- **Our plans can change.** We also expect to sell more parcels later. Drops, sales, visitors and future value are not promised. Please don't take a parcel as an investment.

The full version is in [TERMS.md](TERMS.md).

## Who runs it

Orange City reviews every pull request. Automatic checks and a review agent look first, and a person decides on every first build.
