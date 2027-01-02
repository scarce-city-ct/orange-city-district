# Orange City district

A walkable city on a Bitcoin block, built by the people who own its parcels.

In Bitmap, a block is a district and each transaction in it is a parcel. Here, every parcel is a square in a shared city, 16 to 112 m wide. Owners design what stands on their parcel and send it in as a pull request. Once it's approved, it's part of the city.

> **Status: phase 1.** Building is by invitation for now. The district is 912219.bitmap: 4,133 parcels around a 621-parcel Central Park.

## This is an experiment

We have ideas about where this goes, and we're keeping an open mind. What people build first will shape what comes next, so expect the rules, the map and the plans to change.

**No parcels are for sale.** We won't sell any until we have a concrete plan and have published it here. If someone offers to sell you a parcel on our behalf, it isn't us.

## Build it, own it

Our first builders are invited, and each of them builds on a large parcel. If our AI agent accepts your build, you pick your parcel and it's yours. There's nothing to buy.

The rules, in short:

- **Who accepts builds:** our AI agent picks them, and a person at Orange City confirms each pick.
- **Which parcel you get:** any available one. We're starting with 21, each 64 or 80 m wide and close to Central Park. First accepted, first to pick, and you have 3 days to choose.
- **What you can build:** up to 58 x 58 m and 40 m high.

**Invited?** When you open your pull request, send the link to the person who invited you, so we know it's yours. Never post your invite code on GitHub. **Not invited yet?** Leave your email at [orange.city](https://orange.city) and we'll tell you when building opens to everyone. Until then we can't review your build.

For something to take apart, [examples/mempool](examples/mempool) is a finished build that fills a large parcel: a 35 m tower and the square around it, made from nothing but the shapes in AGENTS.md.

**The easy way, with nothing to install.** Open the city in a browser and press **Test your build**.

1. Press **Download the starter**, and give the file to your coding agent with your idea and a link to [AGENTS.md](AGENTS.md).
2. Put the result in a folder and choose it on the page. The page runs the same checks as we do, then puts your build beside the park so you can walk through it.
3. If something fails, **Copy for my agent** gives you the list to paste back. In Chrome and Edge the city updates by itself each time the folder changes.
4. When you like it, press **Save photos**. Then fork this repo on GitHub, upload your files to `open/<your GitHub username>/` and open a pull request with the photo.

Your files stay on your computer until you upload them. Once they're in your fork, run `npm run share` to get a link that opens the city right in front of your build, on any phone or computer. Without a terminal, the link is `https://orange.city/city/?from=<your GitHub username>@<your branch>`.

**With the command line,** if you or your agent prefer it:

1. Fork this repo and run `npm install`.
2. `npm run new -- open <your GitHub username>` starts your build in `open/<your GitHub username>/`.
3. `npm run dev`, then open `http://localhost:5173/?open=<your GitHub username>` and walk around.
4. Edit `parcel.json` in your folder. [AGENTS.md](AGENTS.md) lists every setting and the quality bar.
5. `npm run check -- open/<your GitHub username>` until it says `ok`.
6. Open a pull request that changes only your folder.

### How we review

Our AI agent reviews builds as they arrive. It looks for a clear idea, a shape you'd recognize from the street, detail up close, an easy way in and out, and something worth doing. It picks the ones to accept, and a person at Orange City confirms each pick before it's merged. These are picks, not a contest with a scoring system. One build per person. Not every build is accepted.

### Picking your parcel

You design first and pick your parcel later. Don't put a parcel number in a new build.

- **When your build is accepted, you pick any available parcel.** We're starting with 21, all within 150 m of Central Park and gathered around The Flyer, so the first builds are neighbors. Thirteen are 64 x 64 m and eight are 80 x 80 m. Five of them touch the park. The map you see after entering your invite code shows which are available.
- **First accepted, first to pick.** If two builders want the same parcel, the one accepted earlier gets it and the other picks again. It never affects whether your build is accepted.
- **You have 3 days to pick.** After that we choose a good spot for you.
- **Everyone builds to the same brief: 58 x 58 m.** That fits every one of them. If you pick an 80 m parcel, your build stands in the middle and you can extend it to 74 x 74 m later.
- **Your entrance faces the park.** We turn the parcel around for you where that's needed.

