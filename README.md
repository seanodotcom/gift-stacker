# Gift Stacker

Gift Stacker is a browser game where you time each drop and stack gifts without letting them fall. Press Space, click, or tap to drop the gift. Each gift still on the stack at the end of a game earns a cookie you can spend on themes.

[Play Gift Stacker](https://gift.seano.fun/)

## v0.11.1

- The held gift stays centered under the claw and drop line when the camera zooms out as the stack grows. Before this fix, some browsers, including Chrome on Android, showed the gift beside the claw once the camera began to follow the stack.

## v0.11

- The platform is capped at about 3⅓ standard gift widths on desktop, matching the standard mobile ratio.
- After collecting the 25-cookie first-game bonus, select **Shop Themes** on the Game Over screen to open the Gift Shop. A red dot draws attention to the link until you open the shop.
- The Gift Shop has a **Premium** section with Jungle Nights, Sky Circus, and Like Clockwork. Each theme costs 250 cookies.
- The held gift pulses in opacity when the drop timer turns red and returns to full opacity on release. Reduced-motion settings keep the gift steady.
- The start screen has more space around the divider between the action rows.

## Local preview

From the project root, serve the site with Python 3.

```sh
python -m http.server 8793 --bind 0.0.0.0
```

Open the [local preview](http://localhost:8793/). The game and theme shop work without Firebase. To use a Firebase leaderboard locally, copy `firebase-config.example.js` to `firebase-config.js` and fill in your Firebase project settings. The generated or local configuration is Git-ignored.

High scores, cookie balances, and theme unlocks are saved in the browser. In a disposable local preview, use **Settings → Reset Data** to clear the saved player and test the first-game reward again.

## Production deployment

Vercel builds the `master` branch of [seanodotcom/gift-stacker](https://github.com/seanodotcom/gift-stacker). Its `npm run build` command generates `firebase-config.js` from the production environment variables listed in `scripts/generate-config.js`. Confirm that the deployment for the release commit is ready and that the production site shows the expected version.
