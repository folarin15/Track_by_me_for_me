# Track React Native

React Native recreation of the generated Track UI screens. This version avoids WebView/HTML and builds the interface with native components.

## Canva source

- Folder: https://www.canva.com/folder/FAHMdMnBCNQ
- Selected editable logo design: https://www.canva.com/d/4EVbRslHXqXTm4D
- Candidate chosen: Candidate 2, "Classic 'track' Logo with Rhythmic Line Symbol"

## Implemented UI

- Native React Native Today, Plan, Steps, and Phone screens
- Generated-style top bar, bottom navigation, serif headings, soft cards, sage/oat/clay palette
- Track symbol built with React Native views, not SVG/WebView/HTML
- Daily Quran, Book Tracker, Weekly Review, and Morning Intention sections recreated from the generated screens
- Step counting with Expo Pedometer and accelerometer fallback logic for phones such as Vivo Y1s

## Run

```bash
npm install
npm start
```

Use Expo Go or an Android development build to test on the Vivo Y1s.

Current blocker: package installation is failing on this network with npm/yarn/pnpm registry timeouts or invalid intercepted responses. The app source is written, but dependencies have not installed yet.
