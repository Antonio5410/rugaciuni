// Logica paginii. Textele rugăciunilor sunt în rugaciuni_data.js (variabila `languages`).

// Rugăciunile, în ordinea în care se spun într-o decadă a rozariului
const prayerTypes = [
  { key: "tatal",  label: "Tatăl nostru" },
  { key: "ave",    label: "Bucură-te, Marie" },
  { key: "marire", label: "Mărire Tatălui" },
  { key: "isuse",  label: "O, Isuse" }
];

const listEl = document.getElementById("language-list");
const searchEl = document.getElementById("search");
const tabsEl = document.getElementById("prayer-tabs");
const nameEl = document.getElementById("language-name");
const counterEl = document.getElementById("language-counter");
const titleEl = document.getElementById("prayer-title");
const prayerEl = document.getElementById("prayer");
const noteEl = document.getElementById("prayer-note");

const audioEl = document.getElementById("audio");
const playBtn = document.getElementById("play");
const playLabel = document.getElementById("play-label");
const playIcon = playBtn.querySelector(".play-icon");
const playSource = document.getElementById("play-source");

let current = 0;          // indexul limbii alese
let currentType = "ave";  // rugăciunea aleasă

document.getElementById("count").textContent = languages.length;

// Textul unei rugăciuni (Bucură-te Marie e salvat ca { title, text })
function getText(lang, key) {
  const value = lang[key];
  if (!value) return null;
  return typeof value === "string" ? value : value.text;
}

// Titlul: pentru „Bucură-te Marie” avem titlul original, altfel luăm începutul rugăciunii
function getTitle(lang, key, text) {
  if (key === "ave") return lang.ave.title;
  if (lang.name === "Română") return prayerTypes.find(p => p.key === key).label;
  const first = text.replace(/^[–-]\s*/, "").split(/[,，、،:;.!。\n]/)[0].trim();
  return first.length > 40 ? first.slice(0, 40).trim() + "…" : first;
}

// Filele cu cele 4 rugăciuni
function renderTabs() {
  const lang = languages[current];
  tabsEl.innerHTML = "";
  prayerTypes.forEach(p => {
    const btn = document.createElement("button");
    btn.className = "tab" + (p.key === currentType ? " active" : "") + (getText(lang, p.key) ? "" : " missing");
    btn.textContent = p.label;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", p.key === currentType);
    btn.addEventListener("click", () => {
      currentType = p.key;
      showPrayer(current);
    });
    tabsEl.appendChild(btn);
  });
}

// Butoanele cu limbile
function renderList(filter = "") {
  const query = filter.trim().toLowerCase();
  listEl.innerHTML = "";

  languages.forEach((lang, i) => {
    if (query && !lang.name.toLowerCase().includes(query) && !lang.ave.title.toLowerCase().includes(query)) {
      return;
    }
    const available = prayerTypes.filter(p => getText(lang, p.key)).length;
    const btn = document.createElement("button");
    btn.className = "lang-btn" + (i === current ? " active" : "");
    btn.innerHTML = `<span class="ro"></span><span class="native"></span><span class="dots"></span>`;
    btn.querySelector(".ro").textContent = lang.name;
    btn.querySelector(".native").textContent = lang.ave.title;
    btn.querySelector(".dots").innerHTML = prayerTypes
      .map(p => `<i class="${getText(lang, p.key) ? "on" : ""}"></i>`).join("");
    btn.title = `${available} din ${prayerTypes.length} rugăciuni disponibile`;
    btn.addEventListener("click", () => showPrayer(i));
    listEl.appendChild(btn);
  });

  if (!listEl.children.length) {
    listEl.innerHTML = `<p class="empty">Nicio limbă găsită.</p>`;
  }
}

// Afișează rugăciunea aleasă în limba cu indexul dat
function showPrayer(i) {
  current = (i + languages.length) % languages.length;
  const lang = languages[current];
  const text = getText(lang, currentType);
  const label = prayerTypes.find(p => p.key === currentType).label;

  nameEl.textContent = lang.name;
  counterEl.textContent = `${current + 1} / ${languages.length}`;

  const dir = lang.rtl && text ? "rtl" : "ltr";
  titleEl.dir = dir;
  prayerEl.dir = dir;

  if (text) {
    titleEl.textContent = getTitle(lang, currentType, text);
    prayerEl.textContent = text;
    prayerEl.classList.remove("unavailable");
  } else {
    titleEl.textContent = label;
    prayerEl.textContent = `Încă nu avem un text verificat pentru „${label}” în această limbă.`;
    prayerEl.classList.add("unavailable");
  }

  const note = currentType === "isuse" ? lang.isuseNote : "";
  noteEl.textContent = note || "";
  noteEl.hidden = !note;

  // repornește animația
  [titleEl, prayerEl].forEach(el => {
    el.classList.remove("fade");
    void el.offsetWidth;
    el.classList.add("fade");
  });

  stopAudio();
  updatePlayer();
  renderTabs();
  renderList(searchEl.value);
}

