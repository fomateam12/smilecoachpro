# SmileCoachPro

English-first, installable portrait practice app. Open the [studio](https://www.smilecoachpro.com/), pick a reference and use **Try Best of 3** to see a real comparison without turning on the camera. An optional Turkish translation is available from the language control.

## Run locally

Serve the repository root over HTTP on a loopback address or use HTTPS. For example, run `python -m http.server 8080 --bind 127.0.0.1`, then visit `http://127.0.0.1:8080/`. The host must serve JavaScript modules and WebAssembly with the correct MIME types. Vercel serves the static files directly with the headers in `vercel.json`. There is no build step.

## Product behavior

- Choose a preset or load your own reference. Share links contain only a preset slug and language. Private images never enter a URL sent to someone else.
- Compare one to three local photos. Alternatively, open the front camera and choose manual capture, timer, or opt-in auto capture. Best of 3 takes three shots about 700 ms apart. It highlights the closest pose and leaves the selection to the user.
- The coaching score is a heuristic. Smile blend shapes and three head angles contribute 40, 25, 20 and 15 points respectively. A continuous match of at least 85 for 1.2 seconds can trigger the shutter when enabled. The match does not infer emotion, health, identity or attractiveness. Lighting, camera perspective and facial proportions can influence the result.
- The optional face shape hint is a rough, editable estimate. Preferences are transient. No microphone permission is requested. Leaving camera mode, hiding the page or exiting stops its stream.
- Progress is opt-in per shot. Only the latest 120 date, preset and score records are held in this browser. Clear the log in Progress. No image, landmark or biometric template is written to that log. Downloads are explicit. Image data lives in page memory during use.
- The web app caches its shell. On first analysis it loads the local MediaPipe runtime and fetches a public model from Google Storage without credentials or a referrer. The request discloses normal network information. A SHA-256 check precedes on-device use. The model and runtime are cached when local storage is available. The camera still takes manual shots if analysis is unavailable.

## Verification and release

Use Node 24.18 or newer for the test harness. The static deployment has no Node runtime dependency.

```sh
npm install --no-save --no-package-lock jsdom@26.1.0
node --experimental-test-module-mocks --test tests/coach.test.mjs tests/studio.test.mjs
```

The interface tests mock the camera, canvas and inference. Also check the sample with real inference in a browser. For each release, change the shell version in `sw.js`. Close all app tabs and reopen to activate a new service worker. Test on physical Safari and Android Chrome before a store release, including rotation, first-run permission, foreground return, low memory, download and camera shutdown.

## Asset provenance

- Four AI-generated example portraits and an original SmileCoachPro app mark.
- Local DM Sans and Manrope variable subsets from Fontsource, under the accompanying OFL licenses.
- MediaPipe Tasks Vision 0.10.14 under the bundled Apache 2.0 license, from [the published package](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.14). The web bundle is served as `vision.mjs`. The [Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) is downloaded only when needed.
