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

Some supplied entries do not publish a usable public screenshot or trailer, so those cards use the game's name treatment and a restrained interface background rather than unrelated imagery. Goo Goo Volley now links to its verified game page at https://googoovolley.getwimi.app/.

## Game artwork and previews

The library uses matching artwork or gameplay captures where a source or listing publishes them. Some selected-game backgrounds slowly pan across a still image; Midnight Grid rotates through a set of gameplay captures. Second Reef uses a creator-hosted looping film. These are not all live gameplay videos: titles without a verified public image or video keep a restrained name-led background instead of showing unrelated footage.

External image sources used include the relevant game pages/listings from PromptShipped, BrowserGaming, AI8Games, VibeGamer and the 3D Web Games directory, plus creator-hosted artwork from Rann Out and Second Reef.

## GitHub Pages

The included GitHub Actions workflow builds the site and deploys the `dist` directory to GitHub Pages on pushes to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.

The Vite configuration uses relative asset paths so the site works at the repository's GitHub Pages project URL.