// ---------- Redare audio ----------
// 1) înregistrare reală (fișier din folderul audio/ sau inclus în pagina pentru telefon)
// 2) altfel, vocea sintetică a dispozitivului (merge și fără internet, dacă dispozitivul are vocea instalată)

const blobCache = {};

// În versiunea pentru telefon, înregistrările sunt incluse în pagină (window.AUDIO_DATA)
function audioUrl(path) {
  const data = window.AUDIO_DATA && window.AUDIO_DATA[path];
  if (!data) return path;
  if (!blobCache[path]) {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    blobCache[path] = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  }
  return blobCache[path];
}

function findVoice(lang) {
  if (!lang || !("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return "default"; // unele telefoane nu listează vocile, dar pot vorbi
  const norm = v => v.lang.replace("_", "-").toLowerCase();
  const code = lang.toLowerCase();
  const base = code.split("-")[0];
  return voices.find(v => norm(v) === code) || voices.find(v => norm(v).split("-")[0] === base) || null;
}

function currentSource() {
  const lang = languages[current];
  const text = getText(lang, currentType);
  if (!text) return null;
  const rec = lang.audio && lang.audio[currentType];
  if (rec) return { type: "rec", path: rec };
  const voice = findVoice(lang.tts);
  if (voice) return { type: "tts", voice, lang: lang.tts, text: text.replace(/[–*]/g, "") };
  return { type: "none" };
}

function setPlaying(on) {
  playBtn.classList.toggle("playing", on);
  playIcon.textContent = on ? "■" : "▶";
  playLabel.textContent = on ? "Oprește" : "Ascultă";
}

function updatePlayer() {
  const src = currentSource();
  setPlaying(false);
  if (!src) {
    playBtn.disabled = true;
    playSource.textContent = "";
  } else if (src.type === "rec") {
    playBtn.disabled = false;
    playSource.textContent = "Înregistrare cu vorbitor nativ";
  } else if (src.type === "tts") {
    playBtn.disabled = false;
    playSource.textContent = "Voce sintetică a dispozitivului";
  } else {
    playBtn.disabled = true;
    playSource.textContent = "Nu există înregistrare, iar dispozitivul nu are o voce pentru această limbă.";
  }
}

function stopAudio() {
  audioEl.pause();
  audioEl.currentTime = 0;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  setPlaying(false);
}

function isPlaying() {
  return playBtn.classList.contains("playing");
}

playBtn.addEventListener("click", () => {
  if (isPlaying()) {
    stopAudio();
    return;
  }
  const src = currentSource();
  if (!src || src.type === "none") return;

  if (src.type === "rec") {
    audioEl.src = audioUrl(src.path);
    audioEl.play().then(() => setPlaying(true)).catch(() => {
      setPlaying(false);
      playSource.textContent = "Înregistrarea nu a putut fi pornită.";
    });
  } else {
    const u = new SpeechSynthesisUtterance(src.text);
    u.lang = src.lang;
    if (src.voice !== "default") u.voice = src.voice;
    u.rate = 0.9;
    u.onend = u.onerror = () => setPlaying(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setPlaying(true);
  }
});

audioEl.addEventListener("ended", () => setPlaying(false));

// Lista de voci se încarcă uneori cu întârziere
if ("speechSynthesis" in window) {
  speechSynthesis.addEventListener("voiceschanged", () => {
    if (!isPlaying()) updatePlayer();
  });
}

document.getElementById("prev").addEventListener("click", () => showPrayer(current - 1));
document.getElementById("next").addEventListener("click", () => showPrayer(current + 1));
document.getElementById("random").addEventListener("click", () => {
  let r;
  do { r = Math.floor(Math.random() * languages.length); } while (r === current && languages.length > 1);
  showPrayer(r);
});

searchEl.addEventListener("input", () => renderList(searchEl.value));

// Navigare cu tastatura: ← → schimbă limba, 1–4 schimbă rugăciunea
document.addEventListener("keydown", e => {
  if (e.target === searchEl) return;
  if (e.key === "ArrowRight") showPrayer(current + 1);
  if (e.key === "ArrowLeft") showPrayer(current - 1);
  const n = Number(e.key);
  if (n >= 1 && n <= prayerTypes.length) {
    currentType = prayerTypes[n - 1].key;
    showPrayer(current);
  }
});

showPrayer(languages.findIndex(l => l.name === "Română"));