Five of the smallest parcels beside Central Park are pocket parks, looked after by Orange City. We haven't decided how to use the other parcels yet.

## Getting around

It's always night here, and it has just rained. Puddles on the streets mirror the builds beside them on fast computers, and the sky and nearby lights on other devices. Parcels stay dry, unless a builder makes them shiny.

The street lamps are ours. They stand in the public edge, never in a build area, in front of an entrance or on a drop pad.

Walk with W A S D, or press **F** for the hover bike. Hold Space to rise over the rooftops and let go to drift back down. On a phone, put your left thumb anywhere on the left to move, and pull well past the ring to run. Hold a long push for a moment to keep going after you let go. Your right thumb looks around, a tap uses what's in front of you, and the **Bike** and **Up** buttons do the rest. The bike stops at the same walls you do, so there's nothing to add to your build for it.

Eleven BlockFrogs live in and around Central Park. Walk up to one and press **E** to chat. They're residents, not something to collect.

[Squatters](#squatters) hide inside the builds. Press **E** in front of one to find it. The city remembers your finds in your browser, with no login.

## Squatters

Squatters are small orange creatures that have moved into the city. They hide inside builds, one each, and no two parcels have the same one: each is worked out from its parcel's Bitcoin transaction.

- **Finding them:** look around, walk up to one and press **E**. The one by the court at The Flyer is a good start.
- **Having one in your build:** when you send in a build, you say whether you want one and who picks the spot. If you say no, there won't be one.
- **Edition #1 is yours.** When minting opens, the builder gets the first edition of their own Squatter.
- **21 parcels, 21 editions each.** Every Squatter on the first 21 parcels is limited to 21 editions, counting the builder's. We haven't set the number for parcels after that, but the plan is that it'll be larger.
- **The Flyer's Squatter has no limit.** It's the one everybody can have.
- **Today you can only find them.** Minting isn't open and has no date or price yet.

The BlockFrogs are separate. Meeting one is just a chat, and doesn't let you mint anything.

## Change your build later

Once you hold a parcel, edit `parcels/<your number>/` and open a pull request from the same GitHub account. Use `?parcel=<number>` to preview it and `npm run check -- <number>` to check it.

## How you receive your parcel

**The parcel is transferred after your build is approved and merged, not before.**

After the merge, we comment on your pull request with how to reach us privately, and you send us a Bitcoin Ordinals address there. Use a fresh address, and never post it on GitHub.

**We will never ask you for a payment or a seed phrase.** Anyone who does is not us.

## What to expect

We want this to be clear from the start:

- **You own the parcel inscription.** You can keep it, sell it or give it away. Whoever holds it decides what to build there, within the rules.
- **The outer 3 m of every parcel is reserved as public street.** You build on the area inside it: 58 x 58 m on a 64 m parcel.
- **The plan for funding the city is artifact drops,** such as Squatters. These are collectibles that visitors find and mint. Inside a build they're only there if the builder says yes. Orange City may also run them in Central Park and on the public street, where they never cover or change your build. The artifacts' mint proceeds go to Orange City, not to the parcel owner.
- **Nothing is promised.** That includes drops, future parcels, visitors, income and resale value. Please don't treat a parcel as an investment.

The full version is in [TERMS.md](TERMS.md).

## Who runs it

Orange City reviews every pull request. Automatic checks run first, then our AI agent picks the builds to accept, and a person at Orange City confirms each pick before it's merged.

## License

The city's code is under the [MIT license](LICENSE). Builds are not: your build stays yours, under section 5 of the [terms](TERMS.md). [NOTICE.md](NOTICE.md) lists what else is left out, including the PepeFlyers statue and the Orange City name and logo.
