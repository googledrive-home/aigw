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
};

export const games: Game[] = [
  {
    id: "sidecut",
    title: "Sidecut",
    logo: "SIDECUT",
    tagline: "Find your line.",
    description: "A 3D snowboarding game set on mountain terrain, with lifts, rails and trees. The game listing describes WebGL 2 rendering and browser play.",
    category: "Sports",
    url: "https://playsidecut.com/",
    verified: true,
    art: "snow",
    controls: "Look toward the line where you want to land. Exact controls are shown by the game.",
    requirements: "WebGL 2-capable browser and hardware acceleration."
  },
  {
    id: "claude-artifact",
    title: "Claude Artifact",
    tagline: "An interactive creation.",
    description: "The supplied Claude Artifact address could not be inspected, so its actual title, genre and loading behaviour remain unverified.",
    category: "Other",
    url: "https://claude.ai/artifact/6V1cX7KTosdZHzBCVxYxMo",
    verified: false,
    art: "violet",
    controls: "Depends on the artifact.",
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
    verified: true,
    art: "ember",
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
    tagline: "A cold start.",
    description: "The supplied game page could not be inspected. Its title and original address are preserved without guessing at its genre or requirements.",
    category: "Other",
    url: "https://flxrnc.github.io/black-ice/",
    verified: false,
    art: "ice",
    controls: "Not verified.",
    requirements: "Not verified."
  },
  {
    id: "saltlight",
    title: "Saltlight",
    tagline: "A new horizon.",
    description: "The supplied game page could not be inspected. Its title and original address are preserved without guessing at its gameplay.",
    category: "Other",
    url: "https://saltlight.veltor.space/",
    verified: false,
    art: "gold",
    controls: "Not verified.",
    requirements: "Not verified."
  },
  {
    id: "forest-walk",
    title: "Forest Walk",
    tagline: "Take the quiet path.",
    description: "The supplied page could not be inspected. Its original #oak anchor is preserved exactly so the link still points to the requested starting section.",
    category: "Exploration",
    url: "https://forest.showthrough.com/#oak",
    verified: false,
    art: "forest",
    controls: "Not verified.",
    requirements: "Not verified."
  },
  {
    id: "firnline",
    title: "Firnline",
    logo: "FIRNLINE",
    tagline: "Summit to village.",
    description: "A downhill skiing game with one continuous run from a mountain summit to an alpine village, weaving through slalom gates on snowy slopes.",
    category: "Sports",
    url: "https://iammonzurul.github.io/firnline/",
    verified: true,
    art: "firn",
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
    verified: true,
    art: "globe",
    controls: "Rotate and zoom the globe, enter a country, then submit your guess.",
    requirements: "A modern browser and an internet connection."
  },
  {
    id: "googoovolley",
    title: "Goo Goo Volley",
    logo: "GOO GOO VOLLEY",
    tagline: "Squishy beach volleyball.",
    description: "A browser volleyball game with squishy 3D characters on a beach court. Its listing describes solo play against CPU opponents, private matches and two-player local play.",
    category: "Sports",
    url: "https://googoovolley.getwimi.app/",
    verified: true,
    art: "court",
    controls: "The game listing describes arrow keys or A/D to move, and Up, W or Space to jump.",
    requirements: "Modern browser with WebGL support."
  },
  {
    id: "yamabikoimi",
    title: "Yamabikoimi",
    tagline: "A saved place.",
    description: "The supplied game page could not be inspected. Its original name and address are preserved; gameplay details are not guessed.",
    category: "Other",
    url: "https://anmolmoses.com/yamabikoimi.app/",
    verified: false,
    art: "rose",
    controls: "Not verified.",
    requirements: "Not verified."
  },
  {
    id: "second-reef",
    title: "Second Reef",
    logo: "SECOND REEF",
    tagline: "0.0 seconds in the barrel.",
    description: "A first-person surf game in the browser. Its page describes paddling out and riding waves at spots including Teahupoʻo, Uluwatu, Pipeline and Nazaré, with replay features.",
    category: "Sports",
    url: "https://secondreef.surf/",
    verified: true,
    art: "ocean",
    artwork: "https://secondreef.surf/look/water.webp",
    previewPoster: "https://secondreef.surf/look/water.webp",
    previewVideo: "https://secondreef.surf/look/film.mp4",
    controls: "The page recommends turning your phone sideways for landscape play. In-game help is available from its menu.",
    requirements: "JavaScript-enabled browser; landscape orientation is recommended on phones."
  },
  {
    id: "skyline",
    title: "Skyline",
    tagline: "Look beyond.",
    description: "The supplied game page could not be inspected. The original title and address are kept as supplied, with its genre and requirements marked unverified.",
    category: "Other",
    url: "https://skyline.supernovalabs.co.uk/",
    verified: false,
    art: "skyline",
    controls: "Not verified.",
    requirements: "Not verified."
  },
  {
    id: "baron",
    title: "Baron",
    logo: "BARON",
    tagline: "A biplane in every browser.",
    description: "A browser biplane flight game with free-flight, cross-country and skywriting modes. Its own page lists keyboard and gamepad controls and says WebGL 2 is required.",
    category: "Simulation",
    url: "https://baron.by.dai.studio/",
    verified: true,
    art: "flight",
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
    verified: true,
    art: "neon",
    controls: "W/A/S/D drive and steer, Space handbrake, R radio, H horn, C look back, T change time, P pause.",
    requirements: "Desktop browser with WebGL; a keyboard is recommended."
  }
];