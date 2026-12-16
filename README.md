# Gift Stacker

Gift Stacker is a browser game where you time each drop and stack gifts without letting them fall. Press Space, click, or tap to drop the gift. Each point you score earns a cookie you can spend on themes.

There are two modes, chosen in **Settings → Mode**:

- **Tower** (default): The platform is just over one gift wide, and one miss ends the game. Your score is the tallest stack you reach. A gift counts once it settles on the stack, so gifts knocked off later don't lower your score.
- **Classic:** A wide platform and several lives, depending on difficulty. Your score is the number of gifts still standing when the game ends.

Each mode has its own high score and its own leaderboard tab.

[Play Gift Stacker](https://gift.seano.fun/)

## v0.14.1

- Balanced vertical spacing on the Game Over card between the score gift box, action buttons, and high score footer.

## v0.14

- **Tighter horizontal sweep:** The held gift now turns around near the platform and stack instead of traveling all the way to the extreme screen edges, cutting dead travel time while keeping room to overshoot or reach a leaning tower.
- **Background music:** Added custom looping soundtracks for every theme (Standard, Christmas, Neon City, Underwater, Jungle Nights, Sky Circus, and Like Clockwork — generated with Lyria 4) that crossfade when you switch themes, duck softly on menus, pause when the tab is hidden, and have their own **Background Music** toggle in Settings and Pause.
- **Sound effects:** Replaced the gift landing beep with a layered, velocity-scaled cardboard thud, upgraded the release whoosh and miss tone, and added distinct chimes for normal, Nice, and Excellent drops.
- **Nice & Excellent drops:** Narrowed the **NICE!** alignment range and added a dead-center **EXCELLENT!** tier with a brighter double shock ring, star burst, and sparkle chord.
- **Let it fall:** When a stack topples on your final life, the Game Over screen waits so you can watch the gifts finish plummeting off-screen (tap or press Space to skip ahead).

## v0.13

- **Altitude rail:** In Tower mode, a ruler beside the stack shows its height, a dashed line at your best score, pennants at the Top 10 Tower scores, and milestone stars at 10, 25, 50, 75, 100 and beyond.
- **Guides:** A new **Settings → Guides** option sets the aim aid under the held gift. **Box Outline** shows a ghost of the gift where it will land, **Midline** is the dashed drop line, and **None** hides both. Choosing a difficulty sets its guide in both modes: Easy uses Box Outline, Standard uses Midline, and Hard uses None.
- **Tower difficulty:** Standard and Hard are slower. The platform is 1.3 gifts wide on Easy, 1.2 on Standard, and 1.1 on Hard. Players who never changed their speed settings get the new speeds automatically.

## v0.12

- **Tower** is the new default mode. The platform is about 1.2 gifts wide, a single miss ends the game, and your score is the tallest stack of settled gifts you reach.
- The original game is now **Classic**. Switch between modes in **Settings → Mode**.
- Each mode keeps its own high score. Your existing high score stays with Classic.
- The leaderboard has **Tower** and **Classic** tabs. Scores from before v0.12 appear under Classic.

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

A local preview uses whichever Firebase project `firebase-config.js` points to. If it points to production, scores you submit locally appear on the live leaderboard.

## Firebase setup

The leaderboard stores every score in the Firestore `scores` collection with `name`, `score`, `mode` (`tower` or `classic`), and a server `timestamp`. Scores saved before v0.12 have no `mode` and are shown under Classic.

The leaderboard needs a composite index on `scores`: `mode` ascending, then `score` descending. Without it, the game logs a warning with a link to create the index and sorts scores in the browser instead.

The Firestore security rules allow anyone to read scores and to create a score that matches what the game sends. Nobody can update or delete scores from the client; use the Firebase console for cleanup.

```
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /scores/{scoreId} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(['name', 'score', 'mode', 'timestamp'])
        && request.resource.data.keys().hasAll(['name', 'score', 'timestamp'])
        && request.resource.data.name is string
        && request.resource.data.name.matches('^[A-Za-z0-9 ]{1,12}$')
        && request.resource.data.score is int
        && request.resource.data.score > 0
        && request.resource.data.score <= 500
        && request.resource.data.timestamp == request.time
        && (!('mode' in request.resource.data)
            || request.resource.data.mode in ['tower', 'classic']);
      allow update, delete: if false;
    }
  }
}
```

If you add a field to a submitted score, update these rules first, or every submission fails.

## Production deployment

Vercel builds the `master` branch of [seanodotcom/gift-stacker](https://github.com/seanodotcom/gift-stacker). Its `npm run build` command generates `firebase-config.js` from the production environment variables listed in `scripts/generate-config.js`. Confirm that the deployment for the release commit is ready and that the production site shows the expected version.
