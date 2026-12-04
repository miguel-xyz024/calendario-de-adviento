const $ = id => document.getElementById(id);
const dateOrder = [15,1,7,17,2,8,9,20,22,10,18,4,14,24,11,5,12,21,16,13,23,19,3,6];
const wideDays = [5,6,8,10,15];
const tallDays = [12,14,17,22];
const lock = artwork('<rect x="4" y="8" width="8" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 8V6a2 2 0 0 1 4 0v2" fill="none" stroke="currentColor" stroke-width="1.3"/>', "0 0 16 16");
const shipped = Boolean(window.calendarioPersonalizado);
let custom = window.calendarioPersonalizado || {portada: {...portadaData}, dias: {}};
const progressKey = shipped ? "adviento-v1-" + custom.edicion : "adviento-v1";
const hintLimit = 4;
const emptyProgress = () => ({opened: [], hints: 0});
let progress = emptyProgress();
try {
  const saved = JSON.parse(localStorage.getItem(progressKey));
  if (Array.isArray(saved?.opened) && Number.isInteger(saved.hints)) {
    progress = {
      opened: [...new Set(saved.opened.filter(day => Number.isInteger(day) && day >= 1 && day <= 24))],
      hints: Math.max(0, Math.min(hintLimit, saved.hints))
    };
  }
} catch {}
const testProgress = emptyProgress();
let preview = false;
let active;
let toastTimer;

function progressNow() { return preview ? testProgress : progress; }
function gift(day) { return custom.dias[day] || calendarioData[day - 1]; }
function availableDay(now = new Date()) {
  const year = Number(custom.portada.anio || portadaData.anio);
  if (now >= new Date(year, 11, 24)) return 24;
  if (now < new Date(year, 11, 1)) return 0;
  return now.getDate();
}
function dayText(day) { return String(day).padStart(2, "0"); }

function drawCover() {
  const cover = custom.portada;
  $("mainTitle").textContent = cover.titulo;
  $("heroEmojis").textContent = cover.emojis;
  $("subtitle").textContent = cover.subtitulo;
  $("dedication").textContent = cover.dedicatoria;
  $("signature").textContent = cover.firma;
  document.title = "Para " + cover.titulo + " · Calendario de Adviento";
  renderCalendar();
}

const calendarButtons = new Map();
function renderCalendar() {
  const current = progressNow();
  const until = availableDay();
  $("openStat").textContent = "Abiertos: " + current.opened.length + "/24";
  $("hintStat").textContent = "🔑 Pistas: " + current.hints + "/4";
  $("hintStat").title = "Pistas usadas · " + (hintLimit - current.hints) + " disponibles";
  $("availability").textContent = preview ? "Vista previa · 24 disponibles" : until === 0
    ? "Desde el 1 de diciembre de " + custom.portada.anio
    : until === 24 ? "24 regalos disponibles" : "Disponibles hasta el día " + dayText(until);

  for (const day of dateOrder) {
    const item = gift(day);
    const open = current.opened.includes(day);
    const unlocked = open || preview || day <= until;
    const button = calendarButtons.get(day);
    button.className = ["gift", day === 24 ? "gold finale" : item.colorTarjeta,
      wideDays.includes(day) ? "wide" : "", tallDays.includes(day) ? "tall" : ""].filter(Boolean).join(" ");
    button.dataset.state = open ? "open" : unlocked ? "ready" : "locked";
    const state = button.querySelector(".gift-state");
    if (open) state.textContent = "✓";
    else if (unlocked) state.textContent = "✦";
    else state.innerHTML = lock;
    button.setAttribute("aria-label", "Día " + day + ", " + (open ? "abierto" : unlocked ? "disponible" : "bloqueado"));
  }
}

function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  toastTimer = setTimeout(() => { $("toast").textContent = ""; }, 4200);
}

function saveProgress() {
  if (!preview) {
    try { localStorage.setItem(progressKey, JSON.stringify(progress)); }
    catch { toast("El navegador no pudo guardar el progreso."); }
  }
  renderCalendar();
}

function openGift(day) {
  if (!preview && day > availableDay() && !progress.opened.includes(day)) {
    toast("Podrás abrirlo el " + day + " de diciembre.");
    return;
  }
  active?.controller.abort();
  const item = gift(day);
  const controller = new AbortController();
  const run = { item, controller, finished: progressNow().opened.includes(day) };
  active = run;
  $("dayNumber").textContent = day;
  $("dayTitle").textContent = "Día " + day + ": " + item.titulo;
  $("dayType").textContent = GAME_TYPES[item.tipoMinijuego];
  $("dayMessage").textContent = item.mensaje;
  $("hintMessage").textContent = "";
  $("gameArea").replaceChildren();
  $("dayActions").hidden = run.finished;
  $("hintButton").disabled = progressNow().hints >= hintLimit;
  if ($("hintButton").disabled) $("hintMessage").textContent = "Ya usaste las cuatro pistas.";
  if (run.finished) showReward(run, false);
  else run.hint = GAME_ENGINES[item.tipoMinijuego]({
    area: $("gameArea"), photo: item.urlFoto, extra: item.datosExtraJuego,
    signal: controller.signal,
    complete() {
      if (active !== run || run.finished || controller.signal.aborted) return;
      run.finished = true;
      progressNow().opened.push(day);
      saveProgress();
      showReward(run, true);
    }
  });
  $("dayDialog").showModal();
}

