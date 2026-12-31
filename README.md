# Orange City district

A walkable city on one Bitcoin block, built by the people who own its parcels.

In Bitmap, a block is a district and each transaction in it is a parcel. Here, every parcel is a square in a shared city, 16 to 112 m wide. Owners design what stands on their parcel and send it in as a pull request. Once it's approved, it's part of the city.

> **Status: phase 1.** We're choosing the first 21 builds. The district is 912219.bitmap: 4,133 parcels around a 621-parcel Central Park.

## This is an experiment

We have ideas about where this goes, and we're keeping an open mind. What people build in the first 21 parcels will shape what comes next, so expect the rules, the map and the plans to change.

**No parcels are for sale.** We won't sell any until we have a concrete plan and have published it here. If someone offers to sell you a parcel on our behalf, it isn't us.

## Open call: the first 21 builds

Anyone can send one in. We'll merge our 21 favorites, and each of those builders receives a premium parcel on the edge of Central Park, as a gift. There's nothing to buy.

**The easy way, with nothing to install.** Open the city in a browser and press **Test your build**.

1. Press **Download the starter**, and give the file to your coding agent with your idea and a link to [AGENTS.md](AGENTS.md).
2. Put the result in a folder and choose it on the page. The page runs the same checks as we do, then puts your build beside the park so you can walk through it.
3. If something fails, **Copy for my agent** gives you the list to paste back. In Chrome and Edge the city updates by itself each time the folder changes.
4. When you like it, press **Save photos**. Then fork this repo on GitHub, upload your files to `open/<your GitHub username>/` and open a pull request with the photo.

Your files stay on your computer until you upload them. Once they're in your fork, add `?from=<your GitHub username>` to the city's address to share a preview with anyone.

**With the command line,** if you or your agent prefer it:

1. Fork this repo and run `npm install`.
2. `npm run new -- open <your GitHub username>` starts your build in `open/<your GitHub username>/`.
3. `npm run dev`, then open `http://localhost:5173/?open=<your GitHub username>` and walk around.
4. Edit `parcel.json` in your folder. [AGENTS.md](AGENTS.md) lists every setting and the quality bar.
5. `npm run check -- open/<your GitHub username>` until it says `ok`.
6. Open a pull request that changes only your folder.

### How we choose

We look for a clear idea, a shape you'd recognize from the street, detail up close, an easy way in and out, and something worth doing. These are our own picks, not a contest with a scoring system. We're also inviting some builders directly, and they send in builds the same way. One build per person. Sending one in doesn't guarantee a parcel.

### Picking your parcel

The 21 parcels all touch the park, but they aren't all the same size: 12 are 32 m wide and 9 are 48 m. That follows from the Bitcoin block, so we can't change it.

- **Everyone builds to the same brief: 26 x 26 m.** It fits all 21 parcels, so you don't need to know which one you'll get.
- **Builders choose in the order we rank the builds.** Our top pick chooses first.
- **We place your build and you get 5 days to adjust it.** On a 48 m parcel it stands in the middle, with room to extend up to 42 x 42 m, now or later. You don't have to.
- **Your entrance faces the park.** On the south side we turn the parcel around for you.

Then we merge it. If we can't reach you for 14 days, the parcel goes to the next builder on our list.

## Change your build later

Once you hold a parcel, edit `parcels/<your number>/` and open a pull request from the same GitHub account. Use `?parcel=<number>` to preview it and `npm run check -- <number>` to check it.

## How you receive your parcel

**The parcel is transferred after your build is approved and merged, not before.**

After the merge, we comment on your pull request with how to reach us privately, and you send us a Bitcoin Ordinals address there. Use a fresh address, and never post it on GitHub.

**We will never ask you for a payment, a wallet connection, a signature or a seed phrase.** Anyone who does is not us.

## What to expect

We want this to be clear from the start:

- **You own the parcel inscription.** You can keep it, sell it or give it away. Whoever holds it decides what to build there, within the rules.
- **The outer 3 m of every parcel is reserved as public street.** You build on the area inside it: 26 x 26 m on a 32 m parcel, 42 x 42 m on a 48 m one.
- **Our current idea for funding the district is artifact drops.** They would happen mainly in Central Park, and could also use that reserved street on any parcel, including yours: collectibles for visitors to find and mint. Drops never cover or change your build. The artifacts and the mint proceeds don't belong to the parcel owner.
- **Nothing is promised.** That includes drops, future parcels, visitors, income and resale value. Please don't treat a parcel as an investment.

The full version is in [TERMS.md](TERMS.md).

## Who runs it

Orange City reviews every pull request. Automatic checks and a review agent look first, and a person decides on every first build.

## License

The city's code is under the [MIT license](LICENSE). Builds are not: your build stays yours, under section 5 of the [terms](TERMS.md). [NOTICE.md](NOTICE.md) lists what else is left out, including the PepeFlyers statue and the Orange City name and logo.
