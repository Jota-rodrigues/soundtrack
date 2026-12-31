const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  globalShortcut,
  ipcMain,
  nativeImage,
  shell,
} = require("electron");
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const PREFERRED_PORT = 47291;
const HOST = "127.0.0.1";

let mainWindow = null;
let tray = null;
let serverProcess = null;
let isQuitting = false;
let playbackState = {
  title: "",
  artist: "",
  isPlaying: false,
  hasTrack: false,
};

// Keep audio, YouTube IFrame playback, and queue transitions active when minimized
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("disable-background-timer-throttling");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch(
  "disable-features",
  "CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,ThrottleDisplayNoneAndVisibilityHiddenCrossOriginIframes"
);

if (process.platform === "win32") {
  app.setAppUserModelId("com.soundtrack.desktop");
}
app.setName("Soundtrack");

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on("second-instance", () => {
  showMainWindow();
});

function assetPath(filename) {
  return path.join(__dirname, "assets", filename);
}

function getWindowIconPath() {
  return process.platform === "win32" ? assetPath("icon.ico") : assetPath("icon.png");
}

function showMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  mainWindow.focus();
  updateTaskbarButtons();
}

function sendMediaCommand(command) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("player:media-command", command);
}

function updateTrayMenu() {
  if (!tray) return;

  const trackLabel = playbackState.hasTrack && playbackState.title
    ? `${playbackState.isPlaying ? "Tocando" : "Pausada"}: ${playbackState.title}${
        playbackState.artist ? ` — ${playbackState.artist}` : ""
      }`
    : "Soundtrack";

  tray.setToolTip(trackLabel.slice(0, 120));

  const menu = Menu.buildFromTemplate([
    {
      label: trackLabel.slice(0, 64),
      enabled: false,
    },
    { type: "separator" },
    {
      label: playbackState.isPlaying ? "Pausar" : "Reproduzir",
      enabled: playbackState.hasTrack,
      click: () => sendMediaCommand("play-pause"),
    },
    {
      label: "Próxima faixa",
      enabled: playbackState.hasTrack,
      click: () => sendMediaCommand("next"),
    },
    {
      label: "Faixa anterior",
      enabled: playbackState.hasTrack,
      click: () => sendMediaCommand("prev"),
    },
    { type: "separator" },
    {
      label: "Abrir Soundtrack",
      click: () => showMainWindow(),
    },
    {
      label: "Sair do Soundtrack",
      click: () => {
        quitApplication();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function updateTaskbarButtons() {
  if (!mainWindow || mainWindow.isDestroyed() || process.platform !== "win32") return;

  try {
    const prevImg = nativeImage.createFromPath(assetPath("thumbar-prev.png"));
    const playPauseImg = nativeImage.createFromPath(
      assetPath(playbackState.isPlaying ? "thumbar-pause.png" : "thumbar-play.png")
    );
    const nextImg = nativeImage.createFromPath(assetPath("thumbar-next.png"));

    mainWindow.setThumbarButtons([
      {
        tooltip: "Faixa anterior",
        icon: prevImg,
        flags: playbackState.hasTrack ? ["enabled"] : ["disabled"],
        click: () => sendMediaCommand("prev"),
      },
      {
        tooltip: playbackState.isPlaying ? "Pausar" : "Reproduzir",
        icon: playPauseImg,
        flags: playbackState.hasTrack ? ["enabled"] : ["disabled"],
        click: () => sendMediaCommand("play-pause"),
      },
      {
        tooltip: "Próxima faixa",
        icon: nextImg,
        flags: playbackState.hasTrack ? ["enabled"] : ["disabled"],
        click: () => sendMediaCommand("next"),
      },
    ]);
  } catch {
    // Ignore thumbar errors if window is closing or icon missing
  }
}

function createTray() {
  if (tray) return;
  const trayIcon = nativeImage.createFromPath(assetPath("tray.png"));
  tray = new Tray(trayIcon);
  tray.on("click", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && !mainWindow.isMinimized() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      showMainWindow();
    }
  });
  tray.on("double-click", () => showMainWindow());
  updateTrayMenu();
}

function registerGlobalMediaKeys() {
  const shortcuts = [
    ["MediaPlayPause", () => sendMediaCommand("play-pause")],
    ["MediaNextTrack", () => sendMediaCommand("next")],
    ["MediaPreviousTrack", () => sendMediaCommand("prev")],
    ["MediaStop", () => sendMediaCommand("stop")],
  ];

  for (const [accelerator, handler] of shortcuts) {
    try {
      globalShortcut.register(accelerator, handler);
    } catch {
      // Ignore if OS or another media app exclusively grabbed the shortcut
    }
  }
}

function checkPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once("error", () => resolve(false))
      .once("listening", () => {
        tester.close(() => resolve(true));
      })
      .listen(port, HOST);
  });
}

function getEphemeralPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, HOST, () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : PREFERRED_PORT;
      srv.close(() => resolve(port));
    });
  });
}

async function resolvePort() {
  if (await checkPortAvailable(PREFERRED_PORT)) {
    return PREFERRED_PORT;
  }
  return getEphemeralPort();
}

function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      req.on("error", retry);
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timeout waiting for local Soundtrack server at ${url}`));
        return;
      }
      setTimeout(probe, 250);
    };

    probe();
  });
}

const DEFAULT_REMOTE_URL = "https://soundtrack-api-cqvk.onrender.com";

function parseEnvFile(filePath) {
  const vars = {};
  if (!filePath || !fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

function resolveRuntimeEnv() {
  const projectEnvPath = path.join(__dirname, "..", ".env");
  const userEnvPath = path.join(app.getPath("userData"), "soundtrack.env");

  const projectVars = parseEnvFile(projectEnvPath);
  if (projectVars.DATABASE_URL && projectVars.DATABASE_URL.startsWith("postgres")) {
    try {
      fs.mkdirSync(path.dirname(userEnvPath), { recursive: true });
      fs.copyFileSync(projectEnvPath, userEnvPath);
    } catch {
      // ignore if userData not writable
    }
  }

  const userVars = parseEnvFile(userEnvPath);
  return {
    ...userVars,
    ...projectVars,
    ...process.env,
  };
}

async function startBackendServer() {
  if (process.env.SOUNDTRACK_DEV_URL) {
    const url = process.env.SOUNDTRACK_DEV_URL;
    await waitForServer(url);
    return url;
  }

  const runtimeEnv = resolveRuntimeEnv();
  const hasCloudPostgres =
    typeof runtimeEnv.DATABASE_URL === "string" &&
    runtimeEnv.DATABASE_URL.startsWith("postgres");

  // Fallback to hosted unified Render backend if no local PostgreSQL URL is configured
  if (!hasCloudPostgres) {
    return runtimeEnv.NEXT_PUBLIC_REMOTE_APP_URL || DEFAULT_REMOTE_URL;
  }

  const isProd = app.isPackaged || process.env.SOUNDTRACK_DESKTOP_PROD === "1";
  const port = await resolvePort();
  const baseUrl = `http://${HOST}:${port}`;

  if (isProd) {
    const standaloneDir = app.isPackaged
      ? path.join(process.resourcesPath, "standalone")
      : path.join(__dirname, "..", ".desktop-stage", "standalone");

    const serverEntry = path.join(standaloneDir, "server.js");
    if (!fs.existsSync(serverEntry)) {
      return runtimeEnv.NEXT_PUBLIC_REMOTE_APP_URL || DEFAULT_REMOTE_URL;
    }

    serverProcess = spawn(process.execPath, [serverEntry], {
      cwd: standaloneDir,
      env: {
        ...runtimeEnv,
        ELECTRON_RUN_AS_NODE: "1",
        NODE_ENV: "production",
        PORT: String(port),
        HOSTNAME: HOST,
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
  } else {
    const projectRoot = path.join(__dirname, "..");
    const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(
      process.execPath,
      [nextBin, "dev", "--port", String(port), "--hostname", HOST],
      {
        cwd: projectRoot,
        env: {
          ...runtimeEnv,
          ELECTRON_RUN_AS_NODE: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      }
    );
  }

  serverProcess.stdout?.on("data", (chunk) => {
    if (!app.isPackaged) process.stdout.write(`[next] ${chunk}`);
  });
  serverProcess.stderr?.on("data", (chunk) => {
    if (!app.isPackaged) process.stderr.write(`[next] ${chunk}`);
  });
  serverProcess.on("exit", (code) => {
    if (!isQuitting && code !== 0 && code !== null) {
      console.error(`Soundtrack backend exited unexpectedly with code ${code}`);
    }
  });

  await waitForServer(baseUrl, 60000);
  return baseUrl;
}

function stopBackendServer() {
  if (!serverProcess) return;
  const proc = serverProcess;
  serverProcess = null;
  try {
    if (process.platform === "win32" && proc.pid) {
      execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
        timeout: 3000,
      });
    } else {
      proc.kill("SIGKILL");
    }
  } catch {
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
  }
}

function quitApplication() {
  if (isQuitting) return;
  isQuitting = true;
  globalShortcut.unregisterAll();
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.setAudioMuted(true);
      sendMediaCommand("stop");
    } catch {
      // ignore
    }
  }
  if (tray) {
    try {
      tray.destroy();
    } catch {
      // ignore
    }
    tray = null;
  }
  stopBackendServer();
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.destroy();
    } catch {
      // ignore
    }
  }
  mainWindow = null;
  app.quit();
  setTimeout(() => {
    app.exit(0);
  }, 150).unref();
}

function isAllowedExternalUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function createWindow(startUrl) {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    show: false,
    frame: false,
    backgroundColor: "#0A0A0C",
    title: "Soundtrack",
    icon: getWindowIconPath(),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.on("maximize", () => {
    mainWindow?.webContents.send("window:maximized-changed", true);
  });
  mainWindow.on("unmaximize", () => {
    mainWindow?.webContents.send("window:maximized-changed", false);
  });

  mainWindow.on("close", () => {
    isQuitting = true;
    try {
      mainWindow?.webContents.setAudioMuted(true);
    } catch {
      // ignore
    }
    if (tray) {
      try {
        tray.destroy();
      } catch {
        // ignore
      }
      tray = null;
    }
    stopBackendServer();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.on("show", () => {
    updateTaskbarButtons();
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
    updateTaskbarButtons();
  });

  await mainWindow.loadURL(startUrl);
}

// IPC handlers
ipcMain.on("window:minimize", () => {
  mainWindow?.minimize();
});

ipcMain.on("window:toggle-maximize", () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.on("window:close", () => {
  quitApplication();
});

ipcMain.on("app:quit", () => {
  quitApplication();
});

ipcMain.handle("window:is-maximized", () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

ipcMain.on("player:state-sync", (_event, state) => {
  if (!state || typeof state !== "object") return;
  playbackState = {
    title: typeof state.title === "string" ? state.title : "",
    artist: typeof state.artist === "string" ? state.artist : "",
    isPlaying: Boolean(state.isPlaying),
    hasTrack: Boolean(state.hasTrack),
  };

  if (mainWindow && !mainWindow.isDestroyed()) {
    const winTitle =
      playbackState.hasTrack && playbackState.title
        ? `${playbackState.title}${
            playbackState.artist ? ` — ${playbackState.artist}` : ""
          } · Soundtrack`
        : "Soundtrack";
    mainWindow.setTitle(winTitle);
  }

  updateTrayMenu();
  updateTaskbarButtons();
});

app.whenReady().then(async () => {
  try {
    createTray();
    registerGlobalMediaKeys();
    const startUrl = await startBackendServer();
    await createWindow(startUrl);
  } catch (err) {
    console.error("Failed to launch Soundtrack Desktop:", err);
    stopBackendServer();
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow) {
    showMainWindow();
  }
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  if (tray) {
    try {
      tray.destroy();
    } catch {
      // ignore
    }
    tray = null;
  }
  stopBackendServer();
});

app.on("window-all-closed", () => {
  stopBackendServer();
  if (process.platform !== "darwin") {
    app.quit();
  }
});
