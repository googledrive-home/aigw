export type Game = {
  id: string;
  title: string;
  description: string;
  category: string;
  url: string;
  verified: boolean;
  urlNeedsCheck?: boolean;
  art: string;
  tagline: string;
  controls: string;
  requirements: string;
  logo?: string;
  logoSubtitle?: string;
  artwork?: string;
  previewVideo?: string;
  previewPoster?: string;
  previewImage?: string;
  previewGallery?: string[];
  artworkFit?: "cover" | "contain";
  artworkCredit?: string;
  launchMethod: "disabled" | "embedded" | "external";
  newlyAdded?: boolean;
};

export const games: Game[] = [
  {
    id: "sidecut",
    title: "Sidecut",
    logo: "SIDECUT",
    artwork: "https://www.promptshipped.com/shots/3042d19e7427.webp",
    artworkFit: "contain",
    artworkCredit: "PromptShipped / Sidecut listing",
    tagline: "Find your line.",
    description: "A 3D snowboarding game set on mountain terrain, with lifts, rails and trees. The game listing describes WebGL 2 rendering and browser play.",
    category: "Sports",
    url: "https://playsidecut.com/",
    launchMethod: "embedded",
    verified: true,
    art: "snow",
    controls: "Look toward the line where you want to land. Exact controls are shown by the game.",
    requirements: "WebGL 2-capable browser and hardware acceleration."
  },
  {
    id: "claude-artifact",
    title: "F1 Pencil Racing",
    logo: "F1",
    logoSubtitle: "PENCIL RACING",
    tagline: "Race clean. Keep your time.",
    description: "A pencil-style Formula 1 racing game built as a Claude Artifact. Open the original artifact to play and follow its on-screen instructions for controls and rules.",
    category: "Racing",
    url: "https://claude.ai/artifact/6V1cX7KTosdZHzBCVxYxMo",
    launchMethod: "embedded",
    verified: false,
    art: "f1",
    artworkFit: "contain",
    controls: "Use the controls and penalty rules shown inside the Claude Artifact.",
    requirements: "The source may require access to Claude."
  },
  {
    id: "ironclod",
    title: "Ironclod",
    logo: "IRONCLOD",
    tagline: "Night Dirt Series.",
    description: "A 3D monster-truck racing game with selectable trucks, dirt tracks and nitro boosts. Its listing describes multiple tracks and difficulty settings.",
    category: "Racing",
    url: "https://ironclod.space.fast/",
    launchMethod: "embedded",
    verified: true,
    art: "ember",
    artwork: "https://www.promptshipped.com/shots/71553b7004a0.webp",
    previewImage: "https://www.promptshipped.com/shots/71553b7004a0.webp",
    artworkCredit: "PromptShipped / Ironclod listing",
    controls: "Keyboard and touch controls are available; see the game's own controls screen.",
    requirements: "A modern browser with WebGL support."
  },
  {
    id: "rannout",
    title: "Rann Out",
    logo: "RANN OUT",
    logoSubtitle: "THE RAKHDU GANG",
    tagline: "The Rakhdu Gang.",
    description: "A browser driving game set in the white salt desert of Kutch. The creator's page describes a story mode, a free run with 25 trucks, ramps and nitro, and a night party mode.",
    category: "Racing",
    url: "https://rannout.chetangoti.com/play/",
    launchMethod: "embedded",
    verified: true,
    art: "mint",
    artwork: "https://rannout.chetangoti.com/front/poster/lorry-wide.webp",
    controls: "The game's page describes keyboard and phone play; use the in-game controls.",
    requirements: "Modern browser with WebGL support."
  },
  {
    id: "black-ice",
    title: "Black Ice",
    logo: "BLACK ICE",
    tagline: "The aurora has a tail. Follow it.",
    description: "A first-person winter exploration game in a snowy village beneath the northern lights. Follow a glowing aurora fox and discover the frozen lake, snowman, rink and other quiet activities.",
    category: "Exploration",
    url: "https://flxrnc.github.io/black-ice/",
    launchMethod: "embedded",
    verified: true,
    art: "ice",
    artwork: "https://browsergaming.com/_astro/black-ice.DmMkjiyG_Z1g6xcC.webp",
    previewImage: "https://browsergaming.com/_astro/black-ice.DmMkjiyG_Z1g6xcC.webp",
    artworkCredit: "BrowserGaming / Black Ice listing",
    controls: "WASD or arrow keys to walk; Shift to move faster. Mouse interactions are used for the snow activities. E takes or puts down the shovel; X makes a snow angel.",
    requirements: "Desktop browser with WebGL; keyboard, mouse and headphones are recommended."
  },
  {
    id: "saltlight",
    title: "Saltlight",
    logo: "SALTLIGHT",
    tagline: "Set sail. Kindle seven lighthouses.",
    description: "A 3D browser sailing adventure. Sail a small ship across dark seas, relight seven lighthouses, collect lamp oil, take bounty contracts and line up broadside battles against raiders. Progress is saved in the browser.",
    category: "Adventure",
    url: "https://saltlight.veltor.space/",
    launchMethod: "embedded",
    verified: true,
    art: "saltlight",
    artwork: "https://www.promptshipped.com/shots/dfda47e266a1.webp",
    previewImage: "https://www.promptshipped.com/shots/dfda47e266a1.webp",
    artworkCredit: "PromptShipped / Saltlight creator listing",
    artworkFit: "contain",
    controls: "W raises the sail; S shortens it. Use the game’s on-screen controls for steering and broadside actions.",
    requirements: "Modern browser with WebGL 2. Headphones are recommended by the game’s title screen."
  },
  {
    id: "forest-walk",
    title: "Forest Walk",
    logo: "FOREST WALK",
    tagline: "Take the quiet path.",
    description: "A 3D forest exploration game with a loop trail, five landmarks, a campfire, a swimming pool and wildlife. The field journal tracks 18 discoveries, with some appearing only after dark.",
    category: "Exploration",
    url: "https://forest.showthrough.com/#oak",
    launchMethod: "embedded",
    verified: true,
    art: "forest",
    artwork: "https://www.promptshipped.com/shots/3583d7f26e4d.webp",
    previewImage: "https://www.promptshipped.com/shots/3583d7f26e4d.webp",
    artworkCredit: "PromptShipped / Forest Walk listing",
    controls: "WASD to walk, mouse to look, Shift to run. Use the on-screen field journal and interaction prompts.",
    requirements: "Modern browser with WebGL; keyboard and mouse or touch."
  },
  {
    id: "firnline",
    title: "Firnline",
    logo: "FIRNLINE",
    tagline: "Summit to village.",
    description: "A downhill skiing game with one continuous run from a mountain summit to an alpine village, weaving through slalom gates on snowy slopes.",
    category: "Sports",
    url: "https://iammonzurul.github.io/firnline/",
    launchMethod: "embedded",
    verified: true,
    art: "firn",
    artwork: "https://www.promptshipped.com/shots/e646bc38bfd9.webp",
    previewImage: "https://www.promptshipped.com/shots/e646bc38bfd9.webp",
    artworkCredit: "PromptShipped / Firnline listing",
    controls: "Follow the controls shown in the game. A keyboard is recommended for desktop play.",
    requirements: "Modern browser with WebGL support."
  },
  {
    id: "five-flags",
    title: "Five Flags",
    tagline: "Know your world.",
    description: "A daily geography guessing game. Find where five flags are placed on a borderless satellite globe; daily and practice play are described by the game's listing.",
    category: "Quiz",
    url: "https://fiveflags.gg/",
    launchMethod: "embedded",
    verified: true,
    art: "globe",
    artwork: "https://ai8games.com/shots/five-flags-640.webp",
    previewImage: "https://ai8games.com/shots/five-flags-640.webp",
    artworkCredit: "AI8Games / Five Flags listing",
    controls: "Rotate and zoom the globe, enter a country, then submit your guess.",
    requirements: "A modern browser and an internet connection."
  },
  {
    id: "googoovolley",
    title: "Goo Goo Volley",
    logo: "GOO GOO",
    logoSubtitle: "VOLLEY",
    tagline: "Squishy beach volleyball.",
    description: "A browser volleyball game with squishy 3D characters on a beach court. Its listing describes solo play against CPU opponents, private matches and two-player local play.",
    category: "Sports",
    url: "https://googoovolley.getwimi.app/",
    launchMethod: "embedded",
    verified: true,
    art: "court",
    controls: "The game listing describes arrow keys or A/D to move, and Up, W or Space to jump.",
    requirements: "Modern browser with WebGL support."
  },
  {
    id: "yamabikoimi",
    title: "Yamabiko",
    logo: "YAMABIKO",
    logoSubtitle: "CHAPTER ONE · THE LAST BUS",
    tagline: "The last bus of the season.",
    description: "A first-person mountain story about Haru, a sound editor in Tokyo, travelling by the last bus of the season to a mountain village connected to Haru's father. Explore, listen and fill a journal.",
    category: "Exploration",
    url: "https://anmolmoses.com/yamabikoimi.app/",
    launchMethod: "embedded",
    verified: true,
    art: "rose",
    artwork: "https://www.promptshipped.com/shots/34501c52ecd9.webp",
    previewImage: "https://www.promptshipped.com/shots/34501c52ecd9.webp",
    artworkFit: "cover",
    artworkCredit: "PromptShipped / YAMABIKO listing",
    controls: "WASD to walk, mouse to look, E to interact, 1–3 to answer prompts, Space to skip a shot and J for the journal.",
    requirements: "Desktop browser with headphones; the initial load is about 105 MB."
  },
  {
    id: "second-reef",
    title: "Second Reef",
    logo: "SECOND REEF",
    tagline: "0.0 seconds in the barrel.",
    description: "A first-person surf game in the browser. Its page describes paddling out and riding waves at spots including Teahupoʻo, Uluwatu, Pipeline and Nazaré, with replay features.",
    category: "Sports",
    url: "https://secondreef.surf/",
    launchMethod: "embedded",
    verified: true,
    art: "ocean",
    artwork: "https://secondreef.surf/look/water.webp",
    previewImage: "https://secondreef.surf/look/water.webp",
    previewPoster: "https://secondreef.surf/look/water.webp",
    previewVideo: "https://secondreef.surf/look/film.mp4",
    controls: "The page recommends turning your phone sideways for landscape play. In-game help is available from its menu.",
    requirements: "JavaScript-enabled browser; landscape orientation is recommended on phones."
  },
  {
    id: "skyline",
    title: "Skyline FPV",
    logo: "SKYLINE",
    logoSubtitle: "FPV DRONE SIMULATOR",
    tagline: "Fly the lines above the town.",
    description: "A browser FPV drone simulator set in a procedurally generated northern mill town. Choose from 12 craft and 8 session modes, including freestyle, trick sessions, races, chases and a tutorial. The flight model includes Betaflight-style rates, battery sag, wind and radio-link behaviour.",
    category: "Simulation",
    url: "https://skyline.supernovalabs.co.uk/",
    launchMethod: "embedded",
    verified: true,
    art: "drone",
    controls: "Supports a USB radio, gamepad, keyboard or touch sticks. Use the in-game setup and control guide for your chosen device.",
    requirements: "Modern browser with WebGL. A compatible radio controller or gamepad is recommended for flight control."
  },
  {
    id: "baron",
    title: "Baron",
    logo: "BARON",
    tagline: "A biplane in every browser.",
    description: "A browser biplane flight game with free-flight, cross-country and skywriting modes. Its own page lists keyboard and gamepad controls and says WebGL 2 is required.",
    category: "Simulation",
    url: "https://baron.by.dai.studio/",
    launchMethod: "embedded",
    verified: true,
    art: "flight",
    artwork: "https://raw.githubusercontent.com/greenrobotllc/3d-web-games-directory/main/games/baron/screenshots/baron-2026-11-30T03-48-53-956Z.jpg",
    previewImage: "https://raw.githubusercontent.com/greenrobotllc/3d-web-games-directory/main/games/baron/screenshots/baron-2026-11-30T03-48-53-956Z.jpg",
    artworkCredit: "3D Web Games directory / Baron cover",
    controls: "Keyboard: W/S pitch, A/D roll, Q/E rudder, 1–0 throttle, F/V flaps, Esc pause. Gamepad: left stick flies.",
    requirements: "WebGL 2 and a modern browser. Hardware acceleration may be needed."
  },
  {
    id: "midnight-grid",
    title: "Midnight Grid",
    logo: "MIDNIGHT GRID",
    tagline: "The city is yours.",
    description: "An open-world city-driving game that runs in the browser, with procedural streets, traffic, a day–night cycle and an in-car radio.",
    category: "Racing",
    url: "https://mikenevermiss.github.io/midnight-grid/",
    launchMethod: "embedded",
    verified: true,
    art: "neon",
    artwork: "https://cdn.vibegamer.io/submissions/b3c7a394-ba4f-4e5f-a57c-e90763509feb-midnight-grid-cover.webp",
    previewImage: "https://cdn.vibegamer.io/submissions/b75692bd-79a0-4889-98a9-a211ad9c0e19-midnight-grid-shot-1.jpg",
    previewGallery: [
      "https://cdn.vibegamer.io/submissions/b75692bd-79a0-4889-98a9-a211ad9c0e19-midnight-grid-shot-1.jpg",
      "https://cdn.vibegamer.io/submissions/9346a862-68a3-4831-9a55-735f20f17f51-midnight-grid-shot-2.jpg",
      "https://cdn.vibegamer.io/submissions/1ec1568a-0038-4e67-9c99-d6bdafbc8be0-midnight-grid-shot-3.jpg",
      "https://cdn.vibegamer.io/submissions/47166307-65e0-4895-b75e-12d57b946b5a-midnight-grid-shot-4.jpg",
      "https://cdn.vibegamer.io/submissions/c814d3a4-c153-4f0c-bd50-1dd958043bcb-midnight-grid-shot-5.jpg"
    ],
    artworkCredit: "VibeGamer / Midnight Grid screenshots",
    controls: "W/A/S/D drive and steer, Space handbrake, R radio, H horn, C look back, T change time, P pause.",
    requirements: "Desktop browser with WebGL; a keyboard is recommended."
  }
  ,
  {
    id: "strada-passo-sera",
    title: "Strada Passo Sera",
    logo: "STRADA",
    logoSubtitle: "PASSO SERA",
    tagline: "Source verification pending.",
    description: "A provisional catalogue entry for the exact address supplied to AIGW PLAY. The supplied domain could not be accessed during verification, so the title, playable build, description, controls, artwork and embedding permissions remain unconfirmed. No alternative domain has been substituted.",
    category: "Racing",
    url: "https://stradapassosera.app/",
    launchMethod: "disabled",
    verified: false,
    urlNeedsCheck: true,
    art: "strada-pending",
    controls: "Not verified. Controls will be added only after the exact source is confirmed.",
    requirements: "Not verified. The supplied domain must be checked before launch is enabled.",
    newlyAdded: true
  },
  {
    id: "elderglen",
    title: "Elderglen",
    logo: "ELDERGLEN",
    tagline: "A quiet place. Take your time.",
    description: "A calm, stylised 3D browser exploration experience set in a procedural world of meadows, forests, rivers, lakes and mountains. Its project documentation describes nine marked locations, a day/night cycle, wildlife and ambient environments, a discovery journal, and generated ambient music.",
    category: "Exploration",
    url: "https://ponyfizz2.github.io/elderglen/",
    verified: true,
    launchMethod: "external",
    newlyAdded: true,
    art: "elderglen",
    artwork: "https://ponyfizz2.github.io/elderglen/screenshot.jpg",
    artworkCredit: "Elderglen official project README screenshot",
    controls: "W/A/S/D or arrow keys to walk; click once and use the mouse to look; Shift to sprint; E to examine discoveries; J to open the journal; Escape to pause or open settings. Mobile touch controls are documented by the game.",
    requirements: "Modern browser with WebGL support. Desktop keyboard and mouse or supported mobile touch controls. The game's sound begins after the first click or tap.",
  }
];
