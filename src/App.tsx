import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type FormEvent, type MouseEvent, type ReactNode, type SetStateAction } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clock3, Compass, ExternalLink, Gamepad2, Github, Globe, Grid2X2, Heart, Home,
  Info, Keyboard, Library, LogOut, Maximize2, Menu, Monitor, Moon, Mountain, Play,
  Plus, Search, Settings as SettingsIcon, ShieldCheck, SlidersHorizontal, Sparkles,
  Sun, Trash2, UserRound, Volume2, VolumeX, Waves, X, Zap
} from "lucide-react";
import { games, type Game } from "./data/games";
import { playConsoleSound } from "./lib/consoleAudio";

type Theme = "dark" | "light";
type ConsoleThemePreset = "midnight" | "aurora" | "neon" | "minimal" | "cyber" | "arctic" | "sunset" | "custom";
type Settings = {
  theme: Theme;
  accent: string;
  reducedMotion: boolean;
  animatedBackground: boolean;
  interfaceSound: boolean;
  uiScale: number;
  consoleTheme: ConsoleThemePreset;
  backgroundColor: string;
  secondaryColor: string;
  brightness: number;
  cardStyle: "glass" | "flat" | "poster";
  backgroundEffects: boolean;
  animationIntensity: number;
  transitionStyle: "cinematic" | "smooth" | "instant";
  hoverEffects: boolean;
  launchAnimations: boolean;
  ambientEffects: boolean;
  customThemeName: string;
};
type RecentGame = { gameId: string; at: number; method: "embedded" | "external" };
type Profile = {
  id: string;
  name: string;
  avatar: string;
  color: string;
  favorites: string[];
  recent: RecentGame[];
  launches: Record<string, number>;
  settings: Settings;
  passcode?: { salt: string; verifier: string };
};
type Store = { profiles: Profile[]; activeId: string };
type Notice = { id: number; message: string; kind: "info" | "success" | "warning" };
type DialogMode = "create" | "edit" | "unlock" | null;
type View = "home" | "library" | "media" | "settings";

const STORAGE_KEY = "aigw-play-console-v2";
const LEGACY_STORAGE_KEY = "aigw-play-console-v1";
const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  accent: "#74d9ff",
  reducedMotion: false,
  animatedBackground: true,
  interfaceSound: true,
  uiScale: 1,
  consoleTheme: "midnight",
  backgroundColor: "#080b13",
  secondaryColor: "#101b2a",
  brightness: 1,
  cardStyle: "glass",
  backgroundEffects: true,
  animationIntensity: 1,
  transitionStyle: "cinematic",
  hoverEffects: true,
  launchAnimations: true,
  ambientEffects: true,
  customThemeName: "My Console"
};
const AVATARS = ["◈", "✦", "◉", "◆", "✧", "⬡", "✺", "●"];
const ACCENTS = ["#74d9ff", "#a78bfa", "#72e2b0", "#f3bd74", "#f18cae", "#92a8ff"];
const CONSOLE_THEMES: Array<{ id: ConsoleThemePreset; name: string; description: string; backgroundColor: string; secondaryColor: string; accent: string }> = [
  { id: "midnight", name: "Midnight", description: "Deep black, navy and quiet blue light.", backgroundColor: "#080b13", secondaryColor: "#142238", accent: "#74d9ff" },
  { id: "aurora", name: "Aurora", description: "Northern blue, green and violet atmosphere.", backgroundColor: "#07151b", secondaryColor: "#163b40", accent: "#80e3ca" },
  { id: "neon", name: "Neon", description: "Dark surfaces with electric colour.", backgroundColor: "#0b0715", secondaryColor: "#2a1539", accent: "#f36bda" },
  { id: "minimal", name: "Minimal", description: "Clean graphite surfaces and restrained highlights.", backgroundColor: "#11151b", secondaryColor: "#252c36", accent: "#d5deeb" },
  { id: "cyber", name: "Cyber", description: "Futuristic navy with vivid cyan accents.", backgroundColor: "#060b18", secondaryColor: "#142844", accent: "#54efff" },
  { id: "arctic", name: "Arctic", description: "Cool blue surfaces and icy white light.", backgroundColor: "#0a1725", secondaryColor: "#1c3851", accent: "#a6e4ff" },
  { id: "sunset", name: "Sunset", description: "Warm amber, red and purple tones.", backgroundColor: "#1b1019", secondaryColor: "#3a2030", accent: "#ffad76" }
];
const CATEGORIES = ["All Games", "Recently Played", "Favourites", "New Games", "Arcade", "Racing", "Exploration", "Simulation", "Strategy", "Sports", "Quiz", "Other"];

function makeGuest(): Profile {
  return {
    id: "guest",
    name: "Guest",
    avatar: "◈",
    color: "#74d9ff",
    favorites: [],
    recent: [],
    launches: {},
    settings: { ...DEFAULT_SETTINGS }
  };
}

function readStore(): Store {
  try {
    const currentData = localStorage.getItem(STORAGE_KEY);
    const migratingLegacy = !currentData;
    const saved = currentData ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Store;
      if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const profiles = parsed.profiles.map((p) => ({
          ...makeGuest(),
          ...p,
          favorites: Array.isArray(p.favorites) ? p.favorites : [],
          recent: Array.isArray(p.recent) ? p.recent : [],
          launches: p.launches ?? {},
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}), ...(migratingLegacy ? { interfaceSound: true } : {}) }
        }));
        const activeId = profiles.some((p) => p.id === parsed.activeId) ? parsed.activeId : profiles[0].id;
        return { profiles, activeId };
      }
    }
  } catch {
    // A fresh guest profile is safer than blocking the console on invalid local data.
  }
  return { profiles: [makeGuest()], activeId: "guest" };
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function derivePasscode(passcode: string, saltHex?: string): Promise<{ salt: string; verifier: string }> {
  if (!crypto.subtle) throw new Error("Secure browser storage is unavailable in this context.");
  const salt = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g)?.map((v) => parseInt(v, 16)) ?? [])
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(passcode), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" }, key, 256);
  return { salt: bytesToHex(salt.buffer), verifier: bytesToHex(bits) };
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "G";
}

