# AIGW PLAY

AIGW PLAY is a local-first browser-game console built with React, TypeScript and Vite. It is an independent project with original artwork and branding; it is not affiliated with Sony or PlayStation.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`. Run the TypeScript check with `npm run lint`.

## Features

- Console boot screen and local profile selector.
- Guest access, profile creation/editing/deletion and optional local demo passcodes.
- Profile-specific favourites, recent game activity and settings.
- Home carousel, searchable/filterable game library, details pages and original artwork.
- Embedded game launch with a direct-open fallback when a source blocks iframes.
- Keyboard navigation, browser Gamepad API support, fullscreen and quick menu.
- Dark/light themes, accent colours, reduced motion, display, audio and storage settings.
- Responsive desktop, tablet and mobile layouts.

All profiles and preferences stay in the current browser's local storage. AIGW PLAY does not collect PlayStation Network credentials or send profile data to a server.

## External games

External sites control whether their pages can be embedded. AIGW PLAY does not bypass their frame policies. If an embedded game is blank, use **Open original** to launch the source website in a separate tab. A blank iframe cannot always be distinguished from a blocked page because browsers do not expose cross-origin frame errors to the parent page.

A few supplied sources could not be inspected when the catalogue was created; those cards are clearly marked unverified. The Googoovolley URL is retained exactly as supplied but is not launchable until its host address is corrected.

## GitHub Pages

The included GitHub Actions workflow builds the site and deploys the `dist` directory to GitHub Pages on pushes to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.

The Vite configuration uses relative asset paths so the site works at the repository's GitHub Pages project URL.
