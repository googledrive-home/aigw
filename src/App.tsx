import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type FormEvent, type MouseEvent, type ReactNode, type SetStateAction } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clock3, Compass, ExternalLink, Gamepad2, Globe, Grid2X2, Heart, Home,
  Info, Keyboard, Library, LogOut, Maximize2, Menu, Monitor, Moon, Mountain, Play,
  Plus, Search, Settings as SettingsIcon, ShieldCheck, SlidersHorizontal, Sparkles,
  Sun, Trash2, UserRound, Volume2, VolumeX, Waves, X, Zap
} from "lucide-react";
import { games, type Game } from "./data/games";
import SystemDiagnostics from "./components/SystemDiagnostics";
import { configureConsoleAudio, playConsoleSound, setConsoleAmbient, suspendConsoleAudio } from "./lib/consoleAudio";

type Theme = "dark" | "light";
type Settings = {
  theme: Theme;
  accent: string;
  reducedMotion: boolean;
  animatedBackground: boolean;
  interfaceSound: boolean;
  masterVolume: number;
  interfaceVolume: number;
  ambientVolume: number;
  ambientSound: boolean;
  performanceMode: boolean;
  welcomeWidgets: string[];
  welcomeLayout: "grid" | "row";
  homeBackground: "dynamic" | "midnight" | "aurora" | "forest";
  uiScale: number;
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
  launcherViewMs: number;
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
  masterVolume: 0.72,
  interfaceVolume: 0.34,
  ambientVolume: 0.12,
  ambientSound: false,
  performanceMode: false,
  welcomeWidgets: ["recent", "favourites", "collection", "activity", "controller"],
  welcomeLayout: "row",
  homeBackground: "dynamic",
  uiScale: 1
};
const AVATARS = ["◈", "✦", "◉", "◆", "✧", "⬡", "✺", "●"];
const ACCENTS = ["#74d9ff", "#a78bfa", "#72e2b0", "#f3bd74", "#f18cae", "#92a8ff"];
const CATEGORIES = ["All Games", "Recently Played", "Favourites", "New Games", "Arcade", "Racing", "Adventure", "Exploration", "Simulation", "Strategy", "Sports", "Quiz", "Other"];

