# Fruit Slice

A fruit slicing game you play with your own hands. Your camera fills the screen, and the finger you raise is the blade. Both hands work at the same time. Nine ways to play: alone, two players at one laptop, or against a friend over the internet.

**[Play it now in your browser](https://fruit-slice-seven.vercel.app)** (best on a computer with a camera; on a phone, turn it sideways), or download it and play without internet.

![The start screen](pictures/start.png)

## Download and play

1. Press the green **Code** button at the top of this page, then **Download ZIP**.
2. Unzip it.
3. Double-click **Fruit Slice.html**. It opens in your browser.
4. Press **Turn on camera** and choose **Allow**.
5. Hold up a finger and slice a fruit to choose how to play.

There is nothing to install. You need a computer with a camera and an up-to-date Chrome, Edge or Firefox. Everything works without internet, except Online Battle.

## How to play

| | |
| --- | --- |
| **Classic** | Three missed fruit end the round, and so does a bomb. |
| **Zen** | 90 seconds, no bombs. |
| **Time Attack** | 60 seconds that get faster and faster. Missing costs nothing. Beat your own best. |
| **Survival** | Three lives. Every 18 seconds a new level: faster fruit, more bombs. From level 4 a bomb costs two lives, from level 7 all of them. |
| **Fruit Rush** | 30 seconds of frenzy, with combos worth three times as much. |
| **Boss Rush** | King Watermelon, Mega Pineapple, Dragon Durian and the Golden Apple, one after the other. Each has its own attacks. |
| **Challenges** | Three new ones every day, for coins. |
| **2 Players** | Two players at one laptop, one half of the screen each. See below. |
| **Online Battle** | Two players, each on their own computer. See below. |

- Slice three or more fruit in one swipe for a **combo**.
- Keep going without a miss and you win a **crown**, which sits on your head.
- Fill the **frenzy** meter for a rush of fruit.
- Look out for golden, rainbow and diamond fruit, and for the freeze, fruit rain and double power-ups. In Classic, **King Watermelon** drops by.

![Slicing fruit](pictures/play.png)

![Dragon Durian in Boss Rush](pictures/boss.png)

## Levels, coins and the shop

Every round brings experience and coins. There are 100 levels, 12 achievements, a profile and a page of statistics. In the shop, coins buy blade trails, crowns, juice effects, fruit skins, camera frames, backgrounds and receipts; some things only come with a level or with challenges. All of it is for looks: nothing you wear makes you score more, and nothing costs real money.

It is all kept in your own browser. Clearing the browser's data clears it too, and the downloaded game and the website each keep their own.

![The shop](pictures/shop.png)

## Two players at one laptop

Slice **2 players** and sit side by side. The screen is split down the middle: each player has their own fruit, score, combos and crown, and slices with one finger. A finger that reaches over the line cuts nothing there. Both halves get the same fruit at the same moment, for 90 seconds, and a bomb costs 10 points. Choose one round or best of three.

![Two players](pictures/two.png)

## Online Battle

1. Slice **online battle**, then **create room**. You get a code of five letters and numbers.
2. Press **Share room code** and send it to your friend. Opening the link in it goes straight to your room; typing the code under **join room** works too.
3. When you are both there, each slices the **ready!** fruit. 3, 2, 1, GO!

Both of you get exactly the same fruit at the same moment, for 90 seconds. Most points wins.

- Combos, crowns, golden, rainbow and diamond fruit and the power-ups all work.
- A bomb costs 10 points and the match goes on.
- The frenzy meter, King Watermelon and lucky critical hits take a break, so that luck decides nothing.
- If your internet drops, keep slicing: the game sends what is missing when the line is back. After 30 seconds away the other player wins.

![A battle](pictures/battle.png)

## Your camera stays with you

The hand tracking runs on your own computer. No picture is sent or saved anywhere. The three photos at the end of a round are only on your screen. In an online battle the game sends only which fruit you sliced and when, and gets the scores back.

## If something does not work

- **The camera does not open**: close other programs that use it (Zoom, Discord), then try again. If you opened the link inside another app (Instagram, TikTok, Facebook), open it in Chrome or Safari instead.
- **The wrong camera, a logo, or a still picture**: programs such as OBS, ManyCam or Snap Camera add a camera of their own. The game looks for the real one by itself, and with more than one camera you can choose in the settings (the gear at the top right).
- **A black picture**: open the camera's cover, or press the key that switches it on.
- **The camera stutters**: the game notices a slow computer or a slow camera and gives it less to do. Closing other tabs and programs helps, and so do plugging in the charger and turning on more light: most cameras get slow in the dark.
- **An old computer, or one whose browser does not use the graphics card**: the game draws and follows your hands without it.
- **The camera stops in the middle of a round**: the game pauses and starts it again by itself.
- **On an iPhone** the hand tracking needs iOS 17 or newer.
- **The game does not see your hands**: turn on more light, and keep your hands inside the picture.
- **With two players, one finger is not seen**: sit so that each of you is well inside your own half of the picture.
- **The online battle does not connect**: some school and office networks block it. Try another network.

## For developers

You need [Node.js](https://nodejs.org).

```
npm install
npm run build        # writes "Fruit Slice.html"
npm run build:web    # writes public/, the same game for a website
npm run battle       # the website and the battle server on http://localhost:8787 (after build:web)
npm test             # the online rooms (joining, cheating, lost lines), and levels, coins and challenges
```

| Folder | What is in it |
| --- | --- |
| `src` | the game; `src/game.js` runs a round, `src/main.js` starts everything |
| `src/modes.js` | the settings of every way to play |
| `src/bosses.js`, `src/boss-art.js` | the four bosses and how they are drawn |
| `src/duo.js`, `src/duo-ui.js` | two players at one laptop |
| `src/progress.js`, `src/challenges.js`, `src/goods.js`, `src/pages.js` | what is saved (levels, coins, achievements, statistics), the daily challenges, the shop, and their pages |
| `src/worker.js`, `src/finger.js`, `src/follow.js`, `src/tracker.js` | finding the hands and following the fingertips |
| `src/camera.js` | which camera, when there are several or one refuses |
| `src/pace.js` | how much work a slow computer or a phone gets |
| `src/paper.js`, `src/nogl.js` | drawing and hand tracking without a graphics card |
| `src/battle.js`, `src/battle-link.js`, `src/battle-ui.js` | Online Battle inside the game: the match, the line to the server, the screens |
| `src/battle-rules.js` | the match plan and the points, used by the game and by the server |
| `server`, `api/battle.js` | the battle server, and its entry point on Vercel |
| `assets` | the two tracking models and the lettering |
| `tools` | makes the lettering: `python tools/makefont.py` (needs fonttools, numpy and opencv-python) |

### How an online battle works

The game and the server talk over a WebSocket (`wss://<your site>/api/battle`). The server makes the room code, picks a random match plan, and owns the clock. A player sends only "I sliced fruit 41 at 12.3 seconds". The server checks that this fruit was in the air then and was not sliced before, and adds up the points itself, so a changed score is worth nothing. What it cannot do is look at the camera: a program that slices perfectly would not be noticed.

Rooms live in the server's memory and disappear when they are empty. There is no database. When Vercel runs several copies of the server, a copy that does not know a room looks for the copy that does and passes the player on.

### Put it on your own Vercel

The game and the battle server are one project, so there is only one thing to deploy:

1. Fork this repository on GitHub.
2. In [Vercel](https://vercel.com/new), choose **Add New → Project** and import your fork. `vercel.json` already holds all the settings. Press **Deploy**.
3. Open `https://<your site>/api/battle`. If you see `{"game":"fruit battle", ...}`, the server is running.
4. On the website the game finds its server by itself. For the downloaded file, write your address in `SITE` in `src/battle-link.js` and in the `connect-src` line of `src/index.html`, then run `npm run build`.

This works on the free plan. A line lasts at most five minutes there, so the game quietly opens a new one between matches.

The server is plain Node.js, so any other computer can run it too: `node server/dev.mjs 8787 public`.

## Made with

- [three.js](https://threejs.org) (MIT licence)
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, with its hand and face models (Apache 2.0 licence)
- [ws](https://github.com/websockets/ws) (MIT licence)
