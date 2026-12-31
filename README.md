# Fruit Slice

A fruit slicing game you play with your own hands. Your camera fills the screen, every finger you raise gets a small sword, and the swords cut the fruit. Both hands work at the same time.

**[Play it now in your browser](https://fruit-slice-seven.vercel.app)** (on a computer with a camera), or download it and play without internet.

![The start screen](pictures/start.png)

## Download and play

1. Press the green **Code** button at the top of this page, then **Download ZIP**.
2. Unzip it.
3. Double-click **Fruit Slice.html**. It opens in your browser.
4. Press **Turn on camera** and choose **Allow**.
5. Hold up your hands and slice the watermelon or the apple to choose how to play.

There is nothing to install, and it works without internet. You need a computer with a camera and an up-to-date Chrome, Edge or Firefox.

## How to play

- **Classic**: three missed fruit end the round, and so does a bomb.
- **Zen**: 90 seconds, no bombs.
- Slice three or more fruit in one swipe for a **combo**.
- Keep going without a miss and you win a **crown**, which sits on your head.
- Fill the **frenzy** meter for a rush of fruit.
- Look out for golden, rainbow and diamond fruit, for the freeze, fruit rain and double power-ups, and for **King Watermelon**.

![Swords and fruit](pictures/play.png)

![King Watermelon](pictures/king.png)

## Your camera stays with you

The hand tracking runs on your own computer. No picture is sent or saved anywhere. The three photos at the end of a round are only on your screen.

## If something does not work

- **The camera does not open**: close other programs that use it (Zoom, Discord), then try again.
- **The game does not see your hands**: turn on more light, and keep your hands inside the picture.

## For developers

You need [Node.js](https://nodejs.org).

```
npm install
npm run build        # writes "Fruit Slice.html"
npm run build:web    # writes public/, the same game for a website
```

| Folder | What is in it |
| --- | --- |
| `src` | the game |
| `src/worker.js`, `src/finger.js`, `src/follow.js`, `src/tracker.js` | finding the hands and following the fingertips |
| `assets` | the two tracking models and the lettering |
| `tools` | makes the lettering: `python tools/makefont.py` (needs fonttools, numpy and opencv-python) |

## Made with

- [three.js](https://threejs.org) (MIT licence)
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, with its hand and face models (Apache 2.0 licence)
