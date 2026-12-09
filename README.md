# Slimy

A snake game where you grow by eating animals and shrink by eating junk. Play it at [slimy.quizprint.ca](https://slimy.quizprint.ca).

## Play

You start at length 4. Arrow keys or WASD steer. On a phone, swipe the board or use the pad. P or Escape pauses. The best score, a three-letter name, and your snake’s look stay in this browser.

Animals grow you by 1 and add 10 points. Each animal eaten in a row raises the next one, up to 5 times, until junk breaks the streak. Rabbits and bugs grow you by 2 and score double. A longer snake moves faster. Cold drinks, ice cream, and donuts shrink you by 1, cost 5 points, and start a 5 second shock. Junk food vanishes, and a faint ring marks where it will return.

Eating junk again while shock is still running ends the run, even if you are long. Shrinking below 3 ends it too. Biting your own body ends it. Walls wrap: you leave one side and come back on the other.

## Powers

Orbs show up now and then. Only one is active at a time.

| Power | What it does |
| --- | --- |
| Slip | Pass through your body for 4.5 seconds. |
| Sprint | Move faster and double points from animals for 4.5 seconds. |
| Shield | The next junk bite does not shrink you. |
| Gobble | The next animal grows you by 3. |
| Venom | The next junk bite grows you, scores 15, and clears shock. |
| Lure | Animals crawl toward you for 4.5 seconds. |
| Coil | Turn around. Your tail becomes the head. |
| Molt | Clear shock immediately and grow by 1. |

## Your snake

On the start screen, pick Corn, Garter, Python, or King, or set your own body and mark colors. Patterns are saddles, stripes, blotches, speckles, and plain scales. The preset also changes the hunt: Corn keeps field animals, Garter is wetter and busier, Python chases larger prey while junk lingers, and King finds fewer animals while junk vanishes quickly. Custom colors hunt like Corn.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` serves the game with Wrangler. The site is a static Cloudflare Worker. `public/` holds the page, styles, and scripts.

A push to `main` deploys [slimy.quizprint.ca](https://slimy.quizprint.ca). GitHub needs a `CLOUDFLARE_API_TOKEN` secret that can edit Workers. You can still deploy from this machine with `npm run deploy` after `npx wrangler login`.
