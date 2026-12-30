import { useEffect, useState } from "react";

type DeviceDetails = {
  browser: string;
  operatingSystem: string;
  screen: string;
  viewport: string;
  pixelRatio: string;
  logicalCores: string;
  deviceMemory: string;
  webgl: string;
  webgl2: string;
  graphics: string;
  gamepadSupport: string;
  audioApi: string;
  fullscreen: string;
  network: string;
  storage: string;
};

type ExtendedNavigator = Navigator & {
  deviceMemory?: number;
  connection?: {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
  };
  userAgentData?: {
    brands?: Array<{ brand: string; version: string }>;
    platform?: string;
  };
};

function browserName(nav: ExtendedNavigator): string {
  const ua = navigator.userAgent;
  const brands = nav.userAgentData?.brands?.map((item) => item.brand) ?? [];
  if (brands.some((brand) => /Microsoft Edge/i.test(brand)) || /Edg\//.test(ua)) return "Microsoft Edge";
  if (brands.some((brand) => /Google Chrome|Chromium/i.test(brand)) || /Chrome\//.test(ua)) return "Chrome";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return "Safari";
  return "Browser not identified";
}

function operatingSystem(nav: ExtendedNavigator): string {
  const platform = nav.userAgentData?.platform || navigator.platform || "";
  if (/Windows/i.test(platform) || /Windows NT/i.test(navigator.userAgent)) return "Windows";
  if (/macOS|Mac/i.test(platform) || /Mac OS/i.test(navigator.userAgent)) return "macOS";
  if (/Android/i.test(platform) || /Android/i.test(navigator.userAgent)) return "Android";
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return "iOS / iPadOS";
  if (/Linux/i.test(platform) || /Linux/i.test(navigator.userAgent)) return "Linux";
  return "Not exposed";
}

function graphicsDetails(): { webgl: string; webgl2: string; graphics: string } {
  const canvas = document.createElement("canvas");
  const gl2 = canvas.getContext("webgl2");
  const gl = (gl2 ?? canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl")) as WebGLRenderingContext | WebGL2RenderingContext | null;
  if (!gl) return { webgl: "Unavailable", webgl2: "Unavailable", graphics: "Not exposed" };

  let graphics = "Renderer details restricted by browser";
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  if (debug) {
    const value = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    if (typeof value === "string" && value.trim()) graphics = value;
  }
  return {
    webgl: "Supported",
    webgl2: gl2 ? "Supported" : "Not supported",
    graphics
  };
}

function readDeviceDetails(): DeviceDetails {
  const nav = navigator as ExtendedNavigator;
  const graphics = graphicsDetails();
  const connection = nav.connection;
  const connectionLabel = connection
    ? [
        connection.effectiveType ? connection.effectiveType.toUpperCase() : "type unknown",
        typeof connection.downlink === "number" ? connection.downlink + " Mbps estimate" : null,
        typeof connection.rtt === "number" ? connection.rtt + " ms RTT estimate" : null,
        connection.saveData ? "Data Saver" : null
      ].filter(Boolean).join(" · ")
    : "Not exposed by this browser";

  return {
    browser: browserName(nav),
    operatingSystem: operatingSystem(nav),
    screen: window.screen.width + " × " + window.screen.height,
    viewport: window.innerWidth + " × " + window.innerHeight,
    pixelRatio: String(window.devicePixelRatio || 1),
    logicalCores: typeof nav.hardwareConcurrency === "number" ? String(nav.hardwareConcurrency) : "Not exposed",
    deviceMemory: typeof nav.deviceMemory === "number" ? "About " + nav.deviceMemory + " GB" : "Not exposed",
    ...graphics,
    gamepadSupport: typeof nav.getGamepads === "function" ? "Supported" : "Not supported",
    audioApi: typeof window.AudioContext === "function" ? "Web Audio supported" : "Not supported",
    fullscreen: document.fullscreenEnabled ? "Supported" : "Not supported",
    network: connectionLabel,
    storage: "Checking browser estimate…"
  };
}

function useDeviceDetails(): DeviceDetails {
  const [details, setDetails] = useState<DeviceDetails>(() => readDeviceDetails());

  useEffect(() => {
    let active = true;
    let storageTimer = 0;

    const refresh = async () => {
      const next = readDeviceDetails();
      try {
        const estimate = await navigator.storage?.estimate?.();
        if (estimate && typeof estimate.usage === "number") {
          const used = estimate.usage / (1024 * 1024);
          const quota = typeof estimate.quota === "number" ? " of about " + (estimate.quota / (1024 * 1024)).toFixed(0) + " MB" : "";
          next.storage = used.toFixed(1) + " MB used" + quota;
        } else {
          next.storage = "Storage estimate unavailable";
        }
      } catch {
        next.storage = "Storage estimate unavailable";
      }
      if (active) setDetails(next);
    };

    void refresh();
    const onResize = () => setDetails(readDeviceDetails());
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    storageTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(storageTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return details;
}

function useFrameEstimate(): number | null {
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let lastSample = 0;
    let visible = document.visibilityState === "visible";

    const frame = (now: number) => {
      if (!visible) return;
      frames += 1;
      if (!lastSample) lastSample = now;
      if (now - lastSample >= 1000) {
        setFps(Math.round((frames * 1000) / (now - lastSample)));
        frames = 0;
        lastSample = now;
      }
      raf = window.requestAnimationFrame(frame);
    };

    const start = () => {
      visible = true;
      frames = 0;
      lastSample = 0;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(frame);
    };
    const stop = () => {
      visible = false;
      window.cancelAnimationFrame(raf);
    };
    const onVisibility = () => document.visibilityState === "visible" ? start() : stop();

    if (visible) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return fps;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="diagnostic-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function SystemDiagnostics() {
  const device = useDeviceDetails();
  const fps = useFrameEstimate();
  const [controllerStatus, setControllerStatus] = useState("Checking…");

  useEffect(() => {
    const readGamepads = () => {
      if (typeof navigator.getGamepads !== "function") {
        setControllerStatus("Gamepad API not supported");
        return;
      }
      const pads = Array.from(navigator.getGamepads()).filter((pad) => pad?.connected);
      setControllerStatus(pads.length ? pads.map((pad) => pad?.id || "Connected controller").join(", ") : "No controller connected");
    };
    readGamepads();
    const interval = window.setInterval(readGamepads, 1500);
    window.addEventListener("gamepadconnected", readGamepads);
    window.addEventListener("gamepaddisconnected", readGamepads);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("gamepadconnected", readGamepads);
      window.removeEventListener("gamepaddisconnected", readGamepads);
    };
  }, []);

  return (
    <section className="system-diagnostics" aria-label="System information">
      <div className="diagnostics-section-heading">
        <div>
          <p className="eyebrow">REFERENCE SPECIFICATIONS</p>
          <h3>PlayStation hardware reference</h3>
          <p>Published console specifications for context only. These are not measurements of this computer or AIGW PLAY.</p>
        </div>
      </div>
      <div className="hardware-reference-grid">
        <article className="hardware-reference-card">
          <span className="reference-eyebrow">STANDARD PS5</span>
          <h4>PlayStation 5</h4>
          <Metric label="CPU" value="AMD Zen 2 · 8 cores / 16 threads · up to 3.5 GHz" />
          <Metric label="GPU" value="AMD RDNA 2 · up to 2.23 GHz · 10.3 TFLOPS" />
          <Metric label="SYSTEM MEMORY" value="16 GB GDDR6 · 448 GB/s bandwidth" />
          <Metric label="RAY TRACING" value="Hardware acceleration" />
          <Metric label="SSD" value="Capacity varies by model and revision" />
          <Metric label="VIDEO" value="Up to 4K 120 Hz with compatible games and displays" />
          <Metric label="AUDIO" value="Tempest 3D AudioTech" />
        </article>
        <article className="hardware-reference-card pro-reference">
          <span className="reference-eyebrow">ENHANCED MODEL</span>
          <h4>PlayStation 5 Pro</h4>
          <Metric label="SSD" value="2 TB" />
          <Metric label="GPU COMPUTE" value="67% more compute units than standard PS5" />
          <Metric label="MEMORY" value="28% faster memory than standard PS5" />
          <Metric label="RENDERING" value="Up to 45% faster rendering, according to Sony" />
          <Metric label="UPSCALE" value="PlayStation Spectral Super Resolution (PSSR)" />
          <Metric label="RAY TRACING" value="Enhanced ray-tracing performance" />
          <p className="reference-footnote">Sony's headline comparisons are not a direct benchmark of this browser or its host device.</p>
        </article>
      </div>
      <div className="diagnostics-source-links">
        <a href="https://blog.playstation.com/2023/10/10/new-look-for-ps5-console-this-holiday-season" target="_blank" rel="noreferrer">Sony · PS5 hardware specifications ↗</a>
        <a href="https://sonyinteractive.com/en/press-releases/2024/sony-interactive-entertainment-launches-playstation-5-pro/" target="_blank" rel="noreferrer">Sony · PS5 Pro announcement ↗</a>
      </div>

      <div className="diagnostics-section-heading detected-heading">
        <div>
          <p className="eyebrow">LIVE BROWSER DIAGNOSTICS</p>
          <h3>Current device detected by AIGW PLAY</h3>
          <p>Only browser-exposed values are shown. Some details are reduced or hidden by privacy settings.</p>
        </div>
        <span className="diagnostics-live"><i /> LIVE</span>
      </div>
      <div className="device-diagnostics-grid">
        <Metric label="BROWSER" value={device.browser} />
        <Metric label="OPERATING SYSTEM" value={device.operatingSystem} />
        <Metric label="SCREEN RESOLUTION" value={device.screen} />
        <Metric label="VIEWPORT" value={device.viewport} />
        <Metric label="DEVICE PIXEL RATIO" value={device.pixelRatio} />
        <Metric label="LOGICAL CPU CORES" value={device.logicalCores} />
        <Metric label="APPROX. DEVICE MEMORY" value={device.deviceMemory} />
        <Metric label="WEBGL" value={device.webgl} />
        <Metric label="WEBGL 2" value={device.webgl2} />
        <Metric label="GRAPHICS INFORMATION" value={device.graphics} />
        <Metric label="GAMEPAD API" value={device.gamepadSupport} />
        <Metric label="CONNECTED CONTROLLER" value={controllerStatus} />
        <Metric label="AUDIO API" value={device.audioApi} />
        <Metric label="FULLSCREEN" value={device.fullscreen} />
        <Metric label="NETWORK" value={device.network} />
        <Metric label="BROWSER STORAGE" value={device.storage} />
        <Metric label="INTERFACE FRAME SAMPLE" value={fps === null ? "Sampling…" : fps + " FPS (diagnostics view)"} />
      </div>
      <p className="diagnostics-caveat">This frame sample measures the diagnostics view's animation loop, not game rendering, monitor refresh rate or GPU performance. The browser does not expose reliable GPU compute power, graphics memory, SSD model or full physical RAM to ordinary web pages.</p>
    </section>
  );
}
