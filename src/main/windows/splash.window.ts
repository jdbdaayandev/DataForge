import { app, BrowserWindow } from 'electron'

function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char] ?? char)
}

function renderSplash(): string {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>DataForge Studio</title>
<style>
*{box-sizing:border-box}body{margin:0;font:13px 'Segoe UI',sans-serif;color:#e2e8f0;background:#080e1c;overflow:hidden;user-select:none}
.scene{position:relative;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;isolation:isolate;background:radial-gradient(ellipse at 10% 10%,#193b76 0,transparent 58%),radial-gradient(ellipse at 100% 95%,#35205e 0,transparent 52%),linear-gradient(135deg,#080e1c,#101d35,#080e1c)}
.scene:before{content:'';position:absolute;inset:0;z-index:-1;background-image:linear-gradient(#7195d012 1px,transparent 1px),linear-gradient(90deg,#7195d012 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(90deg,#000,transparent 50%,#000)}
.aurora{position:absolute;inset:-30%;z-index:-1;background:radial-gradient(ellipse at 20% 40%,#2563eb35,transparent 45%),radial-gradient(ellipse at 80% 60%,#7048e830,transparent 40%);animation:drift 9s ease-in-out infinite alternate}
@keyframes drift{to{transform:translate(5%,-4%) rotate(8deg)}}
.schema{position:absolute;inset:0;width:100%;height:100%;z-index:-1;opacity:.27}
.logo{width:72px;height:72px;border-radius:19px;display:grid;place-items:center;background:linear-gradient(135deg,#60a5fa,#1d4ed8);border:1px solid #93c5fd80;box-shadow:0 0 40px #2563eb70;animation:glow 3s ease-in-out infinite alternate}
@keyframes glow{to{box-shadow:0 0 58px #2563ebaa}}
h1{font-size:32px;letter-spacing:-1px;margin:17px 0 5px;color:#f8fafc}.subtitle{font-size:11px;letter-spacing:1.6px;color:#94a3b8;text-transform:uppercase}
.track{width:330px;max-width:80%;height:4px;border-radius:8px;background:#29374e;overflow:hidden;margin-top:35px}.track:after{content:'';display:block;width:38%;height:100%;border-radius:8px;background:linear-gradient(90deg,#2563eb,#67e8f9);animation:progress 1.6s ease-in-out infinite}
@keyframes progress{from{transform:translateX(-105%)}to{transform:translateX(270%)}}
.status{margin-top:12px;color:#94a3b8;font-size:11px}.info{position:relative;margin-top:24px;width:370px;max-width:85%;height:60px;border:1px solid #94b9ff20;background:#94b9ff0b;border-radius:9px;text-align:center;overflow:hidden}.tip{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:5px;opacity:0;animation:tips 12s infinite}.tip:nth-child(2){animation-delay:4s}.tip:nth-child(3){animation-delay:8s}.tip strong{font-weight:500;color:#cbd5e1}.tip span{font-size:11px;color:#94a3b8}@keyframes tips{0%,29%{opacity:1}33%,100%{opacity:0}}
footer{position:absolute;bottom:0;left:25px;right:25px;border-top:1px solid #94a3b826;display:flex;justify-content:space-between;padding:14px 0;color:#8495af;font-size:11px}.content{display:flex;flex-direction:column;align-items:center;margin-bottom:32px;width:100%}
@media(prefers-reduced-motion:reduce){.aurora,.logo,.track:after,.tip{animation:none}.tip:first-child{opacity:1}.track:after{transform:translateX(80%)}}
</style></head><body><main class="scene"><div class="aurora"></div>
<svg class="schema" viewBox="0 0 680 420" aria-hidden="true" fill="none" stroke="#6098ef"><path d="M0 290H75L115 250H165V195H210M0 310H95L135 270H185M680 150H590L550 190H510V235H465M680 170H610L570 210H540"/><rect x="35" y="112" width="105" height="75" rx="7"/><path d="M35 134H140M47 148H105M47 160H119M47 172H90"/><rect x="548" y="260" width="100" height="68" rx="7"/><path d="M548 280H648M560 292H624M560 304H635M560 316H605"/><g opacity=".4"><circle cx="660" cy="85" r="130"/><circle cx="660" cy="85" r="170"/><circle cx="660" cy="85" r="210"/></g></svg>
<div class="content"><div class="logo"><svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="white" stroke-width="2.5"><ellipse cx="24" cy="10" rx="17" ry="7"/><path d="M7 10V36C7 46 41 46 41 36V10M7 23C7 33 41 33 41 23"/></svg></div>
<h1>DataForge Studio</h1><div class="subtitle">Professional Database Management</div><div class="track" role="progressbar" aria-label="Application startup"></div><div class="status">Starting DataForge Studio...</div>
<div class="info"><div class="tip"><strong>Your databases. One powerful workspace.</strong><span>Connect · Explore · Query · Manage</span></div><div class="tip"><strong>Smart data exploration</strong><span>Browse, sort and filter your records.</span></div><div class="tip"><strong>Personalized workspace</strong><span>Customize column layouts to suit your workflow.</span></div></div></div>
<footer><span>© 2027 JDBDaayan</span><span>v${escapeHtml(app.getVersion())}</span></footer></main></body></html>`
}

export function createSplashWindow(): BrowserWindow {
    const splash = new BrowserWindow({
        width: 680, height: 420, useContentSize: true,
        center: true, frame: false, resizable: false,
        maximizable: false, minimizable: false, show: false,
        skipTaskbar: true, backgroundColor: '#080e1c',
        webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
    })
    splash.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    splash.webContents.on('will-navigate', event => event.preventDefault())
    splash.once('ready-to-show', () => {
        if (!splash.isDestroyed()) splash.show()
    })
    void splash.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(renderSplash())}`)
        .catch(error => {
            console.error('Splash failed to load:', error)
            if (!splash.isDestroyed()) splash.destroy()
        })
    return splash
}