function showReward(run, celebrate) {
  const area = $("gameArea");
  const item = run.item;
  const photo = photoElement(item.urlFoto, "reward-photo", "Recuerdo del día " + item.dia);
  $("dayActions").hidden = true;
  const title = element("h3", "", "¡Sorpresa abierta!");
  title.tabIndex = -1;
  area.replaceChildren(title, photo);
  if (item.urlFoto) {
    const download = gameButton("Guardar recuerdo", "primary", async () => {
      try {
        const response = await fetch(item.urlFoto);
        if (!response.ok) throw Error("Foto no disponible");
        const blob = await response.blob();
        saveBlob(blob, "recuerdo-dia-" + dayText(item.dia) + "." + (imageExtension(blob.type) || "jpg"));
      } catch {
        window.open(item.urlFoto, "_blank", "noopener,noreferrer");
      }
    });
    download.hidden = true;
    photo.addEventListener("load", () => { download.hidden = false; }, {once: true});
    if (photo.complete && photo.naturalWidth) download.hidden = false;
    area.append(download);
  }
  if (!celebrate) return;
  title.focus({preventScroll: true});
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const confetti = element("div", "confetti");
  confetti.setAttribute("aria-hidden", "true");
  const hues = ["#ddb45b", "#a54841", "#638a67", "#f8ebc9"];
  for (let index = 0; index < 32; index++) {
    const particle = element("span", "", index % 3 === 0 ? "♥" : "✦");
    particle.style.left = Math.random() * 100 + "%";
    particle.style.setProperty("--time", (1.2 + Math.random() * 1.4) + "s");
    particle.style.setProperty("--drift", (Math.random() * 145 - 72) + "px");
    particle.style.setProperty("--festive", hues[index % hues.length]);
    confetti.append(particle);
  }
  $("dayDialog").append(confetti);
  setTimeout(() => confetti.remove(), 2850);
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = element("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function imageExtension(type) {
  return {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif"}[type];
}

for (const node of document.querySelectorAll(".hero-spray")) node.innerHTML = artwork(heroSpray);
for (const day of dateOrder) {
  const button = gameButton("", "gift", () => openGift(day));
  button.dataset.day = day;
  button.style.gridArea = "d" + dayText(day);
  button.append(element("span", "gift-num", dayText(day)));
  const state = element("span", "gift-state");
  state.setAttribute("aria-hidden", "true");
  button.append(state);
  if (art[day]) {
    const mark = element("span", "gift-art");
    mark.innerHTML = artwork(art[day]);
    button.append(mark);
  }
  calendarButtons.set(day, button);
  $("calendar").append(button);
}

for (const closer of document.querySelectorAll("[data-close]")) {
  closer.addEventListener("click", () => closer.closest("dialog").close());
}
$("dayDialog").addEventListener("close", () => {
  if ($("dayDialog").open) return;
  active?.controller.abort();
  active = undefined;
  $("dayDialog").querySelector(".confetti")?.remove();
});
$("hintButton").addEventListener("click", () => {
  if (!active?.hint || active.finished || progressNow().hints >= hintLimit) return;
  progressNow().hints++;
  saveProgress();
  const message = active.hint();
  const remaining = hintLimit - progressNow().hints;
  $("hintMessage").textContent = message + " " + remaining + (remaining === 1 ? " pista restante." : " pistas restantes.");
  $("hintButton").disabled = remaining === 0;
});
$("previewButton").hidden = shipped;
$("editButton").hidden = shipped;
$("previewButton").addEventListener("click", event => {
  preview = !preview;
  event.currentTarget.setAttribute("aria-pressed", String(preview));
  event.currentTarget.textContent = preview ? "Salir de vista previa" : "Modo vista previa";
  renderCalendar();
  toast(preview ? "Todos los regalos listos para probar." : "Volviste al calendario por fecha.");
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) renderCalendar(); });
setInterval(renderCalendar, 30000);

drawCover();
if (!shipped) setupEditor().catch(() => toast("No pudimos abrir la copia local de tu personalización."));

let installPrompt;
const installButton = $("installButton");
if (shipped && !matchMedia("(display-mode: standalone)").matches && !navigator.standalone) installButton.hidden = false;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener("appinstalled", () => { installButton.hidden = true; });
installButton.addEventListener("click", async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    await prompt.prompt();
  } else if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    toast("En Safari toca Compartir y luego Añadir a pantalla de inicio.");
  } else {
    toast("Abre el menú de tu navegador y elige Instalar aplicación o Añadir a pantalla de inicio.");
  }
});
if ("serviceWorker" in navigator && /https?:/.test(location.protocol)) {
  navigator.serviceWorker.register("sw.js").catch(error => console.warn("Modo sin conexión:", error.message));
}
