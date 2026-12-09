const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

let mainWindow = null;

// Prevent net::ERR_HTTP2_PROTOCOL_ERROR when electron-updater downloads from GitHub CDN
app.commandLine.appendSwitch("disable-http2");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function getOrCreateSessionSecret(userDataDir) {
  const secretPath = path.join(userDataDir, "session-secret.txt");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf-8").trim();
      if (existing.length >= 32) return existing;
    }
  } catch {
    // ignore and regenerate
  }
  const secret = crypto.randomBytes(32).toString("hex");
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(secretPath, secret, "utf-8");
  return secret;
}

function ensureUserDataSeeded(userDataDir, seedSourceDir) {
  const dataDir = path.join(userDataDir, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(dataDir, "uploads"), { recursive: true });

  const markerFile = path.join(dataDir, "departments.json");
  if (fs.existsSync(markerFile)) {
    return dataDir;
  }

  if (fs.existsSync(seedSourceDir)) {
    for (const file of fs.readdirSync(seedSourceDir)) {
      if (!file.endsWith(".json")) continue;
      const src = path.join(seedSourceDir, file);
      const dest = path.join(dataDir, file);
      if (!fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
      }
    }
  }

  return dataDir;
}

function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error("Timed out waiting for local Next.js server."));
          return;
        }
        setTimeout(check, 250);
      });
    };
    check();
  });
}

async function startDesktopApp() {
  const isPackaged = app.isPackaged;
  const userDataDir = app.getPath("userData");

  const standaloneDir = isPackaged
    ? path.join(process.resourcesPath, "standalone")
    : path.join(__dirname, "..", ".next", "standalone");

  const seedSourceDir = isPackaged
    ? path.join(process.resourcesPath, "seed-data")
    : path.join(__dirname, "..", "data");

  const iconPath = isPackaged
    ? path.join(standaloneDir, "public", "logo-icon.png")
    : path.join(__dirname, "..", "public", "logo-icon.png");

  const serverScript = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverScript)) {
    throw new Error(`Next.js standalone server not found at: ${serverScript}`);
  }

  const dataDir = ensureUserDataSeeded(userDataDir, seedSourceDir);
  const sessionSecret = getOrCreateSessionSecret(userDataDir);
  const port = await getFreePort();

  // Configure environment for the in-process Next.js standalone server
  process.env.NODE_ENV = "production";
  process.env.HOSTNAME = "127.0.0.1";
  process.env.PORT = String(port);
  process.env.MALEEHOUSE_DATA_DIR = dataDir;
  process.env.SESSION_SECRET = sessionSecret;

  // Start Next.js standalone server in-process inside Electron's Node runtime
  require(serverScript);

  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForServer(`${baseUrl}/login`);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: "MaleeHouse TaskHub",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://127.0.0.1")) {
      return { action: "allow" };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });

  await mainWindow.loadURL(baseUrl);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  if (isPackaged) {
    // Quietly check for updates shortly after launch and every 30 minutes; ignore errors if offline
    setTimeout(() => {
      runSilentUpdateCheck();
    }, 3000);
    setInterval(() => {
      runSilentUpdateCheck();
    }, 30 * 60 * 1000);
  }
}

let silentBackgroundCheck = false;
let suppressDownloadError = false;
let activeUpdaterStatus = "idle";

function runSilentUpdateCheck() {
  if (activeUpdaterStatus === "downloading" || activeUpdaterStatus === "downloaded") {
    return;
  }
  silentBackgroundCheck = true;
  autoUpdater.checkForUpdates().catch(() => {
    silentBackgroundCheck = false;
  });
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  let lastStatus = { status: "idle" };

  const sendStatus = (payload) => {
    lastStatus = payload;
    activeUpdaterStatus = payload.status;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("updater:status", payload);
    }
  };

  autoUpdater.on("checking-for-update", () => {
    if (!silentBackgroundCheck) {
      sendStatus({ status: "checking" });
    }
  });

  autoUpdater.on("update-available", (info) => {
    silentBackgroundCheck = false;
    sendStatus({
      status: "available",
      version: info?.version,
      releaseDate: info?.releaseDate,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    const wasSilent = silentBackgroundCheck;
    silentBackgroundCheck = false;
    if (!wasSilent) {
      sendStatus({
        status: "not-available",
        version: info?.version,
      });
    }
  });

  autoUpdater.on("download-progress", (progress) => {
    sendStatus({
      status: "downloading",
      progress: Math.round(progress?.percent || 0),
      bytesPerSecond: progress?.bytesPerSecond,
      transferred: progress?.transferred,
      total: progress?.total,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    sendStatus({
      status: "downloaded",
      version: info?.version,
    });
  });

  autoUpdater.on("error", (err) => {
    if (silentBackgroundCheck) {
      silentBackgroundCheck = false;
      return;
    }
    if (suppressDownloadError) {
      return;
    }
    sendStatus({
      status: "error",
      error: err instanceof Error ? err.message : String(err),
    });
  });

  ipcMain.handle("updater:get-version", () => app.getVersion());
  ipcMain.handle("updater:get-status", () => lastStatus);

  ipcMain.handle("updater:check", async () => {
    silentBackgroundCheck = false;
    if (!app.isPackaged) {
      const msg = "Software updates are only available in the installed desktop (.exe) app.";
      sendStatus({ status: "error", error: msg });
      return { ok: false, error: msg };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { ok: true, version: result?.updateInfo?.version };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sendStatus({ status: "error", error: msg });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("updater:download", async () => {
    silentBackgroundCheck = false;
    if (!app.isPackaged) {
      return { ok: false, error: "Not packaged." };
    }
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      suppressDownloadError = attempt < maxAttempts;
      try {
        sendStatus({ status: "downloading", progress: 0 });
        await autoUpdater.downloadUpdate();
        suppressDownloadError = false;
        return { ok: true };
      } catch (err) {
        suppressDownloadError = false;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.includes("ERR_HTTP2_PROTOCOL_ERROR") ||
          msg.includes("ERR_CONTENT_LENGTH_MISMATCH") ||
          msg.includes("ERR_CONNECTION_RESET") ||
          msg.includes("ERR_CONNECTION_CLOSED") ||
          msg.includes("ERR_INCOMPLETE_CHUNKED_ENCODING") ||
          msg.includes("ECONNRESET") ||
          msg.includes("ETIMEDOUT");
        if (attempt < maxAttempts && isTransient) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        sendStatus({ status: "error", error: msg });
        return { ok: false, error: msg };
      }
    }
    return { ok: false, error: "Update download failed." };
  });

  ipcMain.handle("updater:install", () => {
    autoUpdater.quitAndInstall(false, true);
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupAutoUpdater();
    startDesktopApp().catch((err) => {
      console.error("Failed to start MaleeHouse TaskHub:", err);
      dialog.showErrorBox(
        "MaleeHouse TaskHub — Startup Error",
        err instanceof Error ? err.message : String(err)
      );
      app.quit();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