function App() {
  const [store, setStore] = useState<Store>(() => readStore());
  const activeProfile = store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0] ?? makeGuest();
  const settings = activeProfile.settings ?? DEFAULT_SETTINGS;

  const playUiSound = (kind: "move" | "select" | "back" = "select") => {
    playConsoleSound(kind, settings.interfaceSound);
  };
  const captureUiClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const button = target.closest("button");
    if (!button || button.disabled || button.closest(".game-launcher")) return;
    playUiSound(button.dataset.sound === "back" ? "back" : "select");
  };
  const [stage, setStage] = useState<"gate" | "boot" | "profiles" | "console">(() => {
    try {
      return sessionStorage.getItem("aigw-play-page-gate") === "passed" ? "boot" : "gate";
    } catch {
      return "gate";
    }
  });
  const [gateValue, setGateValue] = useState("404");
  const [gateEditing, setGateEditing] = useState(false);
  const [gateError, setGateError] = useState("");
  const [view, setView] = useState<View>("home");
  const [selectedGameId, setSelectedGameId] = useState(games[0].id);
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [launchCentreGameId, setLaunchCentreGameId] = useState<string | null>(null);
  const [launchCentrePhase, setLaunchCentrePhase] = useState<"ready" | "launching">("ready");
  const [launcherGameId, setLauncherGameId] = useState<string | null>(null);
  const [launchPhase, setLaunchPhase] = useState<"loading" | "playing">("loading");
  const [themeDraft, setThemeDraft] = useState<Partial<Settings>>({});
  const consoleSettings: Settings = { ...DEFAULT_SETTINGS, ...settings, ...themeDraft };
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [frameTimedOut, setFrameTimedOut] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [quickMenu, setQuickMenu] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [noticePanel, setNoticePanel] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [pendingProfileId, setPendingProfileId] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState({ name: "", avatar: "◈", color: "#74d9ff", passcode: "" });
  const [clearPasscode, setClearPasscode] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Games");
  const [sortMode, setSortMode] = useState("Recommended");
  const [libraryLayout, setLibraryLayout] = useState<"grid" | "list">("grid");
  const [settingsSection, setSettingsSection] = useState("Appearance");
  const [controllerConnected, setControllerConnected] = useState(false);
  const [toast, setToast] = useState<Notice | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [storageConfirm, setStorageConfirm] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const gateInputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLDivElement>(null);
  const previousPad = useRef<Record<string, boolean>>({});

  const selectedGame = games.find((g) => g.id === selectedGameId) ?? games[0];
  const detailGame = detailGameId ? games.find((g) => g.id === detailGameId) ?? null : null;
  const launchCentreGame = launchCentreGameId ? games.find((g) => g.id === launchCentreGameId) ?? null : null;
  const launcherGame = launcherGameId ? games.find((g) => g.id === launcherGameId) ?? null : null;

  useEffect(() => {
    if (stage !== "boot") return;
    const timer = window.setTimeout(() => setStage("profiles"), 1150);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Preferences remain usable for this session even when storage is unavailable.
    }
  }, [store]);

  useEffect(() => {
    if (launcherGameId && launchPhase === "loading") {
      const timer = window.setTimeout(() => setLaunchPhase("playing"), 1050);
      return () => window.clearTimeout(timer);
    }
  }, [launcherGameId, launchPhase]);

  useEffect(() => {
    if (!launchCentreGameId || launchCentrePhase !== "launching") return;
    const timer = window.setTimeout(() => {
      setLaunchCentreGameId(null);
      setLaunchCentrePhase("ready");
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [launchCentreGameId, launchCentrePhase]);

  useEffect(() => {
    if (launcherGameId && launchPhase === "playing") {
      setFrameLoaded(false);
      setFrameTimedOut(false);
      const timer = window.setTimeout(() => setFrameTimedOut(true), 10000);
      return () => window.clearTimeout(timer);
    }
  }, [launcherGameId, launchPhase, frameKey]);

  const pushNotice = (message: string, kind: Notice["kind"] = "info") => {
    const item = { id: Date.now() + Math.floor(Math.random() * 1000), message, kind };
    setNotices((old) => [item, ...old].slice(0, 8));
    setToast(item);
    window.setTimeout(() => setToast((current) => current?.id === item.id ? null : current), 3600);
  };

  const updateActive = (updater: (profile: Profile) => Profile) => {
    setStore((current) => ({
      ...current,
      profiles: current.profiles.map((p) => p.id === current.activeId ? updater(p) : p)
    }));
  };

  const saveSettings = (patch: Partial<Settings>) => {
    updateActive((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
    pushNotice("Settings saved to this profile.", "success");
  };

  const isFavorite = (gameId: string) => activeProfile.favorites.includes(gameId);

  const toggleFavorite = (gameId: string) => {
    const adding = !activeProfile.favorites.includes(gameId);
    updateActive((p) => ({
      ...p,
      favorites: adding ? [...p.favorites, gameId] : p.favorites.filter((id) => id !== gameId)
    }));
    pushNotice(adding ? "Added to favourites." : "Removed from favourites.", "success");
  };

  const recordOpen = (gameId: string, method: "embedded" | "external") => {
    updateActive((p) => ({
      ...p,
      recent: [{ gameId, at: Date.now(), method }, ...p.recent.filter((r) => r.gameId !== gameId)].slice(0, 12),
      launches: { ...p.launches, [gameId]: (p.launches[gameId] ?? 0) + 1 }
    }));
  };

  const launchGame = (game: Game) => {
    if (game.urlNeedsCheck) {
      pushNotice("This address needs checking before it can be opened.", "warning");
      return;
    }
    setSelectedGameId(game.id);
    setDetailGameId(null);
    setLaunchCentreGameId(game.id);
    setLaunchCentrePhase("ready");
  };

  const beginGameLaunch = (game: Game) => {
    if (game.urlNeedsCheck) {
      pushNotice("This address needs checking before it can be opened.", "warning");
      return;
    }
    if (game.launchMethod === "external") {
      const opened = window.open(game.url, "_blank");
      if (!opened) {
        pushNotice("Your browser blocked the new tab. Allow pop-ups for AIGW PLAY, then select Play Now again.", "warning");
        return;
      }
      try { opened.opener = null; } catch { /* The game can still open if opener isolation is unavailable. */ }
      recordOpen(game.id, "external");
      if (settings.launchAnimations) setLaunchCentrePhase("launching");
      else setLaunchCentreGameId(null);
      pushNotice("The game is opening in a new tab. Its loading progress is controlled by the original website.", "success");
      return;
    }
    setLaunchCentreGameId(null);
    setLauncherGameId(game.id);
    setLaunchPhase(settings.launchAnimations ? "loading" : "playing");
    setFrameKey((v) => v + 1);
    recordOpen(game.id, "embedded");
  };

  const openOriginal = (game: Game) => {
    if (game.urlNeedsCheck) {
      pushNotice("No browser tab was opened because this address is not verified.", "warning");
      return;
    }
    window.open(game.url, "_blank", "noopener,noreferrer");
    recordOpen(game.id, "external");
    pushNotice("Opening the original game website in a new tab.", "success");
  };

  const exitGame = () => {
    setLauncherGameId(null);
    setLaunchPhase("loading");
    setQuickMenu(false);
    setFrameLoaded(false);
  };

  const enterProfile = (id: string) => {
    setStore((current) => ({ ...current, activeId: id }));
    setDialogMode(null);
    setPendingProfileId(null);
    setStage("console");
    setView("home");
    setThemeDraft({});
    setProfileMenu(false);
    pushNotice("Welcome back.", "success");
  };

  const chooseProfile = (profile: Profile) => {
    if (profile.passcode) {
      setPendingProfileId(profile.id);
      setProfileForm({ name: profile.name, avatar: profile.avatar, color: profile.color, passcode: "" });
      setProfileError("");
      setDialogMode("unlock");
    } else {
      enterProfile(profile.id);
    }
  };

  const startCreateProfile = () => {
    setEditingProfileId(null);
    setProfileForm({ name: "", avatar: AVATARS[0], color: ACCENTS[0], passcode: "" });
    setClearPasscode(false);
    setProfileError("");
    setDialogMode("create");
  };

  const startEditProfile = (profile: Profile) => {
    setEditingProfileId(profile.id);
    setProfileForm({ name: profile.name, avatar: profile.avatar, color: profile.color, passcode: "" });
    setClearPasscode(false);
    setProfileError("");
    setDialogMode("edit");
  };

  const submitProfileDialog = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError("");
    if (dialogMode === "unlock") {
      const target = store.profiles.find((p) => p.id === pendingProfileId);
      if (!target?.passcode) return;
      try {
        const candidate = await derivePasscode(profileForm.passcode, target.passcode.salt);
        if (candidate.verifier !== target.passcode.verifier) {
          setProfileError("That passcode did not match.");
          return;
        }
        enterProfile(target.id);
      } catch {
        setProfileError("Secure passcode checking is unavailable in this browser context.");
      }
      return;
    }

    const name = profileForm.name.trim();
    if (!name) {
      setProfileError("Add a display name first.");
      return;
    }
    if (profileForm.passcode && !/^\d{4,8}$/.test(profileForm.passcode)) {
      setProfileError("Use 4–8 digits for the optional local demo passcode.");
      return;
    }
    try {
      let verifier: Profile["passcode"] | undefined;
      if (profileForm.passcode) verifier = await derivePasscode(profileForm.passcode);
      if (dialogMode === "create") {
        const profile: Profile = {
          id: "profile-" + Date.now().toString(36),
          name,
          avatar: profileForm.avatar,
          color: profileForm.color,
          favorites: [],
          recent: [],
          launches: {},
          settings: { ...DEFAULT_SETTINGS },
          passcode: verifier
        };
        setStore((current) => ({ profiles: [...current.profiles, profile], activeId: profile.id }));
        setDialogMode(null);
        setStage("console");
        setView("home");
        pushNotice("Local profile created.", "success");
      } else if (dialogMode === "edit" && editingProfileId) {
        setStore((current) => ({
          ...current,
          profiles: current.profiles.map((p) => p.id === editingProfileId
            ? { ...p, name, avatar: profileForm.avatar, color: profileForm.color, passcode: clearPasscode ? undefined : (verifier ?? p.passcode) }
            : p)
        }));
        setDialogMode(null);
        pushNotice("Profile updated.", "success");
      }
    } catch {
      setProfileError("The browser could not create a secure passcode verifier. Try without a passcode.");
    }
  };

  const deleteProfile = (id: string) => {
    const remaining = store.profiles.filter((p) => p.id !== id);
    if (remaining.length === 0) {
      pushNotice("Keep at least one profile on this console.", "warning");
      setDeleteConfirmId(null);
      return;
    }
    const nextId = id === store.activeId ? remaining[0].id : store.activeId;
    setStore({ profiles: remaining, activeId: nextId });
    setDeleteConfirmId(null);
    if (id === store.activeId) setStage("profiles");
    pushNotice("Local profile deleted.", "success");
  };

  const selectNextHomeGame = (direction: number) => {
    playUiSound("move");
    const currentIndex = Math.max(0, games.findIndex((g) => g.id === selectedGameId));
    const nextIndex = (currentIndex + direction + games.length) % games.length;
    setSelectedGameId(games[nextIndex].id);
  };

  const selectCurrent = () => {
    playUiSound("select");
    if (quickMenu) {
      setQuickMenu(false);
      return;
    }
    if (detailGameId) {
      const game = games.find((g) => g.id === detailGameId);
      if (game) launchGame(game);
      return;
    }
    if (stage === "console" && view === "home") setDetailGameId(selectedGameId);
  };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.tagName === "SELECT" || target?.isContentEditable;
      if (event.key === "Escape") {
        playUiSound("back");
        if (dialogMode) {
          setDialogMode(null);
          setProfileError("");
        } else if (quickMenu) {
          setQuickMenu(false);
        } else if (launcherGameId) {
          setQuickMenu(true);
        } else if (launchCentreGameId) {
          setLaunchCentreGameId(null);
          setDetailGameId(launchCentreGameId);
        } else if (detailGameId) {
          setDetailGameId(null);
        } else if (profileMenu) {
          setProfileMenu(false);
        }
        return;
      }
      if (typing || dialogMode || quickMenu) return;
      if (stage === "profiles") {
        const choices = Array.from(document.querySelectorAll<HTMLButtonElement>(".profile-choice, .add-profile"));
        const currentIndex = choices.indexOf(document.activeElement as HTMLButtonElement);
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
          const nextIndex = currentIndex < 0
            ? (step > 0 ? 0 : choices.length - 1)
            : (currentIndex + step + choices.length) % choices.length;
          choices[nextIndex]?.focus();
          playUiSound("move");
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          const selected = currentIndex >= 0
            ? choices[currentIndex]
            : choices.find((choice) => choice.closest(".profile-card")?.classList.contains("selected")) ?? choices[0];
          selected?.click();
          return;
        }
        return;
      }
      if (stage !== "console" || launcherGameId || launchCentreGameId || detailGameId) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (view === "home") selectNextHomeGame(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (view === "home") selectNextHomeGame(1);
      } else if (event.key === "ArrowDown" && view === "home") {
        event.preventDefault();
        playUiSound("move");
        setView("library");
      } else if (event.key === "Enter" || event.key === " ") {
        if (view === "home") {
          event.preventDefault();
          selectCurrent();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [stage, view, launcherGameId, launchCentreGameId, detailGameId, quickMenu, dialogMode, profileMenu, selectedGameId, settings.interfaceSound]);

  useEffect(() => {
    if (!("getGamepads" in navigator)) return;
    const timer = window.setInterval(() => {
      const pads = navigator.getGamepads();
      const pad = Array.from(pads).find((item) => item !== null);
      setControllerConnected(Boolean(pad));
      if (!pad || stage !== "console" || launcherGameId || dialogMode) return;
      const axisX = pad.axes[0] ?? 0;
      const axisY = pad.axes[1] ?? 0;
      const pressed: Record<string, boolean> = {
        left: Boolean(pad.buttons[14]?.pressed) || axisX < -0.62,
        right: Boolean(pad.buttons[15]?.pressed) || axisX > 0.62,
        up: Boolean(pad.buttons[12]?.pressed) || axisY < -0.62,
        down: Boolean(pad.buttons[13]?.pressed) || axisY > 0.62,
        confirm: Boolean(pad.buttons[0]?.pressed),
        back: Boolean(pad.buttons[1]?.pressed),
        menu: Boolean(pad.buttons[9]?.pressed)
      };
      const previous = previousPad.current;
      if (launchCentreGameId) {
        if (pressed.back && !previous.back) {
          playUiSound("back");
          setLaunchCentreGameId(null);
          setDetailGameId(launchCentreGameId);
        } else if (pressed.confirm && !previous.confirm) {
          document.querySelector<HTMLButtonElement>(".launch-now-button")?.click();
        } else if (pressed.menu && !previous.menu) {
          playUiSound("select");
          setQuickMenu(true);
        }
        previousPad.current = pressed;
        return;
      }
      if (pressed.menu && !previous.menu) {
        playUiSound("select");
        setQuickMenu((open) => !open);
      }
      else if (quickMenu) {
        if ((pressed.back && !previous.back) || (pressed.menu && !previous.menu)) {
          playUiSound("back");
          setQuickMenu(false);
        }
      } else if (pressed.back && !previous.back) {
        playUiSound("back");
        if (launchCentreGameId) { setLaunchCentreGameId(null); setDetailGameId(launchCentreGameId); }
        else if (detailGameId) setDetailGameId(null);
        else if (view !== "home") setView("home");
      } else if (pressed.left && !previous.left && view === "home") selectNextHomeGame(-1);
      else if (pressed.right && !previous.right && view === "home") selectNextHomeGame(1);
      else if (pressed.down && !previous.down && view === "home") { playUiSound("move"); setView("library"); }
      else if (pressed.up && !previous.up && view === "library") { playUiSound("move"); setView("home"); }
      else if (pressed.confirm && !previous.confirm) selectCurrent();
      previousPad.current = pressed;
    }, 150);
    return () => window.clearInterval(timer);
  }, [stage, launcherGameId, launchCentreGameId, dialogMode, quickMenu, detailGameId, view, selectedGameId, settings.interfaceSound]);

  const filteredGames = useMemo(() => {
    let result = games.filter((game) => {
      const matchesSearch = (game.title + " " + game.description + " " + game.category).toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (category === "Recently Played") return activeProfile.recent.some((r) => r.gameId === game.id);
      if (category === "Favourites") return activeProfile.favorites.includes(game.id);
      if (category === "New Games") return ["sidecut", "ironclod", "firnline", "five-flags", "midnight-grid", "elderglen", "strada-passo-sera"].includes(game.id);
      if (category === "All Games") return true;
      return game.category === category;
    });
    if (category === "Recently Played") {
      result = result.sort((a, b) => activeProfile.recent.findIndex((r) => r.gameId === a.id) - activeProfile.recent.findIndex((r) => r.gameId === b.id));
    } else if (sortMode === "A–Z") {
      result = result.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === "Last opened") {
      result = result.sort((a, b) => (activeProfile.recent.find((r) => r.gameId === b.id)?.at ?? 0) - (activeProfile.recent.find((r) => r.gameId === a.id)?.at ?? 0));
    }
    return result;
  }, [search, category, sortMode, activeProfile.favorites, activeProfile.recent]);

  const requestFullscreen = async () => {
    try {
      const el = launcherRef.current ?? document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
    } catch {
      pushNotice("Fullscreen was blocked by the browser. Use the browser's fullscreen control instead.", "warning");
    }
  };

  const clearProfileData = () => {
    updateActive((p) => ({ ...p, favorites: [], recent: [], launches: {} }));
    setStorageConfirm(false);
    pushNotice("This profile's favourites and recent activity were cleared.", "success");
  };

  const resetProfileSettings = () => {
    updateActive((p) => ({ ...p, settings: { ...DEFAULT_SETTINGS } }));
    setThemeDraft({});
    pushNotice("Settings reset for this profile.", "success");
  };

  if (stage === "gate") {
    const submitGate = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (gateValue === "712") {
        try {
          sessionStorage.setItem("aigw-play-page-gate", "passed");
        } catch {
          // The gate remains available for this page session without storage.
        }
        setGateError("");
        setGateEditing(false);
        setStage("boot");
        playConsoleSound("select", true);
      } else {
        setGateError("That page code was not recognised. Try again.");
        setGateValue("");
        gateInputRef.current?.focus();
      }
    };
    const pressGateKey = (key: string) => {
      setGateError("");
      setGateValue((current) => {
        if (key === "clear") return "";
        if (key === "delete") return current.slice(0, -1);
        return current.length >= 3 ? key : current + key;
      });
      gateInputRef.current?.focus();
    };

    return (
      <div className="notfound-screen" onClickCapture={captureUiClick}>
        <main className="notfound-main">
          <button
            type="button"
            className="notfound-code"
            aria-label="Edit the 404 page code"
            onClick={() => {
              setGateEditing(true);
              setGateValue("404");
              setGateError("");
              window.setTimeout(() => gateInputRef.current?.select(), 0);
            }}
          >404</button>
          <section className="notfound-copy">
            <h1>There isn't a GitHub Pages site here.</h1>
            <p>
              If you're trying to publish one, <a href="https://docs.github.com/pages" target="_blank" rel="noreferrer">read the full documentation</a> to learn how to set up <strong>GitHub Pages</strong> for your repository, organization, or user account.
            </p>
          </section>
          <footer className="notfound-footer">
            <a href="https://www.githubstatus.com/" target="_blank" rel="noreferrer">GitHub Status</a>
            <span>—</span>
            <a href="https://twitter.com/githubstatus" target="_blank" rel="noreferrer">@githubstatus</a>
          </footer>
          <div className="notfound-octocat" aria-hidden="true"><Github size={31} strokeWidth={1.8} /></div>
        </main>
        {gateEditing && (
          <div className="gate-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setGateEditing(false); }}>
            <form className="gate-keypad-panel" onSubmit={submitGate}>
              <div className="gate-panel-heading">
                <div><span>PAGE RECOVERY</span><strong>Enter page code</strong></div>
                <button type="button" aria-label="Close keypad" onClick={() => setGateEditing(false)}>×</button>
              </div>
              <label className="gate-code-label">
                <span>404</span>
                <input
                  ref={gateInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={3}
                  value={gateValue}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => {
                    setGateValue(event.target.value.replace(/\D/g, "").slice(0, 3));
                    setGateError("");
                  }}
                  aria-label="Three digit page code"
                />
              </label>
              <div className="gate-keypad-grid">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "delete"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={key === "clear" || key === "delete" ? "gate-key gate-key-utility" : "gate-key"}
                    onClick={() => pressGateKey(key)}
                    aria-label={key === "clear" ? "Clear code" : key === "delete" ? "Delete last digit" : "Enter " + key}
                  >{key === "clear" ? "CLR" : key === "delete" ? "⌫" : key}</button>
                ))}
              </div>
              <p className={"gate-error " + (gateError ? "visible" : "")} role="status">{gateError || "Enter the three-digit page code."}</p>
              <button className="gate-submit" type="submit" disabled={gateValue.length !== 3}>Continue <span>→</span></button>
              <p className="gate-disclaimer">This is a decorative page gate, not account or site security.</p>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (stage === "boot") {
    return (
      <div className="boot-screen" onClickCapture={captureUiClick}>
        <div className="boot-glow boot-glow-one" />
        <div className="boot-glow boot-glow-two" />
        <div className="boot-brand-mark"><span className="brand-symbol">A</span><span>AIGW<span className="brand-light">PLAY</span></span></div>
        <div className="boot-caption">YOUR GAMES. ONE PLACE.</div>
        <div className="boot-loader"><span /></div>
        <button className="skip-boot" onClick={() => setStage("profiles")}>Skip intro <ArrowRight size={14} /></button>
      </div>
    );
  }

  if (stage === "profiles") {
    return (
      <div className="profile-screen" onClickCapture={captureUiClick}>
        <div className="ambient ambient-a" /><div className="ambient ambient-b" />
        <div className="profile-top"><div className="brand-lockup"><span className="brand-symbol">A</span><span>AIGW<span className="brand-light">PLAY</span></span></div><span className="local-tag"><ShieldCheck size={13} /> LOCAL PROFILES</span></div>
        <div className="profile-content">
          <p className="eyebrow">PLAYER SELECT</p>
          <h1>Who’s playing?</h1>
          <p className="muted">Choose a local profile. No PlayStation account or online sign-in is needed.</p>
          <div className="profile-grid">
            {store.profiles.map((profile) => (
              <div className={"profile-card " + (profile.id === store.activeId ? "selected" : "")} key={profile.id}>
                <button className="profile-choice" onClick={() => chooseProfile(profile)}>
                  <span className="avatar-large" style={{ background: profile.color }}>{profile.avatar}</span>
                  <strong>{profile.name}</strong>
                  <span className="profile-card-sub">{profile.passcode ? "Passcode protected" : "Local profile"}</span>
                </button>
                <div className="profile-card-actions">
                  <button className="icon-button" aria-label={"Edit " + profile.name} onClick={() => startEditProfile(profile)}><SlidersHorizontal size={15} /></button>
                  <button className="icon-button danger-icon" aria-label={"Delete " + profile.name} onClick={() => setDeleteConfirmId(profile.id)}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
            <button className="profile-card add-profile" onClick={startCreateProfile}><span className="add-profile-icon"><Plus size={25} /></span><strong>Create profile</strong><span className="profile-card-sub">A new local player</span></button>
          </div>
          <div className="profile-bottom"><span><Keyboard size={15} /> Arrow keys to browse · Enter to choose</span><span>Profiles stay on this browser</span></div>
        </div>
        {dialogMode && <ProfileDialog mode={dialogMode} form={profileForm} setForm={setProfileForm} error={profileError} onClose={() => setDialogMode(null)} onSubmit={submitProfileDialog} clearPasscode={clearPasscode} setClearPasscode={setClearPasscode} />}
        {deleteConfirmId && <ConfirmDialog title="Delete this profile?" text="This removes its local favourites, history and preferences from this browser." confirmLabel="Delete profile" onCancel={() => setDeleteConfirmId(null)} onConfirm={() => deleteProfile(deleteConfirmId)} />}
        {toast && <Toast notice={toast} />}
      </div>
    );
  }

  return (
    <div
      className={"app-shell " + (consoleSettings.theme === "light" ? "theme-light" : "theme-dark") + " console-theme-" + consoleSettings.consoleTheme + " console-transition-" + consoleSettings.transitionStyle + (view === "home" ? " home-shell" : "") + (!consoleSettings.hoverEffects ? " no-hover-effects" : "") + (!consoleSettings.backgroundEffects ? " no-background-effects" : "") + (consoleSettings.reducedMotion ? " console-reduced-motion" : "")}
      style={{
        "--accent": consoleSettings.accent,
        "--ui-scale": String(consoleSettings.uiScale),
        "--console-bg": consoleSettings.backgroundColor,
        "--console-secondary": consoleSettings.secondaryColor,
        "--console-brightness": String(consoleSettings.brightness),
        "--console-animation": String(consoleSettings.reducedMotion || consoleSettings.transitionStyle === "instant" ? 0 : consoleSettings.animationIntensity),
        "--console-card-radius": consoleSettings.cardStyle === "flat" ? "2px" : consoleSettings.cardStyle === "poster" ? "5px" : "12px"
      } as CSSProperties}
      onClickCapture={captureUiClick}
    >
      {consoleSettings.ambientEffects && <div className={"ambient ambient-a " + (consoleSettings.animatedBackground && !consoleSettings.reducedMotion ? "ambient-moving" : "")} />}
      {consoleSettings.ambientEffects && <div className={"ambient ambient-b " + (consoleSettings.animatedBackground && !consoleSettings.reducedMotion ? "ambient-moving-slow" : "")} />}
      {!launcherGame && (
        <>
          <header className="topbar ps5-topbar">
            <div className="ps5-system-left">
              <button className="ps5-wordmark" onClick={() => { setView("home"); setDetailGameId(null); }} aria-label="AIGW PLAY home">
                <span>AIGW</span><i>PLAY</i>
              </button>
              <nav className="ps5-tabs" aria-label="Home screens">
                <button className={view === "home" || view === "library" ? "active" : ""} onClick={() => setView("home")}>Games</button>
                <button className={view === "media" ? "active" : ""} onClick={() => setView("media")}>Media</button>
              </nav>
            </div>
            <div className="top-actions ps5-system-actions">
              <button className="icon-button top-action" title="Search games" aria-label="Search games" onClick={() => { setView("library"); window.setTimeout(() => searchRef.current?.focus(), 80); }}><Search size={18} /></button>
              <button className="icon-button top-action" title="Settings" aria-label="Settings" onClick={() => { setView("settings"); setSettingsSection("Appearance"); }}><SettingsIcon size={18} /></button>
              <div className="menu-anchor">
                <button className={"icon-button top-action " + (noticePanel ? "is-open" : "")} title="Notifications" aria-label="Notifications" onClick={() => { setNoticePanel((v) => !v); setProfileMenu(false); }}><Bell size={18} />{notices.length > 0 && <i className="notification-dot" />}</button>
                {noticePanel && <div className="dropdown-panel notification-dropdown"><div className="dropdown-title">Notifications <span>{notices.length}</span></div>{notices.length === 0 ? <p className="dropdown-empty">You're all caught up.</p> : notices.map((n) => <div className="notice-row" key={n.id}><span className={"notice-dot " + n.kind} /><span>{n.message}</span><button className="mini-x" aria-label="Dismiss notification" onClick={() => setNotices((old) => old.filter((x) => x.id !== n.id))}><X size={13} /></button></div>)}{notices.length > 0 && <button className="dropdown-link" onClick={() => setNotices([])}>Clear notifications</button>}</div>}
              </div>
              <div className="menu-anchor">
                <button className="profile-trigger ps5-profile-trigger" onClick={() => { setProfileMenu((v) => !v); setNoticePanel(false); }} aria-label="Profile menu"><span className="avatar-small" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><span className="profile-trigger-name">{activeProfile.name}</span><ChevronDown size={13} /></button>
                {profileMenu && <div className="dropdown-panel profile-dropdown"><div className="dropdown-title">Local profiles</div>{store.profiles.map((p) => <button className="profile-switch-row" key={p.id} onClick={() => p.id === activeProfile.id ? setProfileMenu(false) : chooseProfile(p)}><span className="avatar-tiny" style={{ background: p.color }}>{p.avatar}</span><span>{p.name}</span>{p.id === activeProfile.id && <Check size={14} />}</button>)}<button className="dropdown-link" onClick={() => { setProfileMenu(false); setStage("profiles"); }}>Manage profiles <ArrowRight size={13} /></button></div>}
              </div>
              <span className="ps5-clock" aria-label="Current time">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </header>
          <main className={"main-content " + (view === "home" ? "main-content-home" : "")}>
            {view === "home" && (
              <HomeView
                game={selectedGame}
                games={games}
                activeProfile={activeProfile}
                reducedMotion={consoleSettings.reducedMotion}
                hoverEffects={consoleSettings.hoverEffects}
                onSelect={setSelectedGameId}
                onDetails={(id) => setDetailGameId(id)}
                onLaunch={launchGame}
                onFavorite={toggleFavorite}
                isFavorite={isFavorite}
                onLibrary={() => setView("library")}
              />
            )}
            {view === "library" && (
              <section className="page-section library-page">
                <div className="page-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h1>Game library</h1><p className="muted">Every game in one place. Pick up where you left off.</p></div><div className="library-count"><strong>{games.length.toString().padStart(2, "0")}</strong><span>GAMES CATALOGUED</span></div></div>
                <div className="library-toolbar">
                  <div className="search-field"><Search size={17} /><input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your games..." aria-label="Search games" /><kbd>/</kbd></div>
                  <label className="sort-select"><SlidersHorizontal size={15} /><select value={sortMode} onChange={(e) => setSortMode(e.target.value)} aria-label="Sort games"><option>Recommended</option><option>A–Z</option><option>Last opened</option></select></label>
                  <div className="view-toggle"><button className={libraryLayout === "grid" ? "active" : ""} onClick={() => setLibraryLayout("grid")} aria-label="Grid view"><Grid2X2 size={16} /></button><button className={libraryLayout === "list" ? "active" : ""} onClick={() => setLibraryLayout("list")} aria-label="List view"><Menu size={16} /></button></div>
                </div>
                <div className="category-row">{CATEGORIES.map((c) => <button key={c} className={"category-chip " + (category === c ? "active" : "")} onClick={() => setCategory(c)}>{c}</button>)}</div>
                {filteredGames.length === 0 ? <div className="empty-state"><Search size={28} /><h3>No games found</h3><p>Try a different search or category.</p><button className="text-button" onClick={() => { setSearch(""); setCategory("All Games"); }}>Clear filters</button></div> : <div className={libraryLayout === "grid" ? "library-grid" : "library-list"}>{filteredGames.map((game) => <GameCard key={game.id} game={game} favorite={isFavorite(game.id)} recent={activeProfile.recent.some((r) => r.gameId === game.id)} onFavorite={() => toggleFavorite(game.id)} onDetails={() => { setSelectedGameId(game.id); setDetailGameId(game.id); }} onLaunch={() => launchGame(game)} compact={libraryLayout === "list"} />)}</div>}
              </section>
            )}
            {view === "media" && (
              <section className="page-section media-page"><div className="media-orbit"><Waves size={42} /></div><p className="eyebrow">MEDIA SPACE</p><h1>A pause between plays.</h1><p className="muted media-copy">AIGW PLAY is focused on browser games. This space is ready for media shortcuts later, without pretending any streaming services are connected.</p><button className="primary-button" onClick={() => setView("home")}><Home size={16} /> Back to home</button></section>
            )}
            {view === "settings" && (
              <section className="page-section settings-page">
                <div className="page-heading"><div><p className="eyebrow">SYSTEM</p><h1>Settings</h1><p className="muted">Tune the console for this local profile.</p></div></div>
                <div className="settings-layout">
                  <aside className="settings-sidebar">{["Appearance", "Console Themes", "Display", "Audio", "Controller", "User", "Storage", "System"].map((item) => <button className={settingsSection === item ? "active" : ""} key={item} onClick={() => setSettingsSection(item)}>{item === "Appearance" || item === "Console Themes" ? <Sparkles size={16} /> : item === "Display" ? <Monitor size={16} /> : item === "Audio" ? <Volume2 size={16} /> : item === "Controller" ? <Gamepad2 size={16} /> : item === "User" ? <UserRound size={16} /> : item === "Storage" ? <Library size={16} /> : <Info size={16} />}{item}<ChevronRight size={14} /></button>)}</aside>
                  <div className="settings-panel">
                    {settingsSection === "Appearance" && <><h2>Appearance</h2><p className="muted">Make the console feel like yours.</p><div className="setting-row"><div><strong>Colour theme</strong><small>Choose a low-glare dark surface or a brighter light look.</small></div><div className="segmented"><button className={settings.theme === "dark" ? "active" : ""} onClick={() => saveSettings({ theme: "dark" })}><Moon size={15} /> Dark</button><button className={settings.theme === "light" ? "active" : ""} onClick={() => saveSettings({ theme: "light" })}><Sun size={15} /> Light</button></div></div><div className="setting-row"><div><strong>Accent colour</strong><small>Used for selection, focus and highlights.</small></div><div className="accent-palette">{ACCENTS.map((color) => <button key={color} className={settings.accent === color ? "selected" : ""} style={{ background: color }} onClick={() => saveSettings({ accent: color })} aria-label={"Set accent " + color}><Check size={13} /></button>)}</div></div><SettingToggle title="Animated background" description="Subtle ambient light movement behind the interface." checked={settings.animatedBackground} onChange={(v) => saveSettings({ animatedBackground: v })} /><SettingToggle title="Reduced motion" description="Reduce transitions and ambient movement." checked={settings.reducedMotion} onChange={(v) => saveSettings({ reducedMotion: v })} /></>}
                    {settingsSection === "Console Themes" && <>
                      <h2>Console Themes</h2>
                      <p className="muted">Choose a complete console look, then fine-tune the colours, motion and card treatment. Changes preview immediately and are saved to this player profile when you save.</p>
                      <div className="console-theme-grid">
                        {CONSOLE_THEMES.map((theme) => (
                          <button type="button" key={theme.id} className={"console-theme-choice " + (consoleSettings.consoleTheme === theme.id ? "active" : "")} onClick={() => setThemeDraft((draft) => ({ ...draft, consoleTheme: theme.id, backgroundColor: theme.backgroundColor, secondaryColor: theme.secondaryColor, accent: theme.accent }))}>
                            <span className="theme-swatch-preview" style={{ background: "linear-gradient(135deg," + theme.backgroundColor + "," + theme.secondaryColor + ")" }}><i style={{ background: theme.accent }} /></span>
                            <strong>{theme.name}</strong><small>{theme.description}</small>
                          </button>
                        ))}
                      </div>
                      <div className="theme-editor-heading"><div><p className="eyebrow">LIVE THEME EDITOR</p><h3>{consoleSettings.consoleTheme === "custom" ? consoleSettings.customThemeName : (CONSOLE_THEMES.find((theme) => theme.id === consoleSettings.consoleTheme)?.name ?? "Custom")} settings</h3></div><span className="theme-live-mark"><i /> LIVE PREVIEW</span></div>
                      <div className="theme-colour-grid">
                        <label className="theme-colour-control"><span>Main background</span><input type="color" value={consoleSettings.backgroundColor} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", backgroundColor: event.target.value }))} /></label>
                        <label className="theme-colour-control"><span>Secondary colour</span><input type="color" value={consoleSettings.secondaryColor} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", secondaryColor: event.target.value }))} /></label>
                        <label className="theme-colour-control"><span>Accent colour</span><input type="color" value={consoleSettings.accent} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", accent: event.target.value }))} /></label>
                      </div>
                      <label className="theme-name-control">Custom theme name<input value={consoleSettings.customThemeName} maxLength={28} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", customThemeName: event.target.value }))} placeholder="My Console" /></label>
                      <div className="theme-range-grid">
                        <label><span>Interface brightness <strong>{Math.round(consoleSettings.brightness * 100)}%</strong></span><input type="range" min="0.65" max="1.2" step="0.05" value={consoleSettings.brightness} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", brightness: Number(event.target.value) }))} /></label>
                        <label><span>Animation intensity <strong>{Math.round(consoleSettings.animationIntensity * 100)}%</strong></span><input type="range" min="0" max="1" step="0.1" value={consoleSettings.animationIntensity} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", animationIntensity: Number(event.target.value) }))} /></label>
                      </div>
                      <label className="theme-select-control">Card appearance<select value={consoleSettings.cardStyle} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", cardStyle: event.target.value as Settings["cardStyle"] }))}><option value="glass">Glass surfaces</option><option value="flat">Minimal flat</option><option value="poster">Poster edge</option></select></label>
                      <label className="theme-select-control">Transition style<select value={consoleSettings.transitionStyle} onChange={(event) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", transitionStyle: event.target.value as Settings["transitionStyle"] }))}><option value="cinematic">Cinematic</option><option value="smooth">Smooth</option><option value="instant">Instant</option></select></label>
                      <SettingToggle title="Background effects" description="Use the selected game's colour atmosphere and layered lighting." checked={consoleSettings.backgroundEffects} onChange={(value) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", backgroundEffects: value }))} />
                      <SettingToggle title="Ambient background movement" description="Show slow ambient light behind the console chrome." checked={consoleSettings.ambientEffects} onChange={(value) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", ambientEffects: value }))} />
                      <SettingToggle title="3D hover effects" description="Enable pointer tilt and lift on game cards." checked={consoleSettings.hoverEffects} onChange={(value) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", hoverEffects: value }))} />
                      <SettingToggle title="Launch animations" description="Show the cinematic transition when starting an embedded game." checked={consoleSettings.launchAnimations} onChange={(value) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", launchAnimations: value }))} />
                      <SettingToggle title="Interface sounds" description="Use the original AIGW console tones for menu and selection actions." checked={settings.interfaceSound} onChange={(value) => saveSettings({ interfaceSound: value })} />
                      <SettingToggle title="Reduced motion" description="Respect a calmer interface with shortened transitions." checked={consoleSettings.reducedMotion} onChange={(value) => setThemeDraft((draft) => ({ ...draft, consoleTheme: "custom", reducedMotion: value }))} />
                      <div className="theme-save-actions"><button className="secondary-button" onClick={() => { setThemeDraft({}); pushNotice("Unsaved theme preview discarded.", "info"); }}>Discard preview</button><button className="secondary-button" onClick={() => { saveSettings({ consoleTheme: "midnight", backgroundColor: DEFAULT_SETTINGS.backgroundColor, secondaryColor: DEFAULT_SETTINGS.secondaryColor, accent: DEFAULT_SETTINGS.accent, brightness: DEFAULT_SETTINGS.brightness, cardStyle: DEFAULT_SETTINGS.cardStyle, backgroundEffects: DEFAULT_SETTINGS.backgroundEffects, animationIntensity: DEFAULT_SETTINGS.animationIntensity, transitionStyle: DEFAULT_SETTINGS.transitionStyle, hoverEffects: DEFAULT_SETTINGS.hoverEffects, launchAnimations: DEFAULT_SETTINGS.launchAnimations, ambientEffects: DEFAULT_SETTINGS.ambientEffects, customThemeName: DEFAULT_SETTINGS.customThemeName, reducedMotion: DEFAULT_SETTINGS.reducedMotion }); setThemeDraft({}); }}>Reset to default</button><button className="primary-button" onClick={() => { saveSettings(themeDraft); setThemeDraft({}); }}><Check size={15} /> Save theme</button></div>
                    </>}
                    {settingsSection === "Display" && <><h2>Display</h2><p className="muted">Screen and interface options.</p><div className="info-row"><span>Current display</span><strong>{window.screen.width} × {window.screen.height}</strong></div><div className="setting-row"><div><strong>Interface scale</strong><small>Adjust the size of console text and controls.</small></div><div className="scale-control"><input type="range" min="0.9" max="1.15" step="0.05" value={settings.uiScale} onChange={(e) => saveSettings({ uiScale: Number(e.target.value) })} /><span>{Math.round(settings.uiScale * 100)}%</span></div></div><div className="setting-row"><div><strong>Fullscreen</strong><small>Expand the console to fill your screen.</small></div><button className="secondary-button" onClick={() => { document.documentElement.requestFullscreen?.().catch(() => pushNotice("Fullscreen is not available.", "warning")); }}><Maximize2 size={15} /> Enter fullscreen</button></div><div className="info-row"><span>Rendering preference</span><strong>Browser managed</strong></div></>}
                    {settingsSection === "Audio" && <><h2>Audio</h2><p className="muted">Console interface sound is generated locally. Game audio remains controlled by each game.</p><SettingToggle title="Interface sounds" description="Original AIGW console tones for menu and selection actions." checked={settings.interfaceSound} onChange={(v) => saveSettings({ interfaceSound: v })} /><div className="info-row"><span>Game audio</span><strong>Controlled by the game</strong></div><div className="info-row"><span>Sound set</span><strong>Original AIGW tones · not copied from PlayStation</strong></div></>}
                    {settingsSection === "Controller" && <><h2>Controller</h2><p className="muted">Compatible gamepads are detected through the browser Gamepad API.</p><div className="controller-status"><span className={"controller-pulse " + (controllerConnected ? "connected" : "")} /><div><strong>{controllerConnected ? "Controller detected" : "No controller detected"}</strong><small>{controllerConnected ? "Input is available to the console. Game controls depend on the game." : "Connect a controller, then press a button or move a stick."}</small></div></div><div className="control-guide"><div><kbd>← →</kbd><span>Move between games</span></div><div><kbd>Enter</kbd><span>Open selected game</span></div><div><kbd>Esc</kbd><span>Open quick menu / go back</span></div><div><kbd>Start</kbd><span>Gamepad quick menu</span></div><div><kbd>A / Cross</kbd><span>Confirm · typical mapping</span></div><div><kbd>B / Circle</kbd><span>Back · typical mapping</span></div></div><p className="tiny-note">Controller button layouts vary by device. Embedded games receive input only if their own site supports it.</p></>}
                    {settingsSection === "User" && <><h2>User</h2><p className="muted">Local demo profile — not linked to a PlayStation Network account.</p><div className="user-setting-card"><span className="avatar-large" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><div><strong>{activeProfile.name}</strong><small>{activeProfile.passcode ? "Local passcode enabled" : "No local passcode"}</small></div></div><div className="setting-actions"><button className="secondary-button" onClick={() => startEditProfile(activeProfile)}><SlidersHorizontal size={15} /> Edit profile</button><button className="secondary-button" onClick={() => setStage("profiles")}><UserRound size={15} /> Switch profile</button><button className="secondary-button" onClick={startCreateProfile}><Plus size={15} /> Add profile</button></div><p className="tiny-note">Optional passcodes are stored as PBKDF2 verifiers using Web Crypto. They are not sent to any server.</p></>}
                    {settingsSection === "Storage" && <><h2>Storage</h2><p className="muted">This profile's console data is stored in this browser only.</p><div className="storage-stats"><div><strong>{activeProfile.favorites.length}</strong><span>FAVOURITES</span></div><div><strong>{activeProfile.recent.length}</strong><span>RECENT GAMES</span></div><div><strong>{Object.values(activeProfile.launches).reduce((a, b) => a + b, 0)}</strong><span>OPEN ATTEMPTS</span></div></div><div className="setting-row"><div><strong>Clear profile activity</strong><small>Remove favourites, recent games and local open counts.</small></div><button className="danger-button" onClick={() => setStorageConfirm(true)}><Trash2 size={15} /> Clear activity</button></div></>}
                    {settingsSection === "System" && <><h2>System</h2><p className="muted">AIGW PLAY is an independent browser-game launcher.</p><div className="info-row"><span>Application</span><strong>AIGW PLAY</strong></div><div className="info-row"><span>Version</span><strong>1.0.0</strong></div><div className="info-row"><span>Platform</span><strong>Browser · local-first</strong></div><div className="setting-row"><div><strong>Reset profile settings</strong><small>Restore the default theme, accent and interface preferences.</small></div><button className="secondary-button" onClick={resetProfileSettings}><SlidersHorizontal size={15} /> Reset settings</button></div><div className="setting-row"><div><strong>Restart interface</strong><small>Return to the opening profile selector.</small></div><button className="secondary-button" onClick={() => { setView("home"); setStage("profiles"); }}><RotateCcwIcon /> Restart</button></div></>}
                  </div>
                </div>
              </section>
            )}
          </main>
          <footer className={"console-footer " + (view === "home" ? "console-footer-home" : "")}><span><span className="footer-key">←</span><span className="footer-key">→</span> Navigate</span><span><span className="footer-key">ENTER</span> Select</span><span><span className="footer-key">ESC</span> Quick menu</span><span className="footer-right">AIGW PLAY <i /> LOCAL CONSOLE</span></footer>
        </>
      )}
      {detailGame && !launcherGame && !launchCentreGame && <GameDetails game={detailGame} favorite={isFavorite(detailGame.id)} launches={activeProfile.launches[detailGame.id] ?? 0} onClose={() => setDetailGameId(null)} onLaunch={() => launchGame(detailGame)} onFavorite={() => toggleFavorite(detailGame.id)} onOpenOriginal={() => openOriginal(detailGame)} />}
      {launchCentreGame && !launcherGame && (
        <GameLaunchCentre
          game={launchCentreGame}
          favorite={isFavorite(launchCentreGame.id)}
          phase={launchCentrePhase}
          launchAnimations={consoleSettings.launchAnimations}
          onBack={() => { setLaunchCentreGameId(null); setLaunchCentrePhase("ready"); setDetailGameId(launchCentreGame.id); }}
          onLaunch={() => beginGameLaunch(launchCentreGame)}
          onFavorite={() => toggleFavorite(launchCentreGame.id)}
          onInformation={() => { setLaunchCentreGameId(null); setDetailGameId(launchCentreGame.id); }}
        />
      )}
      {launcherGame && (
        <div className="game-launcher" ref={launcherRef}>
          {launchPhase === "loading" ? <div className="launch-loading"><div className={"launch-art art-" + launcherGame.art}>{launcherGame.artwork && <img className="launch-art-image" src={launcherGame.artwork} alt="" />}<span>{launcherGame.title}</span></div><div className="launch-loading-copy"><p className="eyebrow">STARTING GAME</p><h2>{launcherGame.title}</h2><div className="loading-track"><span /></div><small>Preparing your play session</small></div></div> : (
            <div className="playing-screen">
              <header className="playing-topbar"><button className="playing-back" onClick={() => setQuickMenu(true)}><ArrowLeft size={16} /><span>Control Centre</span><kbd>ESC</kbd></button><div className="playing-title"><span className="playing-title-kicker">NOW PLAYING</span><strong>{launcherGame.title}</strong></div><div className="playing-actions"><button className="icon-button" onClick={requestFullscreen} title="Fullscreen"><Maximize2 size={17} /></button><button className="secondary-button compact-button" onClick={() => openOriginal(launcherGame)} disabled={launcherGame.urlNeedsCheck}><ExternalLink size={14} /> Open original</button></div></header>
              <div className="game-frame-wrap">
                <iframe key={frameKey} className="game-frame" src={launcherGame.url} title={launcherGame.title + " game"} allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setFrameLoaded(true)} />
                {frameTimedOut && !frameLoaded && <div className="frame-warning"><AlertIcon /><strong>The game page hasn't responded yet.</strong><span>The source may be offline or may block embedding. You can retry or open its original website.</span><div><button className="secondary-button" onClick={() => setFrameKey((v) => v + 1)}>Retry embed</button><button className="primary-button" onClick={() => openOriginal(launcherGame)} disabled={launcherGame.urlNeedsCheck}><ExternalLink size={14} /> Open original</button></div></div>}
              </div>
              <div className="playing-footnote"><Info size={12} /> Game streamed from its original website · Some sites may restrict embedded play.</div>
              <div className="playing-quick"><button onClick={() => setQuickMenu(true)}><Menu size={14} /> Quick menu <kbd>Esc</kbd></button><button onClick={exitGame}><LogOut size={14} /> Return to dashboard</button></div>
            </div>
          )}
        </div>
      )}
      {quickMenu && (
        <div className="quick-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setQuickMenu(false); }}>
          <div className="quick-panel"><div className="quick-header"><div><p className="eyebrow">AIGW PLAY</p><h2>Quick menu</h2></div><button className="icon-button" onClick={() => setQuickMenu(false)}><X size={18} /></button></div>
            <div className="quick-now"><span className="avatar-small" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><div><strong>{activeProfile.name}</strong><small>{launcherGame ? "Currently playing · " + launcherGame.title : "Console home"}</small></div></div>
            <button className="quick-action" onClick={() => { if (launcherGame) exitGame(); else setQuickMenu(false); }}><Home size={17} /><span>Return to dashboard</span><ChevronRight size={16} /></button>
            <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Audio"); }}><Volume2 size={17} /><span>Audio settings</span><ChevronRight size={16} /></button>
            <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Display"); }}><Monitor size={17} /><span>Display settings</span><ChevronRight size={16} /></button>
            <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setView("settings"); setSettingsSection("Controller"); }}><Gamepad2 size={17} /><span>Controller information</span><ChevronRight size={16} /></button>
            <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setView("library"); setCategory("Recently Played"); }}><Clock3 size={17} /><span>Recently played</span><ChevronRight size={16} /></button>
            <div className="quick-footer"><button onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setStage("profiles"); }}><UserRound size={14} /> Switch profile</button><span>Esc to close</span></div>
          </div>
        </div>
      )}
      {dialogMode && <ProfileDialog mode={dialogMode} form={profileForm} setForm={setProfileForm} error={profileError} onClose={() => setDialogMode(null)} onSubmit={submitProfileDialog} clearPasscode={clearPasscode} setClearPasscode={setClearPasscode} />}
      {storageConfirm && <ConfirmDialog title="Clear this profile's activity?" text="This removes its favourites, recent list and open counts. It does not remove the profile or other profiles." confirmLabel="Clear activity" onCancel={() => setStorageConfirm(false)} onConfirm={clearProfileData} />}
      {deleteConfirmId && <ConfirmDialog title="Delete this profile?" text="This removes its local favourites, history and preferences from this browser." confirmLabel="Delete profile" onCancel={() => setDeleteConfirmId(null)} onConfirm={() => deleteProfile(deleteConfirmId)} />}
      {toast && <Toast notice={toast} />}
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return <button className={"nav-button " + (active ? "active" : "")} onClick={onClick}>{icon}<span>{label}</span></button>;
}

function HomeView({
  game, games: allGames, activeProfile, reducedMotion, hoverEffects, onSelect, onDetails, onLaunch, onFavorite, isFavorite, onLibrary
}: {
  game: Game; games: Game[]; activeProfile: Profile; reducedMotion: boolean; hoverEffects: boolean; onSelect: (id: string) => void;
  onDetails: (id: string) => void; onLaunch: (game: Game) => void; onFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean; onLibrary: () => void;
}) {
  const recent = activeProfile.recent.slice(0, 3).map((r) => allGames.find((g) => g.id === r.gameId)).filter((g): g is Game => Boolean(g));
  const launchCount = activeProfile.launches[game.id] ?? 0;
  const [hoveredGameId, setHoveredGameId] = useState<string | null>(null);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [touchPreviewId, setTouchPreviewId] = useState<string | null>(null);
  const [touchDevice, setTouchDevice] = useState(false);

  useEffect(() => {
    setTouchDevice(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    if (!hoveredGameId) {
      setActivePreviewId(null);
      return;
    }
    const target = allGames.find((item) => item.id === hoveredGameId);
    if (!target?.previewVideo) {
      setActivePreviewId(null);
      return;
    }
    const timer = window.setTimeout(() => setActivePreviewId(hoveredGameId), 700);
    return () => window.clearTimeout(timer);
  }, [hoveredGameId, allGames]);

  const wallpaperImage = game.artwork ?? game.previewPoster ?? game.previewImage;

  useEffect(() => {
    if (hoveredGameId && hoveredGameId !== game.id) {
      setHoveredGameId(null);
      setActivePreviewId(null);
    }
  }, [game.id, hoveredGameId]);

  const selectTile = (item: Game) => {
    onSelect(item.id);
    if (touchDevice) {
      if (touchPreviewId === item.id) {
        setHoveredGameId(null);
        setActivePreviewId(null);
        setTouchPreviewId(null);
        onDetails(item.id);
      } else {
        setTouchPreviewId(item.id);
        setHoveredGameId(item.id);
      }
    } else {
      setTouchPreviewId(null);
      setHoveredGameId(null);
      setActivePreviewId(null);
    }
  };

  return (
    <section className={"ps5-home-screen art-" + game.art + (reducedMotion ? " ps5-reduced-motion" : "") + (!hoverEffects ? " ps5-no-hover" : "")}>
      <div className={"ps5-wallpaper art-" + game.art} aria-hidden="true">
        {wallpaperImage && <img key={game.id} className="ps5-wallpaper-image" src={wallpaperImage} alt="" />}
        <span className="ps5-wallpaper-colour" />
      </div>
      <div className="ps5-wallpaper-shade" aria-hidden="true" />
      <div className="ps5-app-strip" aria-label="Games">
        {allGames.map((item) => (
          <button
            key={item.id}
            className={"ps5-app-tile " + (item.id === game.id ? "selected" : "") + (activePreviewId === item.id ? " preview-active" : "")}
            onClick={() => selectTile(item)}
            onDoubleClick={() => onDetails(item.id)}
            onMouseEnter={() => { if (!touchDevice) setHoveredGameId(item.id); }}
            onMouseLeave={(event) => {
              if (!touchDevice) {
                setHoveredGameId(null);
                event.currentTarget.style.setProperty("--card-tilt-x", "0deg");
                event.currentTarget.style.setProperty("--card-tilt-y", "0deg");
              }
            }}
            onMouseMove={(event) => {
              if (!hoverEffects || touchDevice || reducedMotion) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const x = (event.clientX - rect.left) / rect.width - 0.5;
              const y = (event.clientY - rect.top) / rect.height - 0.5;
              event.currentTarget.style.setProperty("--card-tilt-y", (x * 10).toFixed(2) + "deg");
              event.currentTarget.style.setProperty("--card-tilt-x", (-y * 8).toFixed(2) + "deg");
            }}
            aria-label={item.title + (item.id === game.id ? ", selected" : "") + (item.previewVideo ? ", preview available" : "")}
            aria-pressed={item.id === game.id}
          >
            <span className={"ps5-app-art art-" + item.art}>
              {item.artwork ? <img className={"ps5-art-image" + (item.artworkFit === "contain" ? " art-contain" : "")} src={item.artwork} alt="" loading="lazy" /> : <span className={"ps5-logo-mark ps5-logo-mark-" + item.id}><span>{item.logo ?? item.title}</span>{item.logoSubtitle && <small>{item.logoSubtitle}</small>}</span>}
              {activePreviewId === item.id && item.previewVideo && <video key={item.id + item.previewVideo} className="ps5-card-preview-video" src={item.previewVideo} poster={item.previewPoster ?? item.artwork} muted autoPlay loop playsInline preload="none" aria-label={item.title + " muted gameplay preview"} />}
              {item.previewVideo && <span className="ps5-preview-indicator" aria-hidden="true">PREVIEW</span>}
            </span>
            <span className="ps5-app-label">{item.title}</span>
          </button>
        ))}
        <button className="ps5-app-tile ps5-library-tile" onClick={onLibrary} aria-label="Open game library">
          <span className="ps5-library-icon"><Grid2X2 size={27} strokeWidth={1.7} /></span>
          <span className="ps5-app-label">Game Library</span>
        </button>
      </div>

      <div className="ps5-game-hub">
        <div className="ps5-hub-copy">
          <div className="ps5-hub-meta">
            <span className="ps5-online-dot" />
            <span>{game.category}</span>
            <span className="ps5-meta-divider">|</span>
            <span>{game.verified ? "Ready to play" : game.urlNeedsCheck ? "Address needs checking" : "Source not verified"}</span>
          </div>
          <h1 className={"ps5-game-wordmark ps5-logo-" + game.id}>
            <span>{game.logo ?? game.title}</span>
            {game.logoSubtitle && <small>{game.logoSubtitle}</small>}
          </h1>
          <p className="ps5-game-tagline">{game.tagline}</p>
          <p className="ps5-game-description">{game.description}</p>
          <div className="ps5-game-actions">
            <button className="ps5-play-button" onClick={() => onLaunch(game)} disabled={game.urlNeedsCheck}>
              <Play size={16} fill="currentColor" /> Play Game
            </button>
            <button className="ps5-more-button" onClick={() => onDetails(game.id)} aria-label={"More information about " + game.title} title="Game World">
              <span>•••</span>
            </button>
            <button className={"ps5-favourite-button " + (isFavorite(game.id) ? "active" : "")} onClick={() => onFavorite(game.id)} aria-label={isFavorite(game.id) ? "Remove from favourites" : "Add to favourites"}>
              <Heart size={17} fill={isFavorite(game.id) ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <div className="ps5-activity-area">
          <div className="ps5-activity-heading">
            <span>Explore this game</span>
            <button onClick={() => onDetails(game.id)}>Game World <ChevronRight size={13} /></button>
          </div>
          <div className="ps5-activity-cards">
            <button className="ps5-activity-card ps5-activity-feature" onClick={() => onDetails(game.id)}>
              <span className="ps5-activity-kicker"><Info size={13} /> GAME INFORMATION</span>
              <strong>{game.title}</strong>
              <span className="ps5-activity-description">{game.controls}</span>
            </button>
            <button className="ps5-activity-card" onClick={() => recent[0] ? onDetails(recent[0].id) : onLibrary()}>
              <span className="ps5-activity-kicker"><Clock3 size={13} /> RECENTLY PLAYED</span>
              <strong>{recent[0]?.title ?? "Your next game"}</strong>
              <span className="ps5-activity-description">{recent[0] ? "Return to a game you opened recently." : "Your recent games will appear here."}</span>
            </button>
            <button className="ps5-activity-card ps5-activity-stats" onClick={() => onDetails(game.id)}>
              <span className="ps5-activity-kicker"><Gamepad2 size={13} /> YOUR ACTIVITY</span>
              <strong>{launchCount} <small>launches</small></strong>
              <span className="ps5-activity-description">{isFavorite(game.id) ? "In your favourites" : "Add this game to your favourites."}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="ps5-home-hint"><span>AIGW PLAY</span><span>← → Switch game <i /> Enter Select <i /> Esc Control Centre</span></div>
    </section>
  );
}

function GameCard({ game, favorite, recent, onFavorite, onDetails, onLaunch, compact }: {
  game: Game; favorite: boolean; recent: boolean; onFavorite: () => void; onDetails: () => void; onLaunch: () => void; compact: boolean;
}) {
  return (
    <article
      className={"library-card " + (compact ? "compact" : "")}
      onMouseMove={(event) => {
        if (window.matchMedia("(pointer: coarse)").matches) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        event.currentTarget.style.setProperty("--card-tilt-y", (x * 7).toFixed(2) + "deg");
        event.currentTarget.style.setProperty("--card-tilt-x", (-y * 6).toFixed(2) + "deg");
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.setProperty("--card-tilt-x", "0deg");
        event.currentTarget.style.setProperty("--card-tilt-y", "0deg");
      }}
    >
      <button className={"library-art art-" + game.art} onClick={onDetails} aria-label={"Details for " + game.title}><span className="art-card-index">{game.category}</span>
        {game.artwork && <img className={"library-cover-image" + (game.artworkFit === "contain" ? " art-contain" : "")} src={game.artwork} alt="" loading="lazy" />}
        <span className="art-card-title">{game.logo ?? game.title}</span>
        {game.logoSubtitle && <span className="art-card-subtitle">{game.logoSubtitle}</span>}</button>
      <div className="library-card-body"><div className="library-card-title"><div><strong>{game.title}</strong><span>{game.category} {recent && <i>· Recently opened</i>}</span></div><button className={"favorite-button " + (favorite ? "active" : "")} onClick={onFavorite} aria-label={favorite ? "Remove favourite" : "Add favourite"}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button></div><p>{game.description}</p><div className="library-card-actions"><button className="primary-button small-button" onClick={onLaunch} disabled={game.urlNeedsCheck}><Play size={13} fill="currentColor" /> {game.urlNeedsCheck ? "Check URL" : "Play"}</button><button className="card-details-button" onClick={onDetails}>Details <ChevronRight size={14} /></button></div>{!game.verified && <span className="unverified-note">{game.urlNeedsCheck ? "URL needs verification" : "Source details unverified"}</span>}</div>
    </article>
  );
}

function GameDetails({ game, favorite, launches, onClose, onLaunch, onFavorite, onOpenOriginal }: {
  game: Game; favorite: boolean; launches: number; onClose: () => void; onLaunch: () => void; onFavorite: () => void; onOpenOriginal: () => void;
}) {
  const [section, setSection] = useState<"overview" | "media" | "passport">("overview");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const screenshots = Array.from(new Set([...(game.previewGallery ?? []), ...(game.previewImage ? [game.previewImage] : [])]));
  const artworkItems = game.artwork ? [game.artwork] : [];
  const mediaItems = [...screenshots, ...artworkItems.filter((item) => !screenshots.includes(item))];
  const requirementText = (game.requirements ?? "") + " " + (game.controls ?? "");
  const statusFromRequirements = (pattern: RegExp) => pattern.test(requirementText) ? "Specified" : "Not specified";
  const passportRows: Array<[string, string]> = [
    ["Developer", game.developer ?? "Not specified"],
    ["Release date", game.releaseDate ?? "Not specified"],
    ["Genre", game.category || "Not specified"],
    ["Supported platforms", game.platforms?.length ? game.platforms.join(", ") : "Not specified"],
    ["Supported devices", game.devices?.length ? game.devices.join(", ") : "Not specified"],
    ["Browser compatibility", game.browserCompatibility ?? (/modern browser/i.test(requirementText) ? "Modern browser specified" : "Not specified")],
    ["Required technologies", game.technologies?.length ? game.technologies.join(", ") : "Not specified"],
    ["Controls", game.controls || "Not specified"],
    ["Browser requirements", game.requirements || "Not specified"],
    ["Launch method", game.launchMethod === "external" ? "External browser tab" : "Embedded AIGW PLAY player"],
    ["Configured source address", game.url || "Not specified"],
    ["Official website", game.officialWebsite ?? "Not specified"]
  ];

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") setLightboxIndex((index) => index === null ? null : (index + 1) % mediaItems.length);
      if (event.key === "ArrowLeft") setLightboxIndex((index) => index === null ? null : (index - 1 + mediaItems.length) % mediaItems.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, mediaItems.length]);

  return (
    <div className={"detail-screen game-world game-world-" + game.art}>
      <div className="detail-top"><button className="back-link" onClick={onClose}><ArrowLeft size={16} /> Back to game library</button><span>GAME WORLD <i /> AIGW PLAY</span></div>
      <div className={"detail-hero detail-" + game.art}>
        <div className={"detail-art art-" + game.art}>
          <span className="detail-art-letters">{game.category}</span>
          {game.artwork && <img className={"detail-cover-image" + (game.artworkFit === "contain" ? " art-contain" : "")} src={game.artwork} alt={game.title + " artwork"} />}
          <span className="detail-art-name">{game.logo ?? game.title}</span>
          {game.logoSubtitle && <span className="detail-art-subtitle">{game.logoSubtitle}</span>}
        </div>
        <div className="detail-copy">
          <p className="eyebrow">{game.category.toUpperCase()} <span className="detail-divider">/</span> {game.verified ? "SOURCE ADDRESS VERIFIED" : game.urlNeedsCheck ? "ADDRESS NEEDS CHECKING" : "SOURCE NOT VERIFIED"}</p>
          <h1>{game.title}</h1>
          <p className="detail-tagline">{game.tagline}</p>
          <p className="detail-description">{game.description}</p>
          <div className="detail-actions">
            <button className="primary-button" disabled={game.urlNeedsCheck} onClick={onLaunch}><Play size={16} fill="currentColor" /> Open Launch Centre</button>
            <button className="glass-button" disabled={game.urlNeedsCheck} onClick={onOpenOriginal}><ExternalLink size={15} /> Open source site</button>
            <button className={"hero-fav " + (favorite ? "favorited" : "")} onClick={onFavorite} aria-label={favorite ? "Remove favourite" : "Add favourite"}><Heart size={18} fill={favorite ? "currentColor" : "none"} /></button>
          </div>
          <div className="detail-metrics"><div><span>OPENED</span><strong>{launches}</strong></div><div><span>CATALOGUE</span><strong>#{String(games.findIndex((g) => g.id === game.id) + 1).padStart(2, "0")}</strong></div><div><span>ADDRESS</span><strong>{game.verified ? "Verified" : "Unverified"}</strong></div></div>
        </div>
      </div>
      <nav className="game-world-tabs" aria-label="Game World sections">
        <button className={section === "overview" ? "active" : ""} onClick={() => setSection("overview")}>Overview</button>
        <button className={section === "media" ? "active" : ""} onClick={() => setSection("media")}>Game Media <span>{mediaItems.length + (game.previewVideo ? 1 : 0)}</span></button>
        <button className={section === "passport" ? "active" : ""} onClick={() => setSection("passport")}>Game Passport</button>
      </nav>
      {section === "overview" && (
        <div className="game-world-overview">
          <div className="detail-information">
            <div><p className="eyebrow">HOW TO PLAY</p><h3>Controls</h3><p>{game.controls || "Not specified"}</p></div>
            <div><p className="eyebrow">COMPATIBILITY</p><h3>Browser requirements</h3><p>{game.requirements || "Not specified"}</p></div>
            <div><p className="eyebrow">SOURCE</p><h3>Configured game address</h3><p className="source-url">{game.url || "Not specified"}</p>{game.artworkCredit && <span className="artwork-credit">Artwork source: {game.artworkCredit}</span>}{!game.verified && <span className="unverified-note">This address is not marked as verified in the existing catalogue.</span>}</div>
          </div>
          <div className="world-overview-bottom">
            <div><p className="eyebrow">YOUR GAME ACTIVITY</p><strong>{launches} <small>launches on this profile</small></strong></div>
            <button className="secondary-button" onClick={() => setSection("passport")}><ShieldCheck size={15} /> View Game Passport <ChevronRight size={14} /></button>
          </div>
        </div>
      )}
      {section === "media" && (
        <div className="game-media-section">
          <div className="game-media-heading"><div><p className="eyebrow">AVAILABLE ASSETS</p><h2>Game media</h2></div><span>{mediaItems.length} image{mediaItems.length === 1 ? "" : "s"}{game.previewVideo ? " · 1 video" : ""}</span></div>
          {game.previewVideo && (
            <div className="game-trailer-card">
              <video src={game.previewVideo} poster={game.previewPoster ?? game.artwork} controls muted playsInline preload="metadata" aria-label={game.title + " gameplay preview"} />
              <div><strong>Gameplay preview</strong><small>Muted preview · sound is controlled by the player.</small></div>
            </div>
          )}
          {mediaItems.length > 0 ? <div className="game-media-grid">
            {mediaItems.map((src, index) => <button type="button" className="game-media-thumb" key={src} onClick={() => setLightboxIndex(index)} aria-label={"Enlarge " + game.title + " image " + (index + 1)}>
              <img src={src} alt={game.title + " media " + (index + 1)} loading="lazy" />
              <span>{screenshots.includes(src) ? "GAME IMAGE" : "COVER ART"} <Maximize2 size={13} /></span>
            </button>)}
          </div> : <div className="game-media-empty"><Info size={20} /><strong>No published screenshots are available.</strong><span>The catalogue does not contain any verified image assets for this game.</span></div>}
        </div>
      )}
      {section === "passport" && (
        <div className="game-passport">
          <div className="passport-heading"><div><p className="eyebrow">AIGW PLAY · GAME RECORD</p><h2>Game Passport</h2><p>Verified catalogue details and declared compatibility for this title.</p></div><div className="passport-id"><span>GAME ID</span><strong>{game.id.toUpperCase()}</strong></div></div>
          <div className="passport-cover-row">
            {game.artwork ? <img src={game.artwork} alt={game.title + " passport artwork"} /> : <div className={"passport-art-fallback art-" + game.art}>{game.logo ?? game.title}</div>}
            <div><p className="eyebrow">TITLE</p><h3>{game.title}</h3><span>{game.tagline}</span><div className="passport-status-chips"><span className={game.verified ? "verified" : "unknown"}><i /> {game.verified ? "Address verified" : "Address not verified"}</span><span><i /> {game.launchMethod === "external" ? "External-tab launch" : "Embedded launch configured"}</span></div></div>
          </div>
          <div className="passport-grid">
            {passportRows.map(([label, value]) => <div className="passport-field" key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </div>
          <div className="passport-compatibility">
            <p className="eyebrow">COMPATIBILITY INDICATORS</p>
            <div className="passport-status-grid">
              <div><span>Browser support</span><strong>{game.browserCompatibility ?? (/modern browser/i.test(requirementText) ? "Modern browser specified" : "Not specified")}</strong></div>
              <div><span>WebGL support</span><strong>{game.webglSupport ?? statusFromRequirements(/WebGL/i)}</strong></div>
              <div><span>Desktop support</span><strong>{game.desktopSupport ?? statusFromRequirements(/desktop/i)}</strong></div>
              <div><span>Mobile support</span><strong>{game.mobileSupport ?? statusFromRequirements(/mobile|phone|touch/i)}</strong></div>
              <div><span>Embedded launch</span><strong>{game.launchMethod === "external" ? "Not configured" : "Configured"}</strong></div>
              <div><span>External-tab launch</span><strong>{game.launchMethod === "external" ? "Configured" : "Source-site fallback available"}</strong></div>
            </div>
          </div>
          <div className="passport-media-summary"><span>Game image assets: <strong>{screenshots.length}</strong></span><span>Cover artwork: <strong>{artworkItems.length ? "Available" : "Not specified"}</strong></span><span>Available trailers: <strong>{game.previewVideo ? "1" : "0"}</strong></span><button className="text-button" onClick={() => setSection("media")}>Browse game media <ChevronRight size={14} /></button></div>
          <div className="passport-verified-note"><ShieldCheck size={17} /><span>Unknown developer, release date, platform or compatibility information is shown as “Not specified”; no missing details have been inferred.</span></div>
        </div>
      )}
      {lightboxIndex !== null && mediaItems[lightboxIndex] && (
        <div className="game-gallery-lightbox" role="dialog" aria-modal="true" aria-label="Expanded game image" onMouseDown={(event) => { if (event.target === event.currentTarget) setLightboxIndex(null); }}>
          <button className="lightbox-close" onClick={() => setLightboxIndex(null)} aria-label="Close image"><X size={21} /></button>
          <button className="lightbox-prev" onClick={() => setLightboxIndex((lightboxIndex - 1 + mediaItems.length) % mediaItems.length)} aria-label="Previous image"><ChevronLeft size={25} /></button>
          <img src={mediaItems[lightboxIndex]} alt={game.title + " expanded image"} />
          <button className="lightbox-next" onClick={() => setLightboxIndex((lightboxIndex + 1) % mediaItems.length)} aria-label="Next image"><ChevronRight size={25} /></button>
          <span>{lightboxIndex + 1} / {mediaItems.length}</span>
        </div>
      )}
    </div>
  );
}

function GameLaunchCentre({ game, favorite, phase, launchAnimations, onBack, onLaunch, onFavorite, onInformation }: {
  game: Game; favorite: boolean; phase: "ready" | "launching"; launchAnimations: boolean;
  onBack: () => void; onLaunch: () => void; onFavorite: () => void; onInformation: () => void;
}) {
  const browserCompatibility = game.browserCompatibility ?? (/modern browser/i.test(game.requirements ?? "") ? "Modern browser" : "Not specified");
  const supportedDevices = game.devices?.length ? game.devices.join(", ") : "Not specified";
  return (
    <div className={"launch-centre launch-centre-" + game.art + (phase === "launching" ? " is-launching" : "") + (!launchAnimations ? " no-launch-animation" : "")}>
      <div className="launch-centre-background">{game.artwork && <img src={game.artwork} alt="" />}</div>
      <div className="launch-centre-shade" />
      <header className="launch-centre-topbar"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to Game World</button><span>AIGW PLAY <i /> GAME LAUNCH CENTRE</span><button className={"hero-fav " + (favorite ? "favorited" : "")} onClick={onFavorite} aria-label={favorite ? "Remove favourite" : "Add favourite"}><Heart size={18} fill={favorite ? "currentColor" : "none"} /></button></header>
      <div className="launch-centre-content">
        <div className="launch-centre-art">{game.artwork && <img src={game.artwork} alt={game.title + " artwork"} />}{!game.artwork && <span>{game.logo ?? game.title}</span>}</div>
        <div className="launch-centre-copy">
          <p className="eyebrow">{phase === "launching" ? "OPENING EXTERNAL GAME" : "READY WHEN YOU ARE"}</p>
          <h1>{game.title}</h1><p className="launch-centre-tagline">{game.tagline}</p><p className="launch-centre-description">{game.description}</p>
          <div className="launch-centre-facts"><div><span>GENRE</span><strong>{game.category || "Not specified"}</strong></div><div><span>LAUNCH METHOD</span><strong>{game.launchMethod === "external" ? "New browser tab" : "Embedded player"}</strong></div><div><span>SUPPORTED DEVICES</span><strong>{supportedDevices}</strong></div><div><span>BROWSER</span><strong>{browserCompatibility}</strong></div><div><span>ADDRESS</span><strong>{game.verified ? "Verified" : "Not verified"}</strong></div></div>
          <div className="launch-centre-requirements"><strong>Controls</strong><p>{game.controls || "Not specified"}</p><strong>Browser requirements</strong><p>{game.requirements || "Not specified"}</p></div>
          {phase === "launching" ? <div className="external-launch-status"><span className="launch-pulse" /><div><strong>Opening in a new tab</strong><small>The external site's loading state is not available inside AIGW PLAY.</small></div></div> : <div className="launch-centre-actions">
            <button className="launch-now-button" onClick={onLaunch} disabled={game.urlNeedsCheck}><Play size={19} fill="currentColor" /> PLAY NOW</button>
            <button className="launch-info-button" onClick={onInformation}><Info size={16} /> Game information</button>
          </div>}
          <p className="launch-centre-note">{game.launchMethod === "external" ? "This title opens its configured website in a separate browser tab." : "This title opens in the AIGW PLAY embedded player. Some game websites may restrict iframe playback."}</p>
        </div>
      </div>
      <div className="launch-centre-bottom"><span>GAME PASSPORT DATA · SOURCE-LED DETAILS</span><span>{launchAnimations ? "CINEMATIC TRANSITION ENABLED" : "LAUNCH ANIMATIONS DISABLED"}</span></div>
    </div>
  );
}

function ProfileDialog({ mode, form, setForm, error, onClose, onSubmit, clearPasscode, setClearPasscode }: {
  mode: Exclude<DialogMode, null>; form: { name: string; avatar: string; color: string; passcode: string };
  setForm: Dispatch<SetStateAction<{ name: string; avatar: string; color: string; passcode: string }>>;
  error: string; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  clearPasscode: boolean; setClearPasscode: (value: boolean) => void;
}) {
  const unlock = mode === "unlock";
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="profile-modal" onSubmit={onSubmit}>
        <div className="modal-head"><div><p className="eyebrow">{unlock ? "PROFILE SECURITY" : "LOCAL PLAYER"}</p><h2>{unlock ? "Enter passcode" : mode === "create" ? "Create profile" : "Edit profile"}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
        {unlock ? <><p className="muted">This local profile has an optional demo passcode.</p><label className="form-label">Passcode<input autoFocus type="password" inputMode="numeric" maxLength={8} value={form.passcode} onChange={(e) => setForm((p) => ({ ...p, passcode: e.target.value }))} placeholder="4–8 digits" /></label></> : <>
          <label className="form-label">Display name<input autoFocus maxLength={24} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Your player name" /></label>
          <div className="form-label">Choose an avatar<div className="avatar-picker">{AVATARS.map((avatar) => <button type="button" key={avatar} className={form.avatar === avatar ? "selected" : ""} onClick={() => setForm((p) => ({ ...p, avatar }))}>{avatar}</button>)}</div></div>
          <div className="form-label">Profile colour<div className="accent-palette profile-colours">{ACCENTS.map((color) => <button type="button" key={color} className={form.color === color ? "selected" : ""} style={{ background: color }} onClick={() => setForm((p) => ({ ...p, color }))} aria-label={"Choose " + color}><Check size={13} /></button>)}</div></div>
          <label className="form-label">Optional local passcode<input type="password" inputMode="numeric" maxLength={8} value={form.passcode} onChange={(e) => setForm((p) => ({ ...p, passcode: e.target.value }))} placeholder="Leave blank for no passcode" /><small>4–8 digits. Stored as a secure verifier on this browser, never sent anywhere.</small></label>
          {mode === "edit" && <label className="checkbox-row"><input type="checkbox" checked={clearPasscode} onChange={(e) => setClearPasscode(e.target.checked)} /> Remove existing passcode</label>}
        </>}
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit"><Check size={15} /> {unlock ? "Unlock profile" : mode === "create" ? "Create profile" : "Save changes"}</button></div>
      </form>
    </div>
  );
}

function ConfirmDialog({ title, text, confirmLabel, onCancel, onConfirm }: { title: string; text: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void }) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}><div className="confirm-modal"><div className="confirm-icon"><Trash2 size={20} /></div><h2>{title}</h2><p>{text}</p><div className="modal-actions"><button className="secondary-button" onClick={onCancel}>Cancel</button><button className="danger-button" onClick={onConfirm}>{confirmLabel}</button></div></div></div>;
}

function SettingToggle({ title, description, checked, onChange }: { title: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="setting-row"><div><strong>{title}</strong><small>{description}</small></div><button className={"toggle " + (checked ? "on" : "")} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}><span /></button></div>;
}

function Toast({ notice }: { notice: Notice }) {
  return <div className={"toast toast-" + notice.kind}><span>{notice.kind === "success" ? <Check size={15} /> : notice.kind === "warning" ? <Info size={15} /> : <Sparkles size={15} />}</span>{notice.message}</div>;
}

function RotateCcwIcon() {
  return <ArrowLeft size={15} />;
}

function AlertIcon() {
  return <Info size={22} />;
}

export default App;