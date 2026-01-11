import { app as t, BrowserWindow as r, ipcMain as c } from "electron";
import { fileURLToPath as d } from "node:url";
import n from "node:path";
const i = n.dirname(d(import.meta.url));
process.env.DIST = n.join(i, "../dist");
process.env.VITE_PUBLIC = t.isPackaged ? process.env.DIST : n.join(i, "../public");
let e;
const s = process.env.VITE_DEV_SERVER_URL, p = process.env.VITE_PUBLIC || "";
function l() {
  e = new r({
    width: 1280,
    height: 800,
    icon: n.join(p, "logo/web/icon-512.png"),
    webPreferences: {
      preload: n.join(i, "preload.js"),
      nodeIntegration: !0,
      contextIsolation: !1,
      webSecurity: !1
    }
  }), e.webContents.on("did-finish-load", () => {
    e?.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), s ? (e.loadURL(s), e.webContents.openDevTools()) : e.loadFile(n.join(process.env.DIST || "", "index.html")), e.webContents.on("before-input-event", (a, o) => {
    (o.key === "F12" || o.control && o.shift && o.key === "I") && e?.webContents.toggleDevTools();
  });
}
t.on("window-all-closed", () => {
  process.platform !== "darwin" && t.quit();
});
t.on("activate", () => {
  r.getAllWindows().length === 0 && l();
});
c.on("log", (a, o) => {
  console.log("[Renderer]", o);
});
t.whenReady().then(l);