function makeGuest(): Profile {
  return {
    id: "guest",
    name: "Guest",
    avatar: "◈",
    color: "#74d9ff",
    favorites: [],
    recent: [],
    launches: {},
    launcherViewMs: 0,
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
          launcherViewMs: typeof p.launcherViewMs === "number" && p.launcherViewMs >= 0 ? p.launcherViewMs : 0,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(p.settings ?? {}),
            welcomeWidgets: Array.isArray(p.settings?.welcomeWidgets)
              ? p.settings.welcomeWidgets.filter((widget: string) => ["recent", "favourites", "collection", "activity", "controller"].includes(widget))
              : DEFAULT_SETTINGS.welcomeWidgets,
            welcomeLayout: (p.settings?.welcomeLayout === "grid" ? "grid" : "row") as Settings["welcomeLayout"],
            homeBackground: (["dynamic", "midnight", "aurora", "forest"].includes(p.settings?.homeBackground ?? "") ? p.settings?.homeBackground : "dynamic") as Settings["homeBackground"],
            ...(migratingLegacy ? { interfaceSound: true } : {})
          }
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
    playConsoleSound(kind);
  };
  const captureUiClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const button = target.closest("button");
    if (!button || button.disabled || button.closest(".game-launcher")) return;
    playUiSound(button.dataset.sound === "back" ? "back" : "select");
  };
  const [stage, setStage] = useState<"boot" | "profiles" | "console">("boot");
  const [view, setView] = useState<View>("home");
  const [selectedGameId, setSelectedGameId] = useState(games[0].id);
  const [clock, setClock] = useState(() => new Date());
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [launcherGameId, setLauncherGameId] = useState<string | null>(null);
  const [launchPhase, setLaunchPhase] = useState<"loading" | "playing">("loading");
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
  const launcherRef = useRef<HTMLDivElement>(null);
  const previousPad = useRef<Record<string, boolean>>({});

  const selectedGame = games.find((g) => g.id === selectedGameId) ?? games[0];
  const detailGame = detailGameId ? games.find((g) => g.id === detailGameId) ?? null : null;
  const launcherGame = launcherGameId ? games.find((g) => g.id === launcherGameId) ?? null : null;
  const launcherTime = Math.floor((activeProfile.launcherViewMs ?? 0) / 60000);

  useEffect(() => {
    const timer = window.setTimeout(() => setStage("profiles"), 1150);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    configureConsoleAudio({
      masterVolume: settings.masterVolume,
      interfaceVolume: settings.interfaceVolume,
      ambientVolume: settings.ambientVolume,
      interfaceSound: settings.interfaceSound
    });
  }, [settings.masterVolume, settings.interfaceVolume, settings.ambientVolume, settings.interfaceSound]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        suspendConsoleAudio();
      } else if (stage === "console" && !launcherGameId && settings.ambientSound) {
        setConsoleAmbient(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [stage, launcherGameId, settings.ambientSound]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Preferences remain usable for this session even when storage is unavailable.
    }
  }, [store]);

  useEffect(() => {
    if (launcherGameId && launchPhase === "loading") {
      const timer = window.setTimeout(() => setLaunchPhase("playing"), 850);
      return () => window.clearTimeout(timer);
    }
  }, [launcherGameId, launchPhase]);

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

  const updateAudioLevel = (key: "masterVolume" | "interfaceVolume" | "ambientVolume", value: number) => {
    updateActive((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
  };

  const moveWelcomeWidget = (widget: string, direction: -1 | 1) => {
    const order = [...settings.welcomeWidgets];
    const index = order.indexOf(widget);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return;
    [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
    saveSettings({ welcomeWidgets: order });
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

  useEffect(() => {
    if (!launcherGameId) return;
    let previousTick = performance.now();
    const tick = () => {
      const now = performance.now();
      const elapsed = now - previousTick;
      previousTick = now;
      if (document.visibilityState !== "visible" || elapsed <= 0) return;
      const visibleMs = Math.min(elapsed, 1500);
      setStore((current) => ({
        ...current,
        profiles: current.profiles.map((profile) => profile.id === current.activeId
          ? { ...profile, launcherViewMs: (profile.launcherViewMs ?? 0) + visibleMs }
          : profile)
      }));
    };
    const onVisibility = () => { previousTick = performance.now(); };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [launcherGameId, store.activeId]);
  const launchGame = (game: Game) => {
    if (game.urlNeedsCheck || game.launchMethod === "disabled") {
      pushNotice("This address needs checking before it can be opened.", "warning");
      return;
    }
    setSelectedGameId(game.id);
    if (game.launchMethod === "external") {
      setConsoleAmbient(false);
      playConsoleSound("open");
      openOriginal(game);
      return;
    }
    setConsoleAmbient(false);
    playConsoleSound("open");
    setDetailGameId(null);
    setLauncherGameId(game.id);
    setLaunchPhase("loading");
    setFrameKey((v) => v + 1);
    recordOpen(game.id, "embedded");
  };

  const openOriginal = (game: Game) => {
    if (game.urlNeedsCheck || game.launchMethod === "disabled") {
      pushNotice("No browser tab was opened because this address is not verified.", "warning");
      return;
    }
    window.open(game.url, "_blank", "noopener,noreferrer");
    recordOpen(game.id, "external");
    pushNotice("Request sent to open the original game website. If no tab appears, check the browser pop-up settings.", "info");
  };

  const exitGame = () => {
    setConsoleAmbient(settings.ambientSound);
    playConsoleSound("close");
    setLauncherGameId(null);
    setLaunchPhase("loading");
    setQuickMenu(false);
    setFrameLoaded(false);
  };

  const enterProfile = (id: string) => {
    const destination = store.profiles.find((profile) => profile.id === id);
    setConsoleAmbient(Boolean(destination?.settings?.ambientSound));
    playConsoleSound("profile");
    setStore((current) => ({ ...current, activeId: id }));
    setDialogMode(null);
    setPendingProfileId(null);
    setStage("console");
    setView("home");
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
          launcherViewMs: 0,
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
    if (quickMenu) {
      const firstAction = document.querySelector<HTMLButtonElement>(".quick-panel button:not(:disabled)");
      firstAction?.focus();
    }
  }, [quickMenu]);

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
        } else if (detailGameId) {
          setDetailGameId(null);
        } else if (profileMenu) {
          setProfileMenu(false);
        } else if (!typing && stage === "console") {
          setQuickMenu(true);
        }
        return;
      }
      if (quickMenu && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        event.preventDefault();
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".quick-panel button:not(:disabled)"));
        const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
        const nextIndex = currentIndex < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, currentIndex + step));
        buttons[nextIndex]?.focus();
        return;
      }
      if (typing || stage !== "console" || launcherGameId || dialogMode || quickMenu || detailGameId) return;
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
  }, [stage, view, launcherGameId, detailGameId, quickMenu, dialogMode, profileMenu, selectedGameId, settings.interfaceSound]);

  useEffect(() => {
    if (typeof navigator.getGamepads !== "function") return;

    let frame = 0;
    let loopActive = false;
    let lastDirection = "";
    let lastMoveAt = 0;
    const repeatDelay = 205;
    const deadzone = 0.34;

    const schedule = () => {
      if (loopActive || document.visibilityState !== "visible") return;
      loopActive = true;
      frame = window.requestAnimationFrame(poll);
    };

    const poll = (now: number) => {
      loopActive = false;
      if (document.visibilityState !== "visible") return;

      const pad = Array.from(navigator.getGamepads()).find((item) => item?.connected);
      const connected = Boolean(pad);
      setControllerConnected((current) => current === connected ? current : connected);
      if (!pad) {
        previousPad.current = {};
        lastDirection = "";
        return;
      }
      if (stage !== "console" || dialogMode) {
        previousPad.current = {};
        return;
      }
      if (launcherGameId && !quickMenu) {
        const menuPressed = Boolean(pad.buttons[9]?.pressed);
        if (menuPressed && !previousPad.current.menu) {
          playUiSound("select");
          setQuickMenu(true);
        }
        previousPad.current = { menu: menuPressed };
        schedule();
        return;
      }

      if (stage === "console" && (!launcherGameId || quickMenu) && !dialogMode) {
        const axisX = pad.axes[0] ?? 0;
        const axisY = pad.axes[1] ?? 0;
        const pressed: Record<string, boolean> = {
          left: Boolean(pad.buttons[14]?.pressed) || axisX < -deadzone,
          right: Boolean(pad.buttons[15]?.pressed) || axisX > deadzone,
          up: Boolean(pad.buttons[12]?.pressed) || axisY < -deadzone,
          down: Boolean(pad.buttons[13]?.pressed) || axisY > deadzone,
          confirm: Boolean(pad.buttons[0]?.pressed),
          back: Boolean(pad.buttons[1]?.pressed),
          menu: Boolean(pad.buttons[9]?.pressed)
        };
        const previous = previousPad.current;

        if (pressed.menu && !previous.menu) {
          playUiSound("select");
          setQuickMenu((open) => !open);
        } else if (quickMenu) {
          if (pressed.back && !previous.back) {
            playUiSound("back");
            setQuickMenu(false);
          }
        } else if (pressed.back && !previous.back) {
          playUiSound("back");
          if (detailGameId) setDetailGameId(null);
          else if (view !== "home") setView("home");
        }

        const direction = pressed.left ? "left" : pressed.right ? "right" : pressed.up ? "up" : pressed.down ? "down" : "";
        if (direction && (direction !== lastDirection || now - lastMoveAt >= repeatDelay)) {
          lastDirection = direction;
          lastMoveAt = now;
          if (quickMenu) {
            const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".quick-panel button:not(:disabled)"));
            const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const step = direction === "up" || direction === "left" ? -1 : 1;
            const nextIndex = currentIndex < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, currentIndex + step));
            buttons[nextIndex]?.focus();
          } else if (direction === "left" && view === "home") selectNextHomeGame(-1);
          else if (direction === "right" && view === "home") selectNextHomeGame(1);
          else if (direction === "down" && view === "home") { playUiSound("move"); setView("library"); }
          else if (direction === "up" && view === "library") { playUiSound("move"); setView("home"); }
        } else if (!direction) {
          lastDirection = "";
          lastMoveAt = 0;
        }

        if (pressed.confirm && !previous.confirm) {
          if (quickMenu) (document.activeElement as HTMLElement | null)?.click?.();
          else selectCurrent();
        }
        previousPad.current = pressed;
      }

      schedule();
    };

    const onConnected = () => schedule();
    const onDisconnected = () => {
      previousPad.current = {};
      if (stage === "console") schedule();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") schedule();
      else {
        window.cancelAnimationFrame(frame);
        loopActive = false;
        previousPad.current = {};
      }
    };

    window.addEventListener("gamepadconnected", onConnected);
    window.addEventListener("gamepaddisconnected", onDisconnected);
    document.addEventListener("visibilitychange", onVisibility);
    if (Array.from(navigator.getGamepads()).some((pad) => pad?.connected)) schedule();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("gamepadconnected", onConnected);
      window.removeEventListener("gamepaddisconnected", onDisconnected);
      document.removeEventListener("visibilitychange", onVisibility);
      loopActive = false;
    };
  }, [stage, launcherGameId, dialogMode, quickMenu, detailGameId, view, selectedGameId, settings.interfaceSound]);

  const filteredGames = useMemo(() => {
    let result = games.filter((game) => {
      const matchesSearch = (game.title + " " + game.description + " " + game.category).toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (category === "Recently Played") return activeProfile.recent.some((r) => r.gameId === game.id);
      if (category === "Favourites") return activeProfile.favorites.includes(game.id);
      if (category === "New Games") return game.newlyAdded === true || ["sidecut", "ironclod", "firnline", "five-flags", "midnight-grid"].includes(game.id);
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
    updateActive((p) => ({ ...p, favorites: [], recent: [], launches: {}, launcherViewMs: 0 }));
    setStorageConfirm(false);
    pushNotice("This profile's favourites and recent activity were cleared.", "success");
  };

  const resetProfileSettings = () => {
    updateActive((p) => ({ ...p, settings: { ...DEFAULT_SETTINGS } }));
    pushNotice("Settings reset for this profile.", "success");
  };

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
          <h1>Who's playing?</h1>
          <p className="muted">Choose a local profile. No PlayStation account or online sign-in is needed.</p>
          <div className="profile-grid">
            {store.profiles.map((profile) => (
              <div className="profile-card" key={profile.id}>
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
      className={"app-shell " + (settings.theme === "light" ? "theme-light" : "theme-dark") + (view === "home" ? " home-shell" : "") + (settings.performanceMode ? " performance-mode" : "")}
      style={{ "--accent": settings.accent, "--ui-scale": String(settings.uiScale) } as CSSProperties}
      onClickCapture={captureUiClick}
    >
      <div className={"ambient ambient-a " + (settings.animatedBackground && !settings.reducedMotion && !settings.performanceMode ? "ambient-moving" : "")} />
      <div className={"ambient ambient-b " + (settings.animatedBackground && !settings.reducedMotion && !settings.performanceMode ? "ambient-moving-slow" : "")} />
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
              <button className="icon-button top-action" title="Open Control Centre" aria-label="Open Control Centre" onClick={() => setQuickMenu(true)}><Menu size={18} /></button>
              <div className="menu-anchor">
                <button className={"icon-button top-action " + (noticePanel ? "is-open" : "")} title="Notifications" aria-label="Notifications" onClick={() => { setNoticePanel((v) => !v); setProfileMenu(false); }}><Bell size={18} />{notices.length > 0 && <i className="notification-dot" />}</button>
                {noticePanel && <div className="dropdown-panel notification-dropdown"><div className="dropdown-title">Notifications <span>{notices.length}</span></div>{notices.length === 0 ? <p className="dropdown-empty">You're all caught up.</p> : notices.map((n) => <div className="notice-row" key={n.id}><span className={"notice-dot " + n.kind} /><span>{n.message}</span><button className="mini-x" aria-label="Dismiss notification" onClick={() => setNotices((old) => old.filter((x) => x.id !== n.id))}><X size={13} /></button></div>)}{notices.length > 0 && <button className="dropdown-link" onClick={() => setNotices([])}>Clear notifications</button>}</div>}
              </div>
              <div className="menu-anchor">
                <button className="profile-trigger ps5-profile-trigger" onClick={() => { setProfileMenu((v) => !v); setNoticePanel(false); }} aria-label="Profile menu"><span className="avatar-small" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><span className="profile-trigger-name">{activeProfile.name}</span><ChevronDown size={13} /></button>
                {profileMenu && <div className="dropdown-panel profile-dropdown"><div className="dropdown-title">Local profiles</div>{store.profiles.map((p) => <button className="profile-switch-row" key={p.id} onClick={() => p.id === activeProfile.id ? setProfileMenu(false) : chooseProfile(p)}><span className="avatar-tiny" style={{ background: p.color }}>{p.avatar}</span><span>{p.name}</span>{p.id === activeProfile.id && <Check size={14} />}</button>)}<button className="dropdown-link" onClick={() => { setProfileMenu(false); setStage("profiles"); }}>Manage profiles <ArrowRight size={13} /></button></div>}
              </div>
              <span className="ps5-clock" aria-label="Current time">{clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </header>
          <main className={"main-content " + (view === "home" ? "main-content-home" : "")}>
            {view === "home" && (
              <HomeView
                game={selectedGame}
                games={games}
                activeProfile={activeProfile}
                reducedMotion={settings.reducedMotion || settings.performanceMode}
                welcomeWidgets={settings.welcomeWidgets}
                welcomeLayout={settings.welcomeLayout}
                homeBackground={settings.homeBackground}
                controllerConnected={controllerConnected}
                onControlCentre={() => setQuickMenu(true)}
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
                  <aside className="settings-sidebar">{["Appearance", "Welcome Hub", "Display", "Audio", "Controller", "User", "Storage", "System"].map((item) => <button className={settingsSection === item ? "active" : ""} key={item} onClick={() => setSettingsSection(item)}>{item === "Appearance" ? <Sparkles size={16} /> : item === "Welcome Hub" ? <Home size={16} /> : item === "Display" ? <Monitor size={16} /> : item === "Audio" ? <Volume2 size={16} /> : item === "Controller" ? <Gamepad2 size={16} /> : item === "User" ? <UserRound size={16} /> : item === "Storage" ? <Library size={16} /> : <Info size={16} />}{item}<ChevronRight size={14} /></button>)}</aside>
                  <div className="settings-panel">
                    {settingsSection === "Appearance" && <><h2>Appearance</h2><p className="muted">Make the console feel like yours.</p><div className="setting-row"><div><strong>Colour theme</strong><small>Choose a low-glare dark surface or a brighter light look.</small></div><div className="segmented"><button className={settings.theme === "dark" ? "active" : ""} onClick={() => saveSettings({ theme: "dark" })}><Moon size={15} /> Dark</button><button className={settings.theme === "light" ? "active" : ""} onClick={() => saveSettings({ theme: "light" })}><Sun size={15} /> Light</button></div></div><div className="setting-row"><div><strong>Accent colour</strong><small>Used for selection, focus and highlights.</small></div><div className="accent-palette">{ACCENTS.map((color) => <button key={color} className={settings.accent === color ? "selected" : ""} style={{ background: color }} onClick={() => saveSettings({ accent: color })} aria-label={"Set accent " + color}><Check size={13} /></button>)}</div></div><SettingToggle title="Animated background" description="Subtle ambient light movement behind the interface." checked={settings.animatedBackground} onChange={(v) => saveSettings({ animatedBackground: v })} /><SettingToggle title="Reduced motion" description="Reduce transitions and ambient movement." checked={settings.reducedMotion} onChange={(v) => saveSettings({ reducedMotion: v })} /><SettingToggle title="Performance mode" description="Use static artwork and suppress nonessential visual effects." checked={settings.performanceMode} onChange={(v) => saveSettings({ performanceMode: v })} /></>}
                    {settingsSection === "Welcome Hub" && <><h2>Welcome Hub</h2><p className="muted">Choose which local dashboard widgets appear below your selected game. Preferences are saved with this profile.</p>
                      <div className="setting-row"><div><strong>Dashboard background</strong><small>Use selected-game artwork or an original console backdrop.</small></div><select className="welcome-background-select" value={settings.homeBackground} onChange={(e) => saveSettings({ homeBackground: e.target.value as Settings["homeBackground"] })}><option value="dynamic">Selected game artwork</option><option value="midnight">Midnight</option><option value="aurora">Aurora</option><option value="forest">Forest</option></select></div>
                      <SettingToggle title="Recently played" description="Show the latest game opened from this profile." checked={settings.welcomeWidgets.includes("recent")} onChange={(v) => saveSettings({ welcomeWidgets: v ? [...settings.welcomeWidgets, "recent"] : settings.welcomeWidgets.filter((x) => x !== "recent") })} />
                      <SettingToggle title="Favourite games" description="Show a shortcut to a favourite from this profile." checked={settings.welcomeWidgets.includes("favourites")} onChange={(v) => saveSettings({ welcomeWidgets: v ? [...settings.welcomeWidgets, "favourites"] : settings.welcomeWidgets.filter((x) => x !== "favourites") })} />
                      <SettingToggle title="Game collection" description="Show the number of catalogue games." checked={settings.welcomeWidgets.includes("collection")} onChange={(v) => saveSettings({ welcomeWidgets: v ? [...settings.welcomeWidgets, "collection"] : settings.welcomeWidgets.filter((x) => x !== "collection") })} />
                      <SettingToggle title="Session activity" description="Show actual local launch attempts for the selected game." checked={settings.welcomeWidgets.includes("activity")} onChange={(v) => saveSettings({ welcomeWidgets: v ? [...settings.welcomeWidgets, "activity"] : settings.welcomeWidgets.filter((x) => x !== "activity") })} />
                      <SettingToggle title="Controller status" description="Show whether a browser gamepad is connected." checked={settings.welcomeWidgets.includes("controller")} onChange={(v) => saveSettings({ welcomeWidgets: v ? [...settings.welcomeWidgets, "controller"] : settings.welcomeWidgets.filter((x) => x !== "controller") })} />
                      <div className="setting-row"><div><strong>Widget arrangement</strong><small>Choose a compact row or a wider grid.</small></div><div className="segmented"><button className={settings.welcomeLayout === "row" ? "active" : ""} onClick={() => saveSettings({ welcomeLayout: "row" })}>Row</button><button className={settings.welcomeLayout === "grid" ? "active" : ""} onClick={() => saveSettings({ welcomeLayout: "grid" })}>Grid</button></div></div>
                      <div className="welcome-order-list"><strong>Widget order</strong>{settings.welcomeWidgets.map((widget, index) => <div className="welcome-order-row" key={widget}><span>{widget === "recent" ? "Recently played" : widget === "favourites" ? "Favourite games" : widget === "collection" ? "Game collection" : widget === "activity" ? "Session activity" : "Controller status"}</span><div><button className="secondary-button" aria-label={"Move " + widget + " up"} disabled={index === 0} onClick={() => moveWelcomeWidget(widget, -1)}>↑</button><button className="secondary-button" aria-label={"Move " + widget + " down"} disabled={index === settings.welcomeWidgets.length - 1} onClick={() => moveWelcomeWidget(widget, 1)}>↓</button></div></div>)}</div>
                      <button className="secondary-button" onClick={() => saveSettings({ welcomeWidgets: [...DEFAULT_SETTINGS.welcomeWidgets], welcomeLayout: "row" })}><RotateCcwIcon /> Restore default widgets</button>
                    </>}
                    {settingsSection === "Display" && <><h2>Display</h2><p className="muted">Screen and interface options.</p><div className="info-row"><span>Current display</span><strong>{window.screen.width} × {window.screen.height}</strong></div><div className="setting-row"><div><strong>Interface scale</strong><small>Adjust the size of console text and controls.</small></div><div className="scale-control"><input type="range" min="0.9" max="1.15" step="0.05" value={settings.uiScale} onChange={(e) => saveSettings({ uiScale: Number(e.target.value) })} /><span>{Math.round(settings.uiScale * 100)}%</span></div></div><div className="setting-row"><div><strong>Fullscreen</strong><small>Expand the console to fill your screen.</small></div><button className="secondary-button" onClick={() => { document.documentElement.requestFullscreen?.().catch(() => pushNotice("Fullscreen is not available.", "warning")); }}><Maximize2 size={15} /> Enter fullscreen</button></div><div className="info-row"><span>Rendering preference</span><strong>Browser managed</strong></div></>}
                    {settingsSection === "Audio" && <><h2>Audio</h2><p className="muted">Original AIGW tones and an optional generated ambient pad. Audio is created only after an interaction. External game audio remains controlled by its own website.</p><SettingToggle title="Interface sounds" description="Navigation, selection, menu, notification, profile and confirmation cues." checked={settings.interfaceSound} onChange={(v) => saveSettings({ interfaceSound: v })} /><SettingToggle title="Ambient atmosphere" description="A quiet original synthesized home-screen ambience. It stops while an embedded game is open." checked={settings.ambientSound} onChange={(v) => { saveSettings({ ambientSound: v }); setConsoleAmbient(v); }} /><div className="audio-control-row"><label htmlFor="master-volume">Master volume</label><input id="master-volume" type="range" min="0" max="1" step="0.05" value={settings.masterVolume} onChange={(e) => updateAudioLevel("masterVolume", Number(e.target.value))} /><strong>{Math.round(settings.masterVolume * 100)}%</strong></div><div className="audio-control-row"><label htmlFor="interface-volume">Interface volume</label><input id="interface-volume" type="range" min="0" max="1" step="0.05" value={settings.interfaceVolume} onChange={(e) => updateAudioLevel("interfaceVolume", Number(e.target.value))} /><strong>{Math.round(settings.interfaceVolume * 100)}%</strong></div><div className="audio-control-row"><label htmlFor="ambient-volume">Ambient volume</label><input id="ambient-volume" type="range" min="0" max="1" step="0.05" value={settings.ambientVolume} onChange={(e) => updateAudioLevel("ambientVolume", Number(e.target.value))} /><strong>{Math.round(settings.ambientVolume * 100)}%</strong></div><div className="setting-actions"><button className="secondary-button" onClick={() => playConsoleSound("notification")}><Volume2 size={15} /> Test sound</button><button className="secondary-button" onClick={() => setConsoleAmbient(settings.ambientSound)} disabled={!settings.ambientSound}><Waves size={15} /> Restart ambience</button></div><div className="info-row"><span>External game audio</span><strong>Controlled by the game's origin</strong></div></>}
                    {settingsSection === "Controller" && <><h2>Controller</h2><p className="muted">Compatible gamepads are detected through the browser Gamepad API.</p><div className="controller-status"><span className={"controller-pulse " + (controllerConnected ? "connected" : "")} /><div><strong>{controllerConnected ? "Controller detected" : "No controller detected"}</strong><small>{controllerConnected ? "Input is available to the console. Game controls depend on the game." : "Connect a controller, then press a button or move a stick."}</small></div></div><div className="control-guide"><div><kbd>← →</kbd><span>Move between games</span></div><div><kbd>Enter</kbd><span>Open selected game</span></div><div><kbd>Esc</kbd><span>Open quick menu / go back</span></div><div><kbd>Start</kbd><span>Gamepad quick menu</span></div><div><kbd>A / Cross</kbd><span>Confirm · typical mapping</span></div><div><kbd>B / Circle</kbd><span>Back · typical mapping</span></div></div><p className="tiny-note">Controller button layouts vary by device. Embedded games receive input only if their own site supports it.</p></>}
                    {settingsSection === "User" && <><h2>User</h2><p className="muted">Local demo profile — not linked to a PlayStation Network account.</p><div className="user-setting-card"><span className="avatar-large" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><div><strong>{activeProfile.name}</strong><small>{activeProfile.passcode ? "Local passcode enabled" : "No local passcode"}</small></div></div><div className="setting-actions"><button className="secondary-button" onClick={() => startEditProfile(activeProfile)}><SlidersHorizontal size={15} /> Edit profile</button><button className="secondary-button" onClick={() => setStage("profiles")}><UserRound size={15} /> Switch profile</button><button className="secondary-button" onClick={startCreateProfile}><Plus size={15} /> Add profile</button></div><p className="tiny-note">Optional passcodes are stored as PBKDF2 verifiers using Web Crypto. They are not sent to any server.</p></>}
                    {settingsSection === "Storage" && <><h2>Storage</h2><p className="muted">This profile's console data is stored in this browser only.</p><div className="storage-stats"><div><strong>{activeProfile.favorites.length}</strong><span>FAVOURITES</span></div><div><strong>{activeProfile.recent.length}</strong><span>RECENT GAMES</span></div><div><strong>{Object.values(activeProfile.launches).reduce((a, b) => a + b, 0)}</strong><span>OPEN ATTEMPTS</span></div><div><strong>{launcherTime >= 60 ? Math.floor(launcherTime / 60) + "h " + (launcherTime % 60) + "m" : launcherTime + "m"}</strong><span>VISIBLE LAUNCH-VIEW TIME</span></div></div><p className="tiny-note">This is time with an AIGW embedded launch view open while this tab is visible. It is not verified gameplay time and excludes external game tabs.</p><div className="setting-row"><div><strong>Clear profile activity</strong><small>Remove favourites, recent games and local open counts.</small></div><button className="danger-button" onClick={() => setStorageConfirm(true)}><Trash2 size={15} /> Clear activity</button></div></>}
                    {settingsSection === "System" && <><h2>System</h2><p className="muted">AIGW PLAY is an independent browser-game launcher.</p><div className="info-row"><span>Application</span><strong>AIGW PLAY</strong></div><div className="info-row"><span>Version</span><strong>1.0.0</strong></div><div className="info-row"><span>Platform</span><strong>Browser · local-first</strong></div><div className="setting-row"><div><strong>Reset profile settings</strong><small>Restore the default theme, accent and interface preferences.</small></div><button className="secondary-button" onClick={resetProfileSettings}><SlidersHorizontal size={15} /> Reset settings</button></div><div className="setting-row"><div><strong>Restart interface</strong><small>Return to the opening profile selector.</small></div><button className="secondary-button" onClick={() => { setView("home"); setStage("profiles"); }}><RotateCcwIcon /> Restart</button></div><SystemDiagnostics /></>}
                  </div>
                </div>
              </section>
            )}
          </main>
          <footer className={"console-footer " + (view === "home" ? "console-footer-home" : "")}><span><span className="footer-key">←</span><span className="footer-key">→</span> Navigate</span><span><span className="footer-key">ENTER</span> Select</span><span><span className="footer-key">ESC</span> Quick menu</span><span className="footer-right">AIGW PLAY <i /> LOCAL CONSOLE</span></footer>
        </>
      )}
      {detailGame && !launcherGame && <GameDetails game={detailGame} favorite={isFavorite(detailGame.id)} launches={activeProfile.launches[detailGame.id] ?? 0} onClose={() => setDetailGameId(null)} onLaunch={() => launchGame(detailGame)} onFavorite={() => toggleFavorite(detailGame.id)} onOpenOriginal={() => openOriginal(detailGame)} />}
      {launcherGame && (
        <div className="game-launcher" ref={launcherRef}>
          {launchPhase === "loading" ? <div className="launch-loading"><div className={"launch-art art-" + launcherGame.art}><span>{launcherGame.title}</span></div><div className="launch-loading-copy"><p className="eyebrow">STARTING GAME</p><h2>{launcherGame.title}</h2><div className="loading-track"><span /></div><small>Preparing your play session</small></div></div> : (
            <div className="playing-screen">
              <header className="playing-topbar"><button className="playing-back" onClick={() => setQuickMenu(true)}><ArrowLeft size={16} /> Console menu</button><div className="playing-title"><span className="live-dot" /> {launcherGame.title}</div><div className="playing-actions"><button className="icon-button" onClick={requestFullscreen} title="Fullscreen"><Maximize2 size={17} /></button><button className="secondary-button compact-button" onClick={() => openOriginal(launcherGame)} disabled={launcherGame.urlNeedsCheck}><ExternalLink size={14} /> Open original</button></div></header>
              <div className="game-frame-wrap">
                <iframe key={frameKey} className="game-frame" src={launcherGame.url} title={launcherGame.title + " game"} allow="autoplay; fullscreen; gamepad; pointer-lock" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setFrameLoaded(true)} />
                {frameTimedOut && !frameLoaded && <div className="frame-warning"><AlertIcon /><strong>The game page hasn't responded yet.</strong><span>The source may be offline or may block embedding. You can retry or open its original website.</span><div><button className="secondary-button" onClick={() => setFrameKey((v) => v + 1)}>Retry embed</button><button className="primary-button" onClick={() => openOriginal(launcherGame)} disabled={launcherGame.urlNeedsCheck}><ExternalLink size={14} /> Open original</button></div></div>}
              </div>
              <div className="playing-footnote"><Info size={13} /> {frameLoaded ? "The game page responded. Gameplay readiness cannot be verified from this console." : frameTimedOut ? "No iframe response was observed. The site may be unavailable or may block embedding." : "Waiting for the game page to respond. A response does not confirm that gameplay is ready."} Use “Open original” if the embedded view is unsuitable.</div>
              <div className="playing-quick"><button onClick={() => setQuickMenu(true)}><Menu size={14} /> Quick menu <kbd>Esc</kbd></button><button onClick={exitGame}><LogOut size={14} /> Return to dashboard</button></div>
            </div>
          )}
        </div>
      )}
      {quickMenu && (
        <div className="quick-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setQuickMenu(false); }}>
          <div className="quick-panel"><div className="quick-header"><div><p className="eyebrow">AIGW PLAY</p><h2>Control Centre</h2></div><button className="icon-button" onClick={() => setQuickMenu(false)}><X size={18} /></button></div>
            <div className="quick-now"><span className="avatar-small" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span><div><strong>{activeProfile.name}</strong><small>{launcherGame ? "Currently playing · " + launcherGame.title : "Console home"}</small></div></div>
            <div className="control-centre-section">
              <p className="eyebrow">CONSOLE</p>
              <div className="quick-action-grid">
                <button className="quick-action" onClick={() => { if (launcherGame) exitGame(); else { setQuickMenu(false); setView("home"); } }}><Home size={17} /><span>Home dashboard</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setView("library"); setCategory("Recently Played"); }}><Clock3 size={17} /><span>Game activity</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Audio"); }}><Volume2 size={17} /><span>Audio</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Display"); }}><Monitor size={17} /><span>Display</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Controller"); }}><Gamepad2 size={17} /><span>Controller</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); setView("settings"); if (launcherGame) exitGame(); setSettingsSection("Welcome Hub"); }}><Home size={17} /><span>Welcome Hub</span><ChevronRight size={16} /></button>
              </div>
            </div>

            <div className="control-centre-section">
              <p className="eyebrow">GAME SWITCHER · RECENT GAMES</p>
              <div className="quick-recent-list">
                {activeProfile.recent.slice(0, 5).map((item) => {
                  const recentGame = games.find((game) => game.id === item.gameId);
                  if (!recentGame) return null;
                  const isCurrent = launcherGame?.id === recentGame.id;
                  return <button className="quick-recent-row" key={recentGame.id} onClick={() => {
                    if (isCurrent) setQuickMenu(false);
                    else { setQuickMenu(false); launchGame(recentGame); }
                  }}>
                    <span className={"quick-recent-art art-" + recentGame.art}>{recentGame.logo ?? recentGame.title}</span>
                    <span className="quick-recent-copy"><strong>{recentGame.title}</strong><small>{isCurrent ? "Currently open · session retained" : item.method === "external" ? "Recently opened · external site" : "Recently opened · reopen game"}</small></span>
                    {isCurrent ? <span className="quick-current-tag">OPEN</span> : <ChevronRight size={15} />}
                  </button>;
                })}
                {activeProfile.recent.length === 0 && <p className="quick-empty">Games you open will appear here. Opening Control Centre keeps the current embedded frame mounted.</p>}
              </div>
            </div>

            <div className="control-centre-section">
              <p className="eyebrow">GAME ACTIVITY · THIS PROFILE</p>
              <div className="quick-summary-grid">
                <div><strong>{Object.values(activeProfile.launches).reduce((total, count) => total + count, 0)}</strong><span>LAUNCH ATTEMPTS</span></div>
                <div><strong>{activeProfile.favorites.length}</strong><span>FAVOURITES</span></div>
                <div><strong>{activeProfile.recent.length}</strong><span>RECENT GAMES</span></div>
              </div>
              <p className="quick-empty">These are locally tracked AIGW actions. No game scores, trophies or completion progress are inferred.</p>
            </div>

            <div className="control-centre-section">
              <p className="eyebrow">NOTIFICATIONS <span className="quick-notice-count">{notices.length}</span></p>
              {notices.length === 0 ? <p className="quick-empty">You're all caught up.</p> : <div className="quick-notification-list">{notices.map((notice) => <div className="quick-notification-row" key={notice.id}><span className={"notice-dot " + notice.kind} /><span>{notice.message}</span><button className="mini-x" aria-label="Dismiss notification" onClick={() => setNotices((old) => old.filter((item) => item.id !== notice.id))}><X size={13} /></button></div>)}</div>}
              {notices.length > 0 && <button className="dropdown-link" onClick={() => setNotices([])}>Clear notifications</button>}
            </div>

            <div className="control-centre-section">
              <p className="eyebrow">PROFILE</p>
              <div className="quick-action-grid">
                <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setStage("profiles"); }}><UserRound size={17} /><span>Switch profile</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setView("settings"); setSettingsSection("User"); }}><SettingsIcon size={17} /><span>Profile settings</span><ChevronRight size={16} /></button>
              </div>
            </div>

            <div className="control-centre-section">
              <p className="eyebrow">POWER OPTIONS · BROWSER SESSION</p>
              <div className="quick-action-grid">
                <button className="quick-action" onClick={() => {
                  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); pushNotice("Local preferences saved in this browser.", "success"); }
                  catch { pushNotice("Browser storage is unavailable. Preferences remain active for this tab.", "warning"); }
                }}><Check size={17} /><span>Save preferences</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { setQuickMenu(false); if (launcherGame) exitGame(); setStage("profiles"); }}><UserRound size={17} /><span>Return to profile selection</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => { if (launcherGame) exitGame(); else setQuickMenu(false); }}><LogOut size={17} /><span>Close active game</span><ChevronRight size={16} /></button>
                <button className="quick-action" onClick={() => window.location.reload()}><RotateCcwIcon /><span>Restart AIGW PLAY</span><ChevronRight size={16} /></button>
              </div>
              <p className="quick-empty">These controls affect only the AIGW PLAY browser session. They do not power down or restart your computer.</p>
            </div>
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
  game, games: allGames, activeProfile, reducedMotion, welcomeWidgets, welcomeLayout, homeBackground, controllerConnected, onControlCentre, onSelect, onDetails, onLaunch, onFavorite, isFavorite, onLibrary
}: {
  game: Game; games: Game[]; activeProfile: Profile; reducedMotion: boolean; welcomeWidgets: string[]; welcomeLayout: "grid" | "row"; homeBackground: Settings["homeBackground"]; controllerConnected: boolean; onControlCentre: () => void; onSelect: (id: string) => void;
  onDetails: (id: string) => void; onLaunch: (game: Game) => void; onFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean; onLibrary: () => void;
}) {
  const recent = activeProfile.recent.slice(0, 3).map((r) => allGames.find((g) => g.id === r.gameId)).filter((g): g is Game => Boolean(g));
  const launchCount = activeProfile.launches[game.id] ?? 0;
  const previewFrames = game.previewGallery?.length
    ? game.previewGallery
    : game.previewImage
      ? [game.previewImage]
      : game.artwork
        ? [game.artwork]
        : [];
  const [previewFrameIndex, setPreviewFrameIndex] = useState(0);

  useEffect(() => {
    setPreviewFrameIndex(0);
  }, [game.id]);

  useEffect(() => {
    if (reducedMotion || previewFrames.length < 2) return;
    const timer = window.setInterval(() => {
      setPreviewFrameIndex((current) => (current + 1) % previewFrames.length);
    }, 7600);
    return () => window.clearInterval(timer);
  }, [game.id, previewFrames.length, reducedMotion]);

  const activePreview = previewFrames[previewFrameIndex] ?? previewFrames[0];
  return (
    <section className={"ps5-home-screen art-" + game.art + (reducedMotion ? " ps5-reduced-motion" : "") + " home-background-" + homeBackground}>
      <div className={"ps5-wallpaper art-" + game.art} aria-hidden="true">
        {homeBackground === "dynamic" && game.previewVideo && !reducedMotion ? (
          <video className="ps5-wallpaper-video" src={game.previewVideo} poster={game.previewPoster ?? game.artwork} autoPlay muted loop playsInline preload="metadata" />
        ) : homeBackground === "dynamic" && activePreview ? (
          <img key={activePreview} className="ps5-wallpaper-image" src={activePreview} alt="" />
        ) : null}
      </div>
      <div className="ps5-wallpaper-shade" aria-hidden="true" />
      <div className="ps5-app-strip" aria-label="Games">
        {allGames.map((item) => (
          <button
            key={item.id}
            className={"ps5-app-tile " + (item.id === game.id ? "selected" : "")}
            onClick={() => onSelect(item.id)}
            onDoubleClick={() => onDetails(item.id)}
            aria-label={item.title + (item.id === game.id ? ", selected" : "")}
            aria-pressed={item.id === game.id}
          >
            <span className={"ps5-app-art art-" + item.art}>
              {item.artwork ? <img className={"ps5-art-image" + (item.artworkFit === "contain" ? " art-contain" : "")} src={item.artwork} alt="" loading="lazy" /> : <span className={"ps5-logo-mark ps5-logo-mark-" + item.id}><span>{item.logo ?? item.title}</span>{item.logoSubtitle && <small>{item.logoSubtitle}</small>}</span>}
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
            <span>{game.urlNeedsCheck ? "Address needs checking" : game.launchMethod === "external" ? "Opens original website" : game.verified ? "Source checked" : "Source not verified"}</span>
          </div>
          <h1 className={"ps5-game-wordmark ps5-logo-" + game.id}>
            <span>{game.logo ?? game.title}</span>
            {game.logoSubtitle && <small>{game.logoSubtitle}</small>}
          </h1>
          <p className="ps5-game-tagline">{game.tagline}</p>
          <p className="ps5-game-description">{game.description}</p>
          <div className="ps5-game-actions">
            <button className="ps5-play-button" onClick={() => onLaunch(game)} disabled={game.urlNeedsCheck}>
              <Play size={16} fill="currentColor" /> {game.launchMethod === "external" ? "Open Game" : "Play Game"}
            </button>
            <button className="ps5-more-button" onClick={() => onDetails(game.id)} aria-label={"More information about " + game.title} title="Game information">
              <span>•••</span>
            </button>
            <button className={"ps5-favourite-button " + (isFavorite(game.id) ? "active" : "")} onClick={() => onFavorite(game.id)} aria-label={isFavorite(game.id) ? "Remove from favourites" : "Add to favourites"}>
              <Heart size={17} fill={isFavorite(game.id) ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <div className={"ps5-activity-area welcome-hub " + (welcomeLayout === "grid" ? "welcome-hub-grid" : "")}>
          <div className="ps5-activity-heading">
            <span>Welcome Hub</span>
            <button onClick={onControlCentre}><Menu size={13} /> Control Centre</button>
          </div>
          <div className="ps5-activity-cards">
            {welcomeWidgets.includes("recent") && (
              <button className="ps5-activity-card" style={{ order: welcomeWidgets.indexOf("recent") }} onClick={() => recent[0] ? onDetails(recent[0].id) : onLibrary()}>
                <span className="ps5-activity-kicker"><Clock3 size={13} /> RECENTLY PLAYED</span>
                <strong>{recent[0]?.title ?? "Your next game"}</strong>
                <span className="ps5-activity-description">{recent[0] ? "Open game details for your latest launch." : "Your recent games will appear here."}</span>
              </button>
            )}
            {welcomeWidgets.includes("favourites") && (
              <button className="ps5-activity-card" style={{ order: welcomeWidgets.indexOf("favourites") }} onClick={() => {
                const favourite = allGames.find((entry) => activeProfile.favorites.includes(entry.id));
                if (favourite) onDetails(favourite.id); else onLibrary();
              }}>
                <span className="ps5-activity-kicker"><Heart size={13} /> FAVOURITES</span>
                <strong>{activeProfile.favorites.length ? activeProfile.favorites.length + " saved games" : "No favourites yet"}</strong>
                <span className="ps5-activity-description">{activeProfile.favorites.length ? "Browse a saved game from this profile." : "Mark a game with the heart icon to save it."}</span>
              </button>
            )}
            {welcomeWidgets.includes("collection") && (
              <button className="ps5-activity-card" style={{ order: welcomeWidgets.indexOf("collection") }} onClick={onLibrary}>
                <span className="ps5-activity-kicker"><Library size={13} /> GAME COLLECTION</span>
                <strong>{allGames.length} games</strong>
                <span className="ps5-activity-description">Open the complete local catalogue and filters.</span>
              </button>
            )}
            {welcomeWidgets.includes("activity") && (
              <button className="ps5-activity-card ps5-activity-stats" style={{ order: welcomeWidgets.indexOf("activity") }} onClick={() => onDetails(game.id)}>
                <span className="ps5-activity-kicker"><Gamepad2 size={13} /> GAME ACTIVITY</span>
                <strong>{launchCount} <small>launch attempts</small></strong>
                <span className="ps5-activity-description">{isFavorite(game.id) ? "Selected game is in your favourites." : "Local launch attempts only, not game progress."}</span>
              </button>
            )}
            {welcomeWidgets.includes("controller") && (
              <button className="ps5-activity-card" style={{ order: welcomeWidgets.indexOf("controller") }} onClick={onControlCentre}>
                <span className="ps5-activity-kicker"><Gamepad2 size={13} /> CONTROLLER STATUS</span>
                <strong>{controllerConnected ? "Controller connected" : "No controller detected"}</strong>
                <span className="ps5-activity-description">Open the Control Centre for controller information.</span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="ps5-home-hint"><span>AIGW PLAY</span><span>← →  Switch game <i /> Enter  Select <i /> Esc  Control Centre</span></div>
    </section>
  );
}

function GameCard({ game, favorite, recent, onFavorite, onDetails, onLaunch, compact }: {
  game: Game; favorite: boolean; recent: boolean; onFavorite: () => void; onDetails: () => void; onLaunch: () => void; compact: boolean;
}) {
  return (
    <article className={"library-card " + (compact ? "compact" : "")}>
      <button className={"library-art art-" + game.art} onClick={onDetails} aria-label={"Details for " + game.title}><span className="art-card-index">{game.category}</span>
        {game.artwork && <img className={"library-cover-image" + (game.artworkFit === "contain" ? " art-contain" : "")} src={game.artwork} alt="" loading="lazy" />}
        <span className="art-card-title">{game.logo ?? game.title}</span>
        {game.logoSubtitle && <span className="art-card-subtitle">{game.logoSubtitle}</span>}</button>
      <div className="library-card-body"><div className="library-card-title"><div><strong>{game.title}</strong><span>{game.category} {recent && <i>· Recently opened</i>}</span></div><button className={"favorite-button " + (favorite ? "active" : "")} onClick={onFavorite} aria-label={favorite ? "Remove favourite" : "Add favourite"}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button></div><p>{game.description}</p><div className="library-card-actions"><button className="primary-button small-button" onClick={onLaunch} disabled={game.urlNeedsCheck}><Play size={13} fill="currentColor" /> {game.urlNeedsCheck ? "Check URL" : game.launchMethod === "external" ? "Open" : "Play"}</button><button className="card-details-button" onClick={onDetails}>Details <ChevronRight size={14} /></button></div>{!game.verified && <span className="unverified-note">{game.urlNeedsCheck ? "URL needs verification" : "Source details unverified"}</span>}</div>
    </article>
  );
}

function GameDetails({ game, favorite, launches, onClose, onLaunch, onFavorite, onOpenOriginal }: {
  game: Game; favorite: boolean; launches: number; onClose: () => void; onLaunch: () => void; onFavorite: () => void; onOpenOriginal: () => void;
}) {
  return (
    <div className="detail-screen">
      <div className="detail-top"><button className="back-link" onClick={onClose}><ArrowLeft size={16} /> Back to console</button><span>GAME INFORMATION <i /> AIGW PLAY CATALOGUE</span></div>
      <div className={"detail-hero detail-" + game.art}>
        <div className={"detail-art art-" + game.art}><span className="detail-art-letters">{game.category}</span>
          {game.artwork && <img className={"detail-cover-image" + (game.artworkFit === "contain" ? " art-contain" : "")} src={game.artwork} alt="" />}
          <span className="detail-art-name">{game.logo ?? game.title}</span>
          {game.logoSubtitle && <span className="detail-art-subtitle">{game.logoSubtitle}</span>}</div>
        <div className="detail-copy"><p className="eyebrow">{game.category.toUpperCase()} <span className="detail-divider">/</span> {game.verified ? "SOURCE DETAILS CHECKED" : game.urlNeedsCheck ? "ADDRESS NEEDS CHECKING" : "SOURCE UNVERIFIED"}</p><h1>{game.title}</h1><p className="detail-tagline">{game.tagline}</p><p className="detail-description">{game.description}</p><div className="detail-actions"><button className="primary-button" disabled={game.urlNeedsCheck} onClick={onLaunch}><Play size={16} fill="currentColor" /> {game.urlNeedsCheck ? "URL needs checking" : game.launchMethod === "external" ? "Open in new tab" : "Launch game"}</button><button className="glass-button" disabled={game.urlNeedsCheck} onClick={onOpenOriginal}><ExternalLink size={15} /> Open original site</button><button className={"hero-fav " + (favorite ? "favorited" : "")} onClick={onFavorite}><Heart size={18} fill={favorite ? "currentColor" : "none"} /></button></div><div className="detail-metrics"><div><span>OPENED</span><strong>{launches}</strong></div><div><span>CATALOGUE</span><strong>#{String(games.findIndex((g) => g.id === game.id) + 1).padStart(2, "0")}</strong></div><div><span>STATUS</span><strong>{game.verified ? "Checked" : "Unverified"}</strong></div></div></div>
      </div>
      <div className="detail-information"><div><p className="eyebrow">HOW TO PLAY</p><h3>Controls</h3><p>{game.controls}</p></div><div><p className="eyebrow">COMPATIBILITY</p><h3>Requirements</h3><p>{game.requirements}</p></div><div><p className="eyebrow">SOURCE</p><h3>Original website</h3><p className="source-url">{game.url}</p>{game.artworkCredit && <span className="artwork-credit">Artwork source: {game.artworkCredit}</span>}{!game.verified && <span className="unverified-note">We couldn't verify this game's details, so its catalogue description remains cautious.</span>}</div></div>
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