/* AnimaSipar · Siparaloka floating assistant */
(() => {
  "use strict";
  if (window.__ANIMASIPAR_SIPARALOKA_WIDGET__) return;
  window.__ANIMASIPAR_SIPARALOKA_WIDGET__ = true;

  const root = document.createElement("div");
  root.id = "animasipar-siparaloka-widget";
  root.innerHTML = '<section class="asw-panel" id="asw-panel" aria-label="Tanya AI" aria-hidden="true"><iframe id="asw-frame" title="Tanya AI · Siparaloka" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></section><button class="asw-launch" id="asw-launch" type="button" aria-expanded="false" aria-controls="asw-panel" aria-label="Tanya AI"><img src="/animasipar-logo.svg?v=4" alt="" width="32" height="32"><span>Tanya AI</span></button>';
  const css = document.createElement("style");
  css.textContent = [
    "#animasipar-siparaloka-widget{--asw-bg:var(--panel,#fffaf8);--asw-ink:var(--ink,#281d20);--asw-line:var(--line,#e7d8d4);--asw-red:var(--red,#812b3f);--asw-shadow:0 18px 56px rgba(35,16,23,.22);position:fixed;right:22px;bottom:22px;z-index:100500;font-family:Inter,ui-sans-serif,system-ui,sans-serif}",
    "html[data-theme=dark] #animasipar-siparaloka-widget{--asw-bg:#251c1e;--asw-ink:#f5ebea;--asw-line:#49363a;--asw-red:#b34d5e;--asw-shadow:0 18px 56px rgba(0,0,0,.48)}",
    "#animasipar-siparaloka-widget *{box-sizing:border-box}",
    "#animasipar-siparaloka-widget .asw-launch{display:flex;align-items:center;justify-content:flex-start;gap:0;overflow:hidden;width:62px;height:62px;padding:0 14px;border:1px solid var(--asw-line);border-radius:999px;background:var(--asw-bg);color:var(--asw-ink);box-shadow:var(--asw-shadow);cursor:pointer;transition:width .38s cubic-bezier(.2,.85,.25,1.2),transform .28s ease,background .22s,border-color .22s;-webkit-tap-highlight-color:transparent}",
    "#animasipar-siparaloka-widget .asw-launch:hover,#animasipar-siparaloka-widget .asw-launch:focus-visible{width:154px;transform:translateY(-2px);outline:none}",
    "#animasipar-siparaloka-widget .asw-launch img{display:block;flex:0 0 32px;width:32px;height:32px;object-fit:contain;transition:transform .42s cubic-bezier(.2,.9,.25,1.3)}",
    "#animasipar-siparaloka-widget .asw-launch:hover img,#animasipar-siparaloka-widget .asw-launch:focus-visible img{transform:translateX(-2px) rotate(-7deg) scale(.96)}",
    "#animasipar-siparaloka-widget .asw-launch span{display:block;flex:0 0 auto;max-width:0;margin-left:0;opacity:0;overflow:hidden;white-space:nowrap;font-size:13px;font-weight:850;letter-spacing:-.1px;transform:translateX(8px);transition:max-width .34s ease,margin-left .34s ease,opacity .22s ease,transform .34s ease}",
    "#animasipar-siparaloka-widget .asw-launch:hover span,#animasipar-siparaloka-widget .asw-launch:focus-visible span{max-width:88px;margin-left:7px;opacity:1;transform:translateX(0)}",
    "#animasipar-siparaloka-widget .asw-panel{position:absolute;right:0;bottom:76px;width:min(400px,calc(100vw - 28px));height:min(60vh,620px);min-height:min(60vh,360px);overflow:hidden;border:1px solid var(--asw-line);border-radius:20px;background:var(--asw-bg);box-shadow:var(--asw-shadow);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(20px) scale(.92);transform-origin:bottom right;transition:opacity .22s ease,visibility .22s ease,transform .46s cubic-bezier(.18,1.28,.34,1)}",
    "#animasipar-siparaloka-widget .asw-panel.is-open{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0) scale(1)}",
    "#animasipar-siparaloka-widget iframe{display:block;width:100%;height:100%;border:0;background:var(--asw-bg)}",
    "#animasipar-siparaloka-widget .asw-launch:active{transform:scale(.96)}",
    "#animasipar-siparaloka-widget .asw-launch:focus-visible{outline:3px solid color-mix(in srgb,var(--asw-red) 55%,transparent);outline-offset:4px}",
    "@media(max-width:600px){#animasipar-siparaloka-widget{right:12px;bottom:calc(82px + env(safe-area-inset-bottom,0px))}#animasipar-siparaloka-widget .asw-panel{right:0;bottom:72px;width:calc(100vw - 24px);height:min(64dvh,600px);min-height:min(44dvh,320px);border-radius:17px}#animasipar-siparaloka-widget .asw-launch{width:58px;height:58px;padding:0 12px}#animasipar-siparaloka-widget .asw-launch:hover,#animasipar-siparaloka-widget .asw-launch:focus-visible{width:150px}}",
    "@media(prefers-reduced-motion:reduce){#animasipar-siparaloka-widget *{transition:none!important;animation:none!important}}"
  ].join("\n");
  document.head.append(css);
  document.body.append(root);

  const panel = root.querySelector("#asw-panel");
  const launch = root.querySelector("#asw-launch");
  const frame = root.querySelector("#asw-frame");
  let opened = false;
  let loaded = false;

  const theme = () => document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  const sendTheme = () => {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "animasipar-theme", theme: theme() }, location.origin);
  };
  const ensureFrame = () => {
    if (loaded) return;
    loaded = true;
    frame.addEventListener("load", sendTheme);
    frame.src = "/ai.html?embed=1";
  };
  const setOpen = value => {
    opened = Boolean(value);
    panel.classList.toggle("is-open", opened);
    panel.setAttribute("aria-hidden", opened ? "false" : "true");
    launch.setAttribute("aria-expanded", opened ? "true" : "false");
    launch.setAttribute("aria-label", opened ? "Tutup Tanya AI" : "Tanya AI");
    if (opened) { ensureFrame(); sendTheme(); }
    else launch.focus({ preventScroll: true });
  };

  launch.addEventListener("click", () => setOpen(!opened));
  window.addEventListener("keydown", event => { if (event.key === "Escape" && opened) setOpen(false); });
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === "asipar-chat-close") setOpen(false);
  });
  const observer = new MutationObserver(sendTheme);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
