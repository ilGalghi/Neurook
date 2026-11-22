import { app as s, protocol as p, BrowserWindow as d, ipcMain as w, shell as f, net as m } from "electron";
import { fileURLToPath as g, pathToFileURL as u } from "node:url";
import n from "node:path";
const r = n.dirname(g(import.meta.url));
process.env.DIST = n.join(r, "../dist");
process.env.VITE_PUBLIC = s.isPackaged ? process.env.DIST : n.join(r, "../public");
let e;
const i = "app";
p.registerSchemesAsPrivileged([
  { scheme: i, privileges: { standard: !0, secure: !0, supportFetchAPI: !0, stream: !0 } }
]);
function v() {
  const t = n.resolve(process.env.DIST || "");
  p.handle(i, (o) => {
    const { pathname: a } = new URL(o.url), l = n.resolve(t, "." + decodeURIComponent(a === "/" ? "/index.html" : a));
    return l.startsWith(t + n.sep) ? m.fetch(u(l).toString()) : new Response("Not found", { status: 404 });
  });
}
const c = process.env.VITE_DEV_SERVER_URL, R = process.env.VITE_PUBLIC || "";
function h() {
  e = new d({
    width: 1280,
    height: 800,
    icon: n.join(R, "logo/web/icon-512.png"),
    webPreferences: {
      // CommonJS preload (see vite.config.ts) exposing a minimal IPC bridge
      preload: n.join(r, "preload.cjs"),
      // Secure defaults: the renderer has no Node.js access.
      contextIsolation: !0,
      nodeIntegration: !1,
      sandbox: !0
    }
  }), e.webContents.on("did-finish-load", () => {
    e?.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), c ? (e.loadURL(c), e.webContents.openDevTools()) : e.loadURL(`${i}://caissa/index.html`), e.webContents.setWindowOpenHandler(({ url: t }) => (/^https?:/.test(t) && f.openExternal(t), { action: "deny" })), e.webContents.on("before-input-event", (t, o) => {
    (o.key === "F12" || o.control && o.shift && o.key === "I") && e?.webContents.toggleDevTools();
  });
}
s.on("window-all-closed", () => {
  process.platform !== "darwin" && s.quit();
});
s.on("activate", () => {
  d.getAllWindows().length === 0 && h();
});
w.on("log", (t, o) => {
  console.log("[Renderer]", o);
});
s.whenReady().then(() => {
  v(), h();
});
