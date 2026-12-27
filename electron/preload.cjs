const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("soundtrackDesktop", {
  isDesktop: true,
  platform: process.platform,
  minimize: () => ipcRenderer.send("window:minimize"),
  toggleMaximize: () => ipcRenderer.send("window:toggle-maximize"),
  close: () => ipcRenderer.send("window:close"),
  quit: () => ipcRenderer.send("app:quit"),
  isMaximized: () => ipcRenderer.invoke("window:is-maximized"),
  onMaximizedChange: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, isMax) => callback(Boolean(isMax));
    ipcRenderer.on("window:maximized-changed", listener);
    return () => ipcRenderer.removeListener("window:maximized-changed", listener);
  },
  syncPlaybackState: (state) => {
    ipcRenderer.send("player:state-sync", state);
  },
  onMediaCommand: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, command) => callback(command);
    ipcRenderer.on("player:media-command", listener);
    return () => ipcRenderer.removeListener("player:media-command", listener);
  },
});
