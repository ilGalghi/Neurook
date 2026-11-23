import { app, BrowserWindow, ipcMain, net, protocol, shell } from 'electron'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The built directory structure
//
// ├─┬─ dist
// │ ├─ index.html
// │ ├─ assets
// │ └─ ...
// ├─┬─ dist-electron
// │ ├─ main.js
// │ └─ preload.js
//
process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(__dirname, '../public')

let win: BrowserWindow | null

// Production builds are served from a privileged custom scheme instead of file://,
// so fetch(), Web Workers and WebAssembly (Stockfish, sounds) work with web security on.
const APP_SCHEME = 'app'
protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
])

function registerAppProtocol() {
    const root = path.resolve(process.env.DIST || '')
    protocol.handle(APP_SCHEME, (request) => {
        const { pathname } = new URL(request.url)
        const filePath = path.resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname))
        // Never serve files outside dist/
        if (!filePath.startsWith(root + path.sep)) {
            return new Response('Not found', { status: 404 })
        }
        return net.fetch(pathToFileURL(filePath).toString())
    })
}

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

const publicDir: string = process.env.VITE_PUBLIC || ''

function createWindow() {
    win = new BrowserWindow({
        width: 1280,
        height: 800,
        // Smallest size the layout is designed for (a small phone in portrait)
        minWidth: 360,
        minHeight: 600,
        icon: path.join(publicDir, 'logo/web/icon-512.png'),
        webPreferences: {
            // CommonJS preload (see vite.config.ts) exposing a minimal IPC bridge
            preload: path.join(__dirname, 'preload.cjs'),
            // Secure defaults: the renderer has no Node.js access.
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    })

    // Test active push message to Renderer-process.
    win.webContents.on('did-finish-load', () => {
        win?.webContents.send('main-process-message', (new Date).toLocaleString())
    })

    if (VITE_DEV_SERVER_URL) {
        win.loadURL(VITE_DEV_SERVER_URL)
        // Open DevTools in development
        win.webContents.openDevTools()
    } else {
        // win.loadFile('dist/index.html')
        // Host kept from the old app name: it is the localStorage origin (saved games, profile).
        win.loadURL(`${APP_SCHEME}://caissa/index.html`)
    }

    // External links (API key guide, GitHub…) open in the system browser, mailto: in the mail app.
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (/^(https?|mailto):/.test(url)) shell.openExternal(url)
        return { action: 'deny' }
    })

    // Add keyboard shortcut for DevTools
    win.webContents.on('before-input-event', (event, input) => {
        if (input.key === 'F12' || (input.control && input.shift && input.key === 'I')) {
            win?.webContents.toggleDevTools()
        }
    })
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

app.on('activate', () => {
    // On OS X it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
    }
})

// Log handler
ipcMain.on('log', (_event, arg) => {
    console.log('[Renderer]', arg)
})

app.whenReady().then(() => {
    registerAppProtocol()
    createWindow()
})
