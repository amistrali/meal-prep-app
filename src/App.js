import { useState, useCallback, useEffect, useRef } from "react";
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, onSnapshot } from "firebase/firestore";

// ── FIREBASE CONFIG ────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FB_API_KEY || "AIzaSyD9CxZxjoOJp89DJSdFF2H-73oeKtRqq7M",
  authDomain: process.env.REACT_APP_FB_AUTH_DOMAIN || "meal-prep-studio.firebaseapp.com",
  projectId: process.env.REACT_APP_FB_PROJECT_ID || "meal-prep-studio",
  storageBucket: "meal-prep-studio.firebasestorage.app",
  messagingSenderId: "439901909097",
  appId: process.env.REACT_APP_FB_APP_ID || "1:439901909097:web:dd624037ebeb164c05b2f8"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const googleProvider = new GoogleAuthProvider();


const COLORS = ["#D4A96A","#7BAF8E","#5B8DB8","#C4855A","#8FA656","#A67BAF","#AF7B8A","#6AA8AF"];
const EMOJIS = ["🥗","🍝","🌾","🐟","🌯","🥙","🍱","🥘","🫕","🍛","🥦","🫙"];
const DAYS = ["Lunedì","Martedì","Mercoledì","Giovedì","Venerdì"];

const FALLBACK_MEALS = [
  { name:"Bowl di Farro con Pollo", kcal:480, prep:25, servings:1, tags:["proteico","cereali"], imageQuery:"farro bowl chicken grilled vegetables healthy", recipeUrl:"https://www.giallozafferano.it/ricette/farro.html", videoQuery:"bowl di farro con pollo ricetta", ingredients:[{name:"Farro perlato",qty:80,unit:"g"},{name:"Petto di pollo",qty:120,unit:"g"},{name:"Zucchine",qty:1,unit:"pz"},{name:"Pomodorini",qty:100,unit:"g"},{name:"Olio EVO",qty:1,unit:"cucchiaio"}], steps:["Cuoci il farro 20 min in acqua salata, scola e raffredda.","Taglia il pollo a cubetti, saltalo con olio e timo 8 min.","Grigliale le zucchine 3-4 min per lato.","Assembla il bowl e condisci con olio e limone.","Conserva in contenitore ermetico fino a 3 giorni."] },
  { name:"Quinoa con Ceci e Feta", kcal:420, prep:15, servings:1, tags:["vegetariano","legumi"], imageQuery:"quinoa chickpea feta salad bowl healthy", recipeUrl:"https://www.giallozafferano.it/ricette/quinoa.html", videoQuery:"insalata quinoa ceci feta ricetta", ingredients:[{name:"Quinoa",qty:70,unit:"g"},{name:"Ceci cotti",qty:150,unit:"g"},{name:"Feta",qty:50,unit:"g"},{name:"Cetriolo",qty:0.5,unit:"pz"},{name:"Olio EVO",qty:1,unit:"cucchiaio"}], steps:["Cuoci la quinoa in acqua 2:1 per 15 min, raffredda.","Taglia cetriolo e peperone a cubetti.","Mescola tutto con feta sbriciolata.","Condisci con olio e aceto di mele.","Conserva 3-4 giorni in frigo."] },
  { name:"Riso Integrale con Tonno", kcal:450, prep:20, servings:1, tags:["pesce","omega-3"], imageQuery:"brown rice tuna bowl edamame healthy meal prep", recipeUrl:"https://www.giallozafferano.it/ricette/riso-integrale.html", videoQuery:"riso integrale tonno ricetta pranzo", ingredients:[{name:"Riso integrale",qty:80,unit:"g"},{name:"Tonno al naturale",qty:130,unit:"g"},{name:"Edamame",qty:80,unit:"g"},{name:"Mais",qty:50,unit:"g"},{name:"Salsa di soia",qty:1,unit:"cucchiaino"}], steps:["Cuoci il riso integrale 30-35 min.","Cuoci gli edamame 3 min.","Spezzetta il tonno con una forchetta.","Assembla con soia e zenzero.","Cospargi di semi di sesamo."] },
  { name:"Wrap con Hummus e Verdure", kcal:380, prep:10, servings:1, tags:["vegano","veloce"], imageQuery:"wrap hummus vegetables avocado spinach healthy", recipeUrl:"https://www.giallozafferano.it/ricette/wrap.html", videoQuery:"wrap hummus verdure vegano ricetta", ingredients:[{name:"Tortilla integrale",qty:1,unit:"pz"},{name:"Hummus",qty:80,unit:"g"},{name:"Carote",qty:1,unit:"pz"},{name:"Spinaci",qty:40,unit:"g"},{name:"Avocado",qty:0.5,unit:"pz"}], steps:["Stendi l'hummus sulla tortilla.","Aggiungi spinaci, carote grattugiate e avocado.","Spremi il limone sopra.","Arrotola stretto e taglia a metà.","Avvolgi nella pellicola, si conserva 1 giorno."] },
  { name:"Pasta Lenticchie e Pesto Rucola", kcal:510, prep:20, servings:1, tags:["vegetariano","proteico"], imageQuery:"lentil pasta arugula pesto healthy italian", recipeUrl:"https://www.giallozafferano.it/ricette/pasta-lenticchie.html", videoQuery:"pasta lenticchie pesto rucola ricetta", ingredients:[{name:"Pasta di lenticchie",qty:80,unit:"g"},{name:"Rucola",qty:40,unit:"g"},{name:"Parmigiano",qty:20,unit:"g"},{name:"Noci",qty:20,unit:"g"},{name:"Olio EVO",qty:2,unit:"cucchiai"}], steps:["Cuoci la pasta 1 min meno del dovuto.","Frulla rucola, noci, parmigiano e olio.","Condisci la pasta con il pesto.","Aggiungi i ciliegini tagliati.","Conserva 2 giorni in frigo."] },
];

// ── UTILS ──────────────────────────────────────────────────────────────────
function getWeekKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset * 7);
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const wn = Math.ceil(((d - jan4) / 86400000 + jan4.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(wn).padStart(2,"0")}`;
}

function assignVisuals(meals) {
  return meals.map((m, i) => ({ ...m, id: m.id ?? (Date.now() + i + Math.random()), color: COLORS[i % COLORS.length], emoji: EMOJIS[i % EMOJIS.length] }));
}

function buildShoppingList(plan) {
  const totals = {};
  DAYS.forEach(day => {
    const m = plan[day];
    if (!m) return;
    const s = m.servings || 1;
    (m.ingredients || []).forEach(ing => {
      if (!totals[ing.name]) totals[ing.name] = { name: ing.name, qty: 0, unit: ing.unit };
      totals[ing.name].qty += ing.qty * s;
    });
  });
  return Object.values(totals).map(i => ({ ...i, qty: Math.round(i.qty * 10) / 10 }));
}

function diffLists(prev, curr) {
  const pm = Object.fromEntries((prev||[]).map(i => [i.name, i]));
  const cm = Object.fromEntries((curr||[]).map(i => [i.name, i]));
  return {
    added: curr.filter(i => !pm[i.name]),
    removed: (prev||[]).filter(i => !cm[i.name]),
    changed: curr.filter(i => pm[i.name] && pm[i.name].qty !== i.qty).map(i => ({ ...i, prevQty: pm[i.name].qty }))
  };
}

const emptyPlan = () => Object.fromEntries(DAYS.map(d => [d, null]));

// ── FIREBASE SYNC ─────────────────────────────────────────────────────────
// Salva/carica dati per utente su Firestore (sincronizzazione multi-device)
// Fallback su localStorage se non loggato

async function fbSave(uid, data) {
  if (!uid) {
    try { localStorage.setItem("mp-data", JSON.stringify(data)); } catch {}
    return;
  }
  try {
    await setDoc(doc(db, "users", uid, "data", "main"), data, { merge: true });
  } catch (e) {
    console.error("Firebase save error:", e);
  }
}

async function fbLoad(uid) {
  if (!uid) {
    try {
      const v = localStorage.getItem("mp-data");
      return v ? JSON.parse(v) : null;
    } catch { return null; }
  }
  try {
    const snap = await getDoc(doc(db, "users", uid, "data", "main"));
    return snap.exists() ? snap.data() : null;
  } catch (e) {
    console.error("Firebase load error:", e);
    return null;
  }
}

// ── API ────────────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `Sei un nutrizionista esperto in meal prep per pranzi di ufficio.
Genera il numero di ricette che ti chiede l'utente, COMPLETAMENTE DIVERSE tra loro, per i pranzi di una settimana lavorativa.

REGOLE DI VARIETÀ (obbligatorie):
- Ogni ricetta deve avere un INGREDIENTE PROTEICO DIVERSO: es. pollo, tonno, salmone, legumi, uova, tofu, manzo, gamberetti, sgombro, tacchino, ceci, lenticchie, feta, mozzarella...
- Ogni ricetta deve avere una BASE DIVERSA: es. riso integrale, farro, quinoa, pasta integrale, patate dolci, pane integrale, insalata, zucchine, avocado...
- Le cucine devono variare: italiana, mediterranea, asiatica, mediorientale, messicana, nordica...
- Evita assolutamente di ripetere lo stesso ingrediente principale in due ricette diverse
- NON generare sempre bowl, wrap e insalate — varia il formato: zuppe fredde, frittate, tartine, poke, burritos, shakshuka fredda, pasta fredda, couscous, tabbouleh, niçoise, banh mi integrale...

NOMI DEI PIATTI (regola critica):
- Usa il nome con cui il piatto è REALMENTE conosciuto, come lo titolerebbe un canale di cucina italiano: "Parmigiana di melanzane", "Polpette di lenticchie al forno", "Insalata di farro con pollo e zucchine", "Cous cous alla trapanese", "Shakshuka", "Frittata di zucchine al forno".
- VIETATI i nomi inventati in stile marketing ("Bowl Energetico Detox", "Power Quinoa Mix", "Vitality Bowl"): non corrispondono a nessuna ricetta esistente e rendono impossibile trovare un video di preparazione.
- Il nome deve contenere l'ingrediente che caratterizza il piatto, non solo la base. "Pasta al forno" è troppo generico: scrivi "Pasta al forno con ricotta e spinaci".
- A parità di tutto il resto, preferisci piatti classici e diffusi della cucina italiana e mediterranea: sono quelli per cui esiste un buon video di preparazione.

Ogni ricetta: preparabile in anticipo, conservabile 3-4 giorni in frigo, max 30 min di prep, equilibrata (proteine + carboidrati complessi + grassi buoni + verdure), trasportabile in contenitore.
Le ricette devono coprire categorie diverse: almeno una a base di cereali integrali, una di legumi, una di pesce, una di carne magra o uova, una vegana o vegetariana.

IMPORTANTE: Rispondi ESCLUSIVAMENTE con un array JSON valido, nessun testo prima o dopo, nessun markdown.
Ogni elemento:
{"name":"string","kcal":number,"prep":number,"tags":["string"],
"imageQuery":"query in inglese specifica per trovare una foto del piatto finito (es: 'salmon poke bowl avocado rice', 'shakshuka eggs tomato', 'chicken shawarma wrap')",
"recipeUrl":"URL di una ricetta italiana autentica su giallozafferano.it, cucchiaio.it, fattoincasadabenedetta.it — lascia stringa vuota se non sei sicuro al 100%",
"videoQuery":"come cercheresti su YouTube il video di preparazione di QUESTO piatto: nome reale del piatto in italiano seguito da 'ricetta' (es: 'parmigiana di melanzane ricetta')",
"ingredients":[{"name":"string","qty":number,"unit":"string"}],
"steps":[
  "PREPARAZIONE: descrizione dettagliata del passaggio con temperatura, tempi precisi, consistenza attesa, consigli visivi (es. 'rosola il pollo a fuoco medio-alto per 6-7 minuti per lato finché non è dorato e non rilascia più liquido rosa')",
  "ogni step deve essere autonomo e completo, con tutti i dettagli necessari per un cuoco alle prime armi",
  "includi consigli pratici: come capire la cottura giusta, come non sbagliare, varianti possibili",
  "l'ultimo step deve includere come conservare, per quanti giorni e come rigenerare il piatto prima di mangiarlo"
],
"tips":"2-3 consigli del cuoco: varianti, sostituzioni ingredienti, errori comuni da evitare",
"prepNotes":"nota sulla preparazione anticipata: cosa fare la domenica sera e cosa lasciare per il giorno stesso"}
qty è sempre riferito a 1 porzione. Gli steps devono essere almeno 5 e massimo 8, ognuno di almeno 2 righe di testo dettagliato.`;

// Misurato sul prompt reale: una ricetta completa costa poco piu' di 1000 token
// in uscita. Il tetto e' generoso di proposito — si paga l'output effettivo, non
// il tetto, mentre una risposta troncata butta via l'intera chiamata.
function tokensFor(count) {
  return Math.min(16000, 1500 * count + 800);
}

// Categorie assegnate ai singoli blocchi: garantiscono la varieta' per
// costruzione, invece di sperare che una singola risposta si autoregoli.
const CATEGORIE = [
  "a base di pesce o frutti di mare",
  "a base di legumi",
  "a base di carne bianca o uova",
  "vegetariana o vegana",
  "a base di cereali integrali",
  "della tradizione italiana classica",
  "di cucina mediorientale o nordafricana",
  "di cucina asiatica",
  "a base di verdure al forno",
  "un piatto unico freddo da contenitore"
];

// Genera `count` ricette con una chiamata parallela per ricetta.
// Misurato: una ricetta costa ~1400 token e ~30 secondi. Chiederne 8 in una
// volta sfora il tetto dei token e supera i due minuti, e sul telefono il
// browser chiude la connessione prima della risposta. Una richiesta per
// ricetta tiene ogni chiamata corta e lontana dai limiti della funzione, il
// tempo d'attesa e' quello della singola piu' lenta, e una chiamata fallita
// toglie un piatto invece di far cadere l'intera generazione.
// ── PRIMA IL VIDEO, POI LA RICETTA ──────────────────────────────────────────
// Inventare un piatto e poi cercargli un video non funziona: molti piatti
// sensati non hanno un buon video italiano, e si finisce per accettare un
// quasi-simile. Qui si parte da video di ricetta veri e si scrive la ricetta
// di quel video: la corrispondenza non va verificata, e' il punto di partenza.
async function scopriVideo(temi, evita, filtro) {
  try {
    const r = await fetch("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        discover: temi.map((t, i) => ({ key: String(i), theme: t })),
        avoid: evita.slice(0, 60),
        filter: filtro || {}
      })
    });
    if (!r.ok) return [];
    const d = await r.json();
    const out = [];
    temi.forEach((t, i) => {
      (d.discovered?.[String(i)] || []).forEach(v => out.push({ ...v, tema: t }));
    });
    return out;
  } catch { return []; }
}

// ── LE PREFERENZE PRIMA DELLA RICERCA ──────────────────────────────────────
// Scritte in liberta' ("vegetariano", "niente maiale ne' lattosio", "poco
// piccante") non servono a nulla se arrivano a piatto gia' scelto. Qui una
// chiamata piccola le traduce in: quali categorie saltare, quali temi nuovi
// cercare, quali parole vietare nei titoli dei video, cosa aggiungere alla
// ricerca. Costa poche centinaia di token e orienta tutto il resto.
const SYSTEM_FILTRO = `Traduci preferenze alimentari in un filtro di ricerca.
Rispondi ESCLUSIVAMENTE con un array JSON valido di UN solo elemento, senza testo prima o dopo, senza markdown.`;

const FILTRO_VUOTO = { esclusi: [], temiExtra: [], vietate: [], cercate: [] };

async function interpretaPreferenze(prefsStr) {
  if (!prefsStr) return FILTRO_VUOTO;
  const richiesta =
    `Preferenze alimentari dell'utente: "${prefsStr}".\n\n` +
    `Categorie di ricerca disponibili:\n` +
    CATEGORIE.map((c, i) => `${i}: ${c}`).join("\n") + `\n\n` +
    `Rispondi con [{"esclusi":[...],"temiExtra":[...],"vietate":[...],"cercate":[...]}] dove:\n` +
    `- "esclusi": i NUMERI delle categorie incompatibili con le preferenze (array vuoto se nessuna lo e').\n` +
    `- "temiExtra": fino a 4 nuovi temi di ricerca coerenti con le preferenze, scritti nello stesso stile delle categorie (es. "a base di tofu o tempeh"). Array vuoto se le preferenze non suggeriscono nulla di nuovo.\n` +
    `- "vietate": fino a 25 RADICI di parole italiane che non devono comparire nel titolo di un video. Usa la radice comune, non la parola intera: "gamber" (gamberi, gamberetti), "salsicc", "prosciutt", "formagg". Minimo 4 lettere. Solo ingredienti davvero esclusi: se la preferenza non vieta ingredienti (es. "poco piccante", "veloce"), lascia l'array vuoto.\n` +
    `- "cercate": fino a 3 parole da aggiungere alla ricerca YouTube per orientarla (es. "vegetariano", "senza glutine"). Array vuoto se non servono.\n\n` +
    `Sii rigoroso ma non esagerare: vietare troppo lascia l'utente senza ricette.`;
  try {
    const out = await callClaudeAPI(richiesta, 900, SYSTEM_FILTRO);
    const f = Array.isArray(out) ? out[0] : null;
    if (!f) return FILTRO_VUOTO;
    const num = Array.isArray(f.esclusi) ? f.esclusi.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < CATEGORIE.length) : [];
    const txt = (a, n) => (Array.isArray(a) ? a : []).map(x => String(x || "").trim()).filter(Boolean).slice(0, n);
    return {
      esclusi: num,
      temiExtra: txt(f.temiExtra, 4),
      vietate: txt(f.vietate, 25).map(s => s.toLowerCase()).filter(s => s.length >= 4),
      cercate: txt(f.cercate, 3)
    };
  } catch {
    return FILTRO_VUOTO;   // se la traduzione fallisce si procede, non si blocca tutto
  }
}

// Dal video alla ricetta: il titolo e la descrizione dicono che piatto e',
// Claude scrive la ricetta di QUEL piatto per una porzione.
async function ricettaDalVideo(video, prefsStr, likedCtx) {
  const richiesta =
    `Questo e' un video di ricetta italiano.\n` +
    `TITOLO: ${video.title}\n` +
    `CANALE: ${video.channel}\n` +
    (video.description ? `DESCRIZIONE (estratto): ${String(video.description).slice(0, 600)}\n` : "") +
    `\nScrivi la ricetta del piatto preparato in questo video, adattata al meal prep: ` +
    `porzione singola, preparabile in anticipo, conservabile 3-4 giorni in frigo, trasportabile in contenitore.\n` +
    `Il campo "name" deve essere il nome pulito del piatto come si direbbe in italiano ` +
    `(togli maiuscole urlate, nome del canale, emoji e frasi promozionali dal titolo). ` +
    `Non cambiare piatto: deve restare quello del video.` +
    (prefsStr
      ? ` L'utente ha queste preferenze/intolleranze, non negoziabili: ${prefsStr}. ` +
        `Se il piatto del video le rispetta gia', scrivilo com'e'. ` +
        `Se non le rispetta per un dettaglio sostituibile senza cambiare piatto, sostituisci quel dettaglio e dillo in "tips". ` +
        `Se invece il piatto e' incompatibile nella sostanza (l'ingrediente vietato E' il piatto), ` +
        `NON inventare un altro piatto e NON forzare la sostituzione: rispondi con un array JSON vuoto [].`
      : "") +
    likedCtx +
    ` Rispondi con un array JSON di 1 elemento.`;
  let out;
  try { out = await callClaudeAPI(richiesta, tokensFor(1)); }
  catch { return null; }   // [] fa fallire il parsing: e' un rifiuto, non un errore
  const m = Array.isArray(out) ? out[0] : null;
  if (!m || !m.name) return null;
  return { ...m, video: { id: video.id, title: video.title, channel: video.channel,
    durationSec: video.durationSec, thumb: video.thumb, thumbHi: video.thumbHi,
    url: video.url, score: video.score } };
}


async function callClaudeAPI(userMsg, maxTokens = 4000, system = SYSTEM_PROMPT) {
  const response = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMsg }],
    }),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${errText}`);
  }
  const data = await response.json();
  if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  if (!text) throw new Error("Risposta vuota dal modello");

  // Parsing robusto: prova JSON diretto, poi estrai array, poi cerca oggetti
  let parsed = null;
  const cleaned = text.replace(/```json/g,"").replace(/```/g,"").trim();
  try { parsed = JSON.parse(cleaned); } catch {}
  if (!parsed) {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try { parsed = JSON.parse(match[0]); } catch {}
    }
  }
  // Ultimo tentativo: estrai oggetti singoli e costruisci array
  if (!parsed || !Array.isArray(parsed)) {
    const objMatches = [...cleaned.matchAll(/\{[\s\S]*?"steps"[\s\S]*?\}\s*(?=,|\]|$)/g)];
    if (objMatches.length > 0) {
      try { parsed = objMatches.map(m => JSON.parse(m[0])); } catch {}
    }
  }
  if (!parsed || !Array.isArray(parsed) || parsed.length === 0) {
    console.error("Risposta API non parsabile:", text.slice(0, 500));
    throw new Error("Formato risposta non valido");
  }
  return parsed;
}

// ── VIDEO ──────────────────────────────────────────────────────────────────
// Chiede a /api/video di trovare un video YouTube davvero pertinente per ogni
// piatto. L'endpoint restituisce null quando nessun candidato supera la soglia
// di pertinenza: meglio nessun video che un video sbagliato.
async function resolveVideos(meals, effort) {
  if (!meals || meals.length === 0) return meals;
  try {
    const r = await fetch("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        effort,
        dishes: meals.map((m, i) => ({
          key: String(i),
          name: m.name,
          ingredients: m.ingredients,
          videoQuery: m.videoQuery,
        })),
      }),
    });
    if (!r.ok) return meals.map(m => ({ ...m, video: null }));
    const data = await r.json();
    const res = data.results || {};
    return meals.map((m, i) => ({ ...m, video: res[String(i)] || null }));
  } catch {
    return meals.map(m => ({ ...m, video: null }));
  }
}

// Ingrediente caratterizzante, usato per non mettere in tavola cinque piatti
// che girano tutti attorno allo stesso alimento.
const KEY_ING = [
  "pollo","tacchino","manzo","vitello","maiale","salsiccia","prosciutto",
  "salmone","tonno","merluzzo","baccala","gamberi","polpo","calamari","cozze",
  "uova","frittata","tofu","tempeh","seitan","ceci","lenticchie","fagioli","piselli",
  "melanzane","zucchine","zucca","broccoli","cavolfiore","spinaci","funghi",
  "peperoni","carciofi","asparagi","cavolo","ricotta","mozzarella","feta",
  "parmigiano","burrata","gorgonzola"
];

// Ingrediente caratterizzante indovinato dal solo titolo del video: serve a non
// scegliere cinque video che girano tutti attorno al pollo solo perche'
// arrivavano da categorie diverse.
function ingDaTitolo(titolo) {
  return trovaNelTesto(titolo);
}

function normTxt(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

// Stessa radice usata da /api/video per gli ingredienti vietati: togliendo la
// vocale finale singolare e plurale cadono insieme (maiale/maiali -> maial).
function radice(w) {
  return w.length >= 5 && /[aeiou]$/.test(w) ? w.slice(0, -1) : w;
}

// I preferiti sono indicizzati per NOME normalizzato, non per id: gli id sono
// casuali ad ogni generazione, quindi lo stesso piatto rigenerato perderebbe il
// cuore. Con la chiave sul nome un "mi piace" vale per sempre.
const voteKey = (meal) => normTxt(meal?.name || "");

function VoteButtons({ meal, vote, onVote, size = 17 }) {
  if (!meal) return null;
  const bottone = (attivo, titolo, contenuto, v) => (
    <button
      title={titolo}
      onClick={(e) => { e.stopPropagation(); onVote(meal, v); }}
      style={{ fontSize:size, background:"transparent", border:"none", cursor:"pointer",
               padding:"2px 3px", borderRadius:8, lineHeight:1,
               opacity: attivo ? 1 : 0.4, transition:"transform .15s, opacity .15s" }}
      onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.25)"; e.currentTarget.style.opacity = 1; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.opacity = attivo ? 1 : 0.4; }}
    >{contenuto}</button>
  );
  return (
    <div style={{ display:"flex", alignItems:"center", flexShrink:0 }}>
      {bottone(vote === 1, vote === 1 ? "Togli dai preferiti" : "Mi piace — l'AI ne terrà conto", vote === 1 ? "❤️" : "🤍", 1)}
      {bottone(vote === -1, vote === -1 ? "Togli il pollice giù" : "Non mi piace — l'AI eviterà piatti simili", "👎", -1)}
    </div>
  );
}

function fmtDur(sec) {
  if (!sec) return "";
  const m = Math.floor(sec / 60), r = sec % 60;
  return m > 0 ? `${m}:${String(r).padStart(2, "0")}` : `${r}s`;
}

// L'ingrediente che CARATTERIZZA il piatto. Cercarlo scorrendo KEY_ING su tutta
// la lista della spesa non funziona: restituisce la prima voce dell'elenco
// KEY_ING che compare da qualche parte, cosi' una frittata di zucchine, delle
// polpette di melanzane e una torta salata ai funghi diventano tutte "uova",
// perche' l'uovo che lega le polpette conta quanto l'uovo che E' la frittata.
// Si guarda quindi prima il NOME del piatto, nell'ordine in cui le parole
// compaiono li' dentro; solo se il nome non dice nulla si scende nella lista
// degli ingredienti, che l'AI scrive partendo dal principale.
function trovaNelTesto(testo) {
  const t = " " + normTxt(testo) + " ";
  let best = "", pos = Infinity;
  for (const k of KEY_ING) {
    const i = t.indexOf(" " + k);
    if (i >= 0 && i < pos) { pos = i; best = k; }
  }
  return best;
}
function primaryKey(meal) {
  const dalNome = trovaNelTesto(meal.name);
  if (dalNome) return dalNome;
  for (const ing of (meal.ingredients || [])) {
    const k = trovaNelTesto(ing.name);
    if (k) return k;
  }
  return normTxt((meal.ingredients || [])[0]?.name || "");
}

// ── VARIETÀ ALLA RIGENERAZIONE ────────────────────────────────────────────
// Due piatti sono "lo stesso" se condividono gran parte delle parole del nome
// (Insalata di farro con pollo / Farro con pollo e zucchine) o se ruotano
// attorno allo stesso ingrediente caratterizzante.
function nameTokens(name) {
  const stop = new Set(["con","alla","alle","allo","agli","del","della","dello","delle","dei","degli","di","al","ai","e","in","la","il","le","lo","gli","un","una","fredda","freddo","light","integrale","integrali","forno","ricetta"]);
  return normTxt(name).split(" ").filter(t => t.length > 2 && !stop.has(t));
}
function troppoSimile(meal, altri) {
  const a = new Set(nameTokens(meal.name));
  if (!a.size) return false;
  return altri.some(o => {
    if (!o) return false;
    if (normTxt(o.name) === normTxt(meal.name)) return true;
    const b = nameTokens(o.name);
    if (!b.length) return false;
    const comuni = b.filter(t => a.has(t)).length;
    return comuni / Math.min(a.size, b.length) >= 0.6;
  });
}
// (evitaCtx non serve piu': chiedere all'AI "fai qualcosa di diverso" non
// garantiva nulla. La differenza ora si ottiene a monte, scegliendo un video
// su un tema libero, e si verifica a valle con troppoSimile/primaryKey.)

// Sceglie n piatti dando priorità a quelli con video verificato.
// level 1-2: la varietà resta un vincolo, un piatto senza video entra pur di
// non ripetere l'ingrediente. level 3: il video vince anche sulla varietà.

// ── PIANO IN ARRIVO DALLA VERSIONE SU CLAUDE.AI ───────────────────────────
// Il pulsante "Apri nell'app" dell'artifact apre questa pagina con il piano
// compresso dopo "#mp=". La parte dopo il # non arriva mai al server: resta
// nel browser, qui viene decompressa, mostrata e salvata solo se confermi.
async function decodePlanHash(hash) {
  if (!hash || !hash.startsWith("#mp=") || typeof DecompressionStream === "undefined") return null;
  try {
    const b64 = hash.slice(4).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(b64 + "===".slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const data = JSON.parse(await new Response(stream).text());
    if (!data || data.v !== 1 || !data.plan || typeof data.plan !== "object") return null;
    const plan = {};
    DAYS.forEach(d => {
      const m = data.plan[d];
      if (m && m.name) plan[d] = { ...m, servings: Math.max(1, Math.min(10, Number(m.servings) || 1)) };
    });
    return Object.keys(plan).length ? { wk: String(data.wk || ""), plan } : null;
  } catch {
    return null;
  }
}

// ── APP ────────────────────────────────────────────────────────────────────
// ── LOGIN SCREEN ──────────────────────────────────────────────────────────
function LoginScreen() {
  const [mode, setMode] = useState("login"); // login | register | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError(""); setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      setError(translateError(e.code));
    }
    setLoading(false);
  };

  const handleEmailAuth = async () => {
    setError(""); setMessage("");
    if (!email.trim() || !password.trim()) { setError("Inserisci email e password."); return; }
    if (mode === "register" && password !== confirmPassword) { setError("Le password non coincidono."); return; }
    if (mode === "register" && password.length < 6) { setError("La password deve avere almeno 6 caratteri."); return; }
    setLoading(true);
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (e) {
      setError(translateError(e.code));
    }
    setLoading(false);
  };

  const handleReset = async () => {
    setError(""); setMessage("");
    if (!email.trim()) { setError("Inserisci la tua email per reimpostare la password."); return; }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("Email inviata! Controlla la tua casella di posta.");
    } catch (e) {
      setError(translateError(e.code));
    }
    setLoading(false);
  };

  function translateError(code) {
    const map = {
      "auth/user-not-found": "Nessun account trovato con questa email.",
      "auth/wrong-password": "Password errata.",
      "auth/email-already-in-use": "Email già registrata. Prova ad accedere.",
      "auth/invalid-email": "Email non valida.",
      "auth/weak-password": "Password troppo debole (minimo 6 caratteri).",
      "auth/invalid-credential": "Email o password errati.",
      "auth/too-many-requests": "Troppi tentativi. Riprova tra qualche minuto.",
      "auth/popup-closed-by-user": "Finestra chiusa. Riprova.",
    };
    return map[code] || "Errore: " + code;
  }

  const inp = { width:"100%", padding:"10px 14px", borderRadius:10, border:"1.5px solid #C8BBA8", background:"#FDFAF5", fontSize:14, color:"#2C2C2C", fontFamily:"Georgia,serif", outline:"none", boxSizing:"border-box" };
  const btnPrimary = { width:"100%", padding:"12px", borderRadius:40, border:"none", background:"#2C2C2C", color:"#F5F0E8", fontSize:14, cursor:"pointer", fontFamily:"Georgia,serif", marginTop:8, opacity: loading ? 0.7 : 1 };
  const btnLink = { background:"none", border:"none", color:"#7BAF8E", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif", textDecoration:"underline", padding:0 };

  return (
    <div style={{ minHeight:"100vh", background:"#F5F0E8", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"Georgia,serif", padding:24 }}>
      <div style={{ maxWidth:380, width:"100%" }}>
        {/* Logo */}
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ fontSize:56, marginBottom:10 }}>🥗</div>
          <div style={{ fontSize:10, letterSpacing:4, color:"#9A8A72", textTransform:"uppercase", marginBottom:6 }}>Meal Prep Studio</div>
          <h1 style={{ margin:0, fontSize:26, fontWeight:400, color:"#2C2C2C" }}>
            {mode === "login" ? "Bentornato" : mode === "register" ? "Crea account" : "Reimposta password"}
          </h1>
        </div>

        <div style={{ background:"#fff", borderRadius:20, padding:"24px 24px", border:"1.5px solid #EDE6D6", boxShadow:"0 4px 20px rgba(0,0,0,.06)" }}>

          {/* Google login */}
          {mode !== "reset" && (
            <>
              <button onClick={handleGoogle} disabled={loading} style={{ width:"100%", padding:"11px", borderRadius:40, border:"1.5px solid #EDE6D6", background:"#fff", color:"#2C2C2C", fontSize:14, cursor:"pointer", fontFamily:"Georgia,serif", display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginBottom:16 }}>
                <img src="https://www.google.com/favicon.ico" alt="G" style={{ width:18, height:18 }} />
                {mode === "login" ? "Accedi con Google" : "Registrati con Google"}
              </button>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}>
                <div style={{ flex:1, height:1, background:"#EDE6D6" }} />
                <span style={{ fontSize:11, color:"#9A8A72" }}>oppure</span>
                <div style={{ flex:1, height:1, background:"#EDE6D6" }} />
              </div>
            </>
          )}

          {/* Email field */}
          <div style={{ marginBottom:10 }}>
            <label style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", display:"block", marginBottom:5 }}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tua@email.it" style={inp}
              onKeyDown={e => e.key === "Enter" && (mode === "reset" ? handleReset() : handleEmailAuth())} />
          </div>

          {/* Password fields */}
          {mode !== "reset" && (
            <div style={{ marginBottom: mode === "register" ? 10 : 16 }}>
              <label style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", display:"block", marginBottom:5 }}>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" style={inp}
                onKeyDown={e => e.key === "Enter" && handleEmailAuth()} />
            </div>
          )}
          {mode === "register" && (
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", display:"block", marginBottom:5 }}>Conferma password</label>
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" style={inp}
                onKeyDown={e => e.key === "Enter" && handleEmailAuth()} />
            </div>
          )}

          {/* Error / message */}
          {error && <div style={{ padding:"9px 12px", borderRadius:8, background:"#FFF0F0", border:"1px solid #F0C4C4", color:"#C47A7A", fontSize:12, marginBottom:12 }}>{error}</div>}
          {message && <div style={{ padding:"9px 12px", borderRadius:8, background:"#E8F5EE", border:"1px solid #A8C4B4", color:"#4A7A6A", fontSize:12, marginBottom:12 }}>{message}</div>}

          {/* Main button */}
          <button onClick={mode === "reset" ? handleReset : handleEmailAuth} disabled={loading} style={btnPrimary}>
            {loading ? "..." : mode === "login" ? "Accedi" : mode === "register" ? "Crea account" : "Invia email di reset"}
          </button>

          {/* Mode switchers */}
          <div style={{ marginTop:16, display:"flex", flexDirection:"column", gap:8, alignItems:"center" }}>
            {mode === "login" && (
              <>
                <span style={{ fontSize:12, color:"#6B5D4F" }}>Non hai un account? <button style={btnLink} onClick={() => { setMode("register"); setError(""); setMessage(""); }}>Registrati</button></span>
                <button style={btnLink} onClick={() => { setMode("reset"); setError(""); setMessage(""); }}>Password dimenticata?</button>
              </>
            )}
            {mode === "register" && (
              <span style={{ fontSize:12, color:"#6B5D4F" }}>Hai già un account? <button style={btnLink} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Accedi</button></span>
            )}
            {mode === "reset" && (
              <button style={btnLink} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>← Torna al login</button>
            )}
          </div>
        </div>

        <p style={{ textAlign:"center", color:"#B0A090", fontSize:11, marginTop:16 }}>
          I tuoi dati sono privati e sincronizzati su tutti i tuoi device.
        </p>
      </div>
    </div>
  );
}

// ── MEAL IMAGE ────────────────────────────────────────────────────────────
// Usa Pexels API per foto pertinenti (gratuita, 200 req/ora)
// Imposta la tua chiave Pexels nella variabile PEXELS_API_KEY qui sotto

const PEXELS_API_KEY = process.env.REACT_APP_PEXELS_KEY || "";

// Cache in memoria per evitare richieste duplicate nella stessa sessione
const imageCache = {};

async function fetchPexelsImage(query) {
  if (!PEXELS_API_KEY) return null;
  const cacheKey = query.toLowerCase();
  if (imageCache[cacheKey]) return imageCache[cacheKey];
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query + " food dish")}&per_page=5&orientation=landscape`,
      { headers: { Authorization: PEXELS_API_KEY } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.photos || data.photos.length === 0) return null;
    // Scegli una foto a caso tra le prime 5 per varietà
    const photo = data.photos[Math.floor(Math.random() * Math.min(3, data.photos.length))];
    const url = photo.src.medium; // 350x233px circa
    imageCache[cacheKey] = url;
    return url;
  } catch { return null; }
}

// Fallback: mappa parole-chiave culinarie -> foto specifiche su Pexels CDN
// (usate quando API key non è impostata)
const FALLBACK_FOOD_PHOTOS = {
  "pollo":      "https://images.pexels.com/photos/2338407/pexels-photo-2338407.jpeg?auto=compress&cs=tinysrgb&w=400",
  "chicken":    "https://images.pexels.com/photos/2338407/pexels-photo-2338407.jpeg?auto=compress&cs=tinysrgb&w=400",
  "tonno":      "https://images.pexels.com/photos/3655916/pexels-photo-3655916.jpeg?auto=compress&cs=tinysrgb&w=400",
  "tuna":       "https://images.pexels.com/photos/3655916/pexels-photo-3655916.jpeg?auto=compress&cs=tinysrgb&w=400",
  "salmone":    "https://images.pexels.com/photos/3296279/pexels-photo-3296279.jpeg?auto=compress&cs=tinysrgb&w=400",
  "salmon":     "https://images.pexels.com/photos/3296279/pexels-photo-3296279.jpeg?auto=compress&cs=tinysrgb&w=400",
  "pasta":      "https://images.pexels.com/photos/1279330/pexels-photo-1279330.jpeg?auto=compress&cs=tinysrgb&w=400",
  "lenticchie": "https://images.pexels.com/photos/5938/food-salad-healthy-lunch.jpg?auto=compress&cs=tinysrgb&w=400",
  "lentil":     "https://images.pexels.com/photos/5938/food-salad-healthy-lunch.jpg?auto=compress&cs=tinysrgb&w=400",
  "quinoa":     "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "ceci":       "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "chickpea":   "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "riso":       "https://images.pexels.com/photos/723198/pexels-photo-723198.jpeg?auto=compress&cs=tinysrgb&w=400",
  "rice":       "https://images.pexels.com/photos/723198/pexels-photo-723198.jpeg?auto=compress&cs=tinysrgb&w=400",
  "farro":      "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "wrap":       "https://images.pexels.com/photos/461198/pexels-photo-461198.jpeg?auto=compress&cs=tinysrgb&w=400",
  "bowl":       "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "insalata":   "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "salad":      "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "hummus":     "https://images.pexels.com/photos/461198/pexels-photo-461198.jpeg?auto=compress&cs=tinysrgb&w=400",
  "uova":       "https://images.pexels.com/photos/824635/pexels-photo-824635.jpeg?auto=compress&cs=tinysrgb&w=400",
  "zuppa":      "https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=400",
  "soup":       "https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=400",
  "tofu":       "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "verdure":    "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400",
  "manzo":      "https://images.pexels.com/photos/2338407/pexels-photo-2338407.jpeg?auto=compress&cs=tinysrgb&w=400",
  "beef":       "https://images.pexels.com/photos/2338407/pexels-photo-2338407.jpeg?auto=compress&cs=tinysrgb&w=400",
};

function getFallbackPhoto(query, name) {
  const text = ((query || "") + " " + (name || "")).toLowerCase();
  for (const [key, url] of Object.entries(FALLBACK_FOOD_PHOTOS)) {
    if (text.includes(key)) return url;
  }
  return "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400";
}

// La miniatura del video di preparazione e' letteralmente una foto del piatto
// finito: quando c'e', vince su qualunque foto d'archivio.
function MealImage({ query, name, color, emoji, style, thumb }) {
  const [imgUrl, setImgUrl] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setImgUrl(null);

    async function load() {
      if (thumb) { setImgUrl(thumb); setStatus("ok"); return; }
      // Prova prima Pexels API se la chiave è disponibile
      if (PEXELS_API_KEY && query) {
        const url = await fetchPexelsImage(query);
        if (!cancelled && url) {
          setImgUrl(url);
          setStatus("ok");
          return;
        }
      }
      // Fallback sulla mappa locale
      if (!cancelled) {
        const fallback = getFallbackPhoto(query, name);
        setImgUrl(fallback);
        setStatus("fallback");
      }
    }
    load();
    return () => { cancelled = true; };
  }, [query, name, thumb]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ ...style, position:"relative", overflow:"hidden", background: `linear-gradient(135deg, ${color||"#D4A96A"}22, ${color||"#7BAF8E"}18)` }}>
      {status === "loading" && (
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ width:20, height:20, border:"2px solid #C8BBA8", borderTopColor:"#7BAF8E", borderRadius:"50%", animation:"spin 1s linear infinite" }} />
        </div>
      )}
      {imgUrl && (
        <img
          src={imgUrl}
          alt={name}
          onLoad={() => setStatus("ok")}
          onError={() => { setStatus("error"); setImgUrl(null); }}
          style={{ width:"100%", height:"100%", objectFit:"cover", display: status === "error" ? "none" : "block" }}
        />
      )}
      {status === "error" && (
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:(style?.height||80) > 80 ? 40 : 22 }}>
          {emoji || "🍽️"}
        </div>
      )}
    </div>
  );
}


export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [weeks, setWeeks] = useState({});
  const [archive, setArchive] = useState([]);
  const [prefsInput, setPrefsInput] = useState(""); // campo di testo temporaneo
  const [prefsHistory, setPrefsHistory] = useState([]); // tutte le preferenze mai inserite
  const [activePrefs, setActivePrefs] = useState([]); // quelle attualmente selezionate (attive)
  const [activeTab, setActiveTab] = useState("current");
  const [view, setView] = useState("planner");
  // { "<nome normalizzato>": { vote: 1 | -1, meal: {...}, at } }
  const [votes, setVotes] = useState({});
  const [showRecipe, setShowRecipe] = useState(null);
  const [notification, setNotification] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [diffModal, setDiffModal] = useState(null);
  const [archiveDetail, setArchiveDetail] = useState(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [ready, setReady] = useState(false);
  const [apiError, setApiError] = useState("");
  const [checkedSl, setCheckedSl] = useState({}); // shopping list item checks
  const [importOffer, setImportOffer] = useState(null); // piano arrivato da claude.ai
  const [importTab, setImportTab] = useState("current");

  // Piano mandato dall'artifact su claude.ai: lo leggo dall'indirizzo e lo tolgo
  // subito dalla barra, cosi' un ricaricamento non lo ripropone.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#mp=")) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    decodePlanHash(hash).then(offer => {
      if (!offer) return;
      setImportTab(offer.wk === getWeekKey(1) ? "next" : "current");
      setImportOffer(offer);
    });
  }, []);

  // Auth listener — carica dati quando utente si logga/cambia
  useEffect(() => {
    let unsubSnap = null;

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      // Cancella listener precedente se esiste
      if (unsubSnap) { unsubSnap(); unsubSnap = null; }

      if (firebaseUser) {
        try {
          // Carica dati iniziali da Firestore
          const data = await fbLoad(firebaseUser.uid);
          if (data) {
            if (data.weeks) setWeeks(data.weeks);
            if (data.archive) setArchive(data.archive);
            if (data.prefsHistory) setPrefsHistory(data.prefsHistory);
            if (data.activePrefs) setActivePrefs(data.activePrefs);
            if (data.votes) setVotes(data.votes);
          }
          // Avvia listener real-time per sync multi-device
          unsubSnap = onSnapshot(
            doc(db, "users", firebaseUser.uid, "data", "main"),
            (snap) => {
              if (snap.exists()) {
                const d = snap.data();
                if (d.weeks) setWeeks(d.weeks);
                if (d.archive) setArchive(d.archive);
                if (d.prefsHistory) setPrefsHistory(d.prefsHistory);
                if (d.activePrefs) setActivePrefs(d.activePrefs);
                if (d.votes) setVotes(d.votes);
              }
              setReady(true); // pronto dopo primo snapshot
            },
            () => { setReady(true); } // pronto anche in caso di errore snapshot
          );
        } catch {
          setReady(true); // pronto anche se Firestore fallisce
        }
      } else {
        // Non loggato: carica da localStorage
        try {
          const raw = localStorage.getItem("mp-data");
          if (raw) {
            const d = JSON.parse(raw);
            if (d.weeks) setWeeks(d.weeks);
            if (d.archive) setArchive(d.archive);
            if (d.prefsHistory) setPrefsHistory(d.prefsHistory);
            if (d.activePrefs) setActivePrefs(d.activePrefs);
            if (d.votes) setVotes(d.votes);
          }
        } catch {}
        setReady(true);
      }
    });

    return () => { unsub(); if (unsubSnap) unsubSnap(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback((newWeeks, newArchive, newPrefsHistory, newActivePrefs, newVotes) => {
    const data = {
      weeks: newWeeks,
      archive: newArchive,
      prefsHistory: newPrefsHistory ?? prefsHistory,
      activePrefs: newActivePrefs ?? activePrefs,
      votes: newVotes ?? votes,
    };
    fbSave(user?.uid || null, data);
  }, [user, prefsHistory, activePrefs, votes]);

  const notify = (msg) => { setNotification(msg); setTimeout(() => setNotification(""), 3000); };

  const weekKey = (tab) => tab === "current" ? getWeekKey(0) : getWeekKey(1);
  const getWD = (tab) => weeks[weekKey(tab)] || { plan: emptyPlan(), locked: false, lockedList: null, meals: [] };

  // FIX 1 + 2: ogni volta che il piano della settimana corrente cambia,
  // aggiorna anche l'archivio se quella settimana è già archiviata
  const updateWeeks = useCallback((newWeeks, currentArchive, currentPrefsHistory, currentActivePrefs) => {
    const currentKey = getWeekKey(0);
    const currentWD = newWeeks[currentKey];
    let newArchive = currentArchive;

    if (currentWD) {
      const archivedIdx = currentArchive.findIndex(a => a.weekKey === currentKey);
      if (archivedIdx >= 0) {
        newArchive = currentArchive.map((a, idx) =>
          idx === archivedIdx
            ? { ...a, plan: currentWD.plan, meals: currentWD.meals || [] }
            : a
        );
        setArchive(newArchive);
      }
    }

    setWeeks(newWeeks);
    persist(newWeeks, newArchive, currentPrefsHistory, currentActivePrefs);
    return newArchive;
  }, [persist]);

  // ── PREFERITI ─────────────────────────────────────────────────────────────
  const voteOf = (meal) => votes[voteKey(meal)]?.vote || 0;

  const toggleVote = (meal, v) => {
    const k = voteKey(meal);
    if (!k) return;
    const attuale = votes[k]?.vote || 0;
    const nuovi = { ...votes };
    if (attuale === v) {
      delete nuovi[k];
    } else {
      // Salvo la ricetta intera, non solo il nome: serve per riproporla
      // tale e quale senza rigenerarla (e senza spendere token).
      const { servings, ...pulita } = meal;
      nuovi[k] = { vote: v, meal: pulita, at: Date.now() };
    }
    setVotes(nuovi);
    persist(weeks, archive, prefsHistory, activePrefs, nuovi);
    notify(attuale === v ? "Preferenza rimossa."
      : v === 1 ? "❤️ Aggiunto ai preferiti"
      : "👎 L'AI eviterà piatti simili");
  };

  // I cuori messi prima di questa versione vivevano dentro la settimana
  // archiviata (likedIds). Continuano a valere: qui le due fonti si uniscono.
  const contaPreferitiSettimana = (aw) => DAYS.filter(d => {
    const m = aw.plan?.[d];
    return m && (voteOf(m) === 1 || (aw.likedIds || []).includes(m.id));
  }).length;

  const preferiti = Object.values(votes).filter(v => v.vote === 1).sort((a, b) => (b.at || 0) - (a.at || 0));
  const scartati = Object.values(votes).filter(v => v.vote === -1).sort((a, b) => (b.at || 0) - (a.at || 0));

  // Contesto sui gusti, usato da tutte le generazioni. I "non mi piace" contano
  // quanto i "mi piace": sapere cosa evitare restringe il campo piu' in fretta.
  const buildGustiCtx = () => {
    const piaciuti = [
      ...preferiti.map(v => v.meal?.name),
      ...archive.flatMap(a => (a.likedIds || []).map(id => a.meals?.find(m => m.id === id)?.name))
    ].filter(Boolean);
    const evitati = scartati.map(v => v.meal?.name).filter(Boolean);
    return (
      (piaciuti.length > 0 ? ` L'utente apprezza: ${[...new Set(piaciuti)].slice(0, 8).join(", ")}. Ispirati a questi gusti.` : "") +
      (evitati.length > 0 ? ` L'utente NON gradisce: ${[...new Set(evitati)].slice(0, 8).join(", ")}. Non riproporli e evita preparazioni troppo simili.` : "")
    );
  };

  // Mette un preferito direttamente in un giorno, senza chiamare l'AI.
  const assegnaPreferito = (meal, day) => {
    const wd = getWD(activeTab);
    if (wd.locked) { notify("🔒 Sblocca prima di modificare."); return; }
    const key = weekKey(activeTab);
    const copia = { ...meal, id: Date.now() + Math.random(), servings: 1 };
    const nuovoPiano = { ...wd.plan, [day]: copia };
    const nuoviMeals = [...(wd.meals || []), copia];
    updateWeeks({ ...weeks, [key]: { ...wd, plan: nuovoPiano, meals: nuoviMeals } }, archive, prefsHistory, activePrefs);
    notify(`${meal.name} → ${day}`);
    setView("planner");
  };

  // ── GENERATE ──────────────────────────────────────────────────────────────
  // La priorità ai piatti con video parte già alta (livello 1 = FORTE) e sale
  // ad ogni rigenerazione: più candidati, ricerca video più insistente e, al
  // livello 3, il video conta più della varietà.
  const generateWeek = async (tab) => {
    const key = weekKey(tab);
    setLoading(true);
    setApiError("");

    const likedCtx = buildGustiCtx();
    const prefsStr = activePrefs.length > 0 ? activePrefs.join(", ") : "";

    // Niente che somigli a quello che hai gia' avuto: questa settimana (riserve
    // comprese), l'altra settimana, e le ultime settimane in archivio.
    const altraTab = tab === "current" ? "next" : "current";
    const giaVisti = [
      ...(weeks[key]?.meals || []),
      ...DAYS.map(d => weeks[key]?.plan?.[d]),
      ...DAYS.map(d => getWD(altraTab).plan[d]),
      ...archive.slice(0, 4).flatMap(a => a.meals || [])
    ].filter(Boolean);
    const nomiDaEvitare = [...new Set(giaVisti.map(m => m.name).filter(Boolean))];
    // Gli ingredienti principali delle ultime due settimane: non vietati, ma
    // tenuti da parte finche' c'e' altro con cui riempire i cinque giorni.
    const ingRecenti = new Set([
      ...DAYS.map(d => getWD(altraTab).plan[d]),
      ...archive.slice(0, 2).flatMap(a => a.meals || [])
    ].filter(Boolean).map(primaryKey).filter(Boolean));

    // Le preferenze agiscono PRIMA della ricerca, non dopo.
    let filtro = FILTRO_VUOTO;
    if (prefsStr) {
      setLoadingMsg("Leggo le tue preferenze...");
      filtro = await interpretaPreferenze(prefsStr);
    }

    setLoadingMsg("Cerco su YouTube video di ricette veri...");
    // Temi: le categorie compatibili con le preferenze, piu' quelle suggerite
    // dalle preferenze stesse. Piu' temi che giorni, cosi' se uno non da'
    // niente di buono si passa al successivo.
    const base = CATEGORIE.filter((_, i) => !filtro.esclusi.includes(i));
    const mescola = a => [...a].sort(() => Math.random() - 0.5);
    const temi = [...new Set([...mescola(filtro.temiExtra), ...mescola(base.length ? base : CATEGORIE)])].slice(0, 8);

    let trovati = await scopriVideo(temi, nomiDaEvitare, {
      ban: filtro.vietate, boost: filtro.cercate, extra: filtro.cercate.join(" ")
    });

    if (trovati.length === 0) {
      setLoading(false); setLoadingMsg("");
      setApiError(filtro.vietate.length > 0
        ? "Nessun video di ricetta compatibile con le preferenze attive. Prova a toglierne qualcuna, oppure riprova piu' tardi: puo' anche essere la quota YouTube esaurita per oggi."
        : "Non ho trovato video di ricette utilizzabili. Puo' essere la quota YouTube esaurita per oggi, oppure la chiave non configurata.");
      notify("Nessun video trovato: riprovo volentieri piu' tardi.");
      return;
    }

    // Scelta dei cinque: varieta' massima prima, vincoli allentati solo se
    // altrimenti resterebbero giorni scoperti.
    // Ordine per punteggio, ma con un pizzico di casualita': fra due video quasi
    // equivalenti non deve vincere sempre lo stesso, altrimenti due rigenerazioni
    // di fila sullo stesso tema danno lo stesso piatto. Il jitter si calcola una
    // volta sola per video: Math.random() dentro il comparatore darebbe un
    // ordinamento incoerente.
    const ordinati = trovati
      .map(v => ({ v, r: v.score + Math.random() * 7 }))
      .sort((a, b) => b.r - a.r)
      .map(x => x.v);
    const scelti = [];
    const temiUsati = new Set(), canaliUsati = new Set(), ingUsati = new Set();
    const pesca = (vincoli) => {
      for (const v of ordinati) {
        if (scelti.length >= 5) return;
        if (scelti.some(x => x.id === v.id)) continue;
        const ing = ingDaTitolo(v.title);
        if (vincoli.tema && temiUsati.has(v.tema)) continue;
        if (vincoli.canale && canaliUsati.has(v.channel)) continue;
        if (vincoli.ing && ing && ingUsati.has(ing)) continue;
        if (vincoli.recenti && ing && ingRecenti.has(ing)) continue;
        scelti.push(v); temiUsati.add(v.tema); canaliUsati.add(v.channel);
        if (ing) ingUsati.add(ing);
      }
    };
    pesca({ tema: true, canale: true, ing: true, recenti: true });
    pesca({ tema: true, canale: true, ing: true });
    pesca({ canale: true, ing: true });
    pesca({});

    // Rete di sicurezza sulle preferenze: se un ingrediente vietato e' finito
    // comunque nella lista della spesa, il piatto non va in tavola.
    const radici = filtro.vietate.map(radice).filter(w => w.length >= 4);
    const violaPrefs = (m) => radici.length > 0 &&
      (normTxt(m.name) + " " + (m.ingredients || []).map(i => normTxt(i.name)).join(" "))
        .split(" ").map(radice).some(t => radici.some(w => t.startsWith(w)));

    // Si scarta solo cio' che e' sbagliato: preferenza violata, stesso piatto
    // due volte, piatto gia' avuto. Ripetere l'ingrediente principale invece
    // non e' un errore, e' solo meno bello: quei piatti finiscono in fondo e
    // riempiono un giorno soltanto se non c'e' di meglio. Buttarli, come
    // faceva prima, lasciava giorni vuoti per un problema di sola varieta'.
    const filtra = (lista) => {
      const visti = new Set(), ingVisti = new Set(), primi = [], ripetuti = [];
      for (const m of lista) {
        if (!m || !m.name) continue;
        if (violaPrefs(m)) continue;
        const k = normTxt(m.name);
        if (!k || visti.has(k)) continue;
        if (troppoSimile(m, giaVisti)) continue;
        visti.add(k);
        const ing = primaryKey(m);
        if (ing && ingVisti.has(ing)) { ripetuti.push(m); continue; }
        if (ing) ingVisti.add(ing);
        primi.push(m);
      }
      return [...primi, ...ripetuti];
    };

    const scriviRicette = async (video) => {
      const esiti = await Promise.allSettled(video.map(v => ricettaDalVideo(v, prefsStr, likedCtx)));
      return esiti.filter(e => e.status === "fulfilled" && e.value).map(e => e.value);
    };

    setLoadingMsg(`Trovati ${scelti.length} video. Scrivo le ricette (circa un minuto)...`);
    let meals = filtra(await scriviRicette(scelti));

    // Se qualcosa e' caduto per strada, i giorni scoperti si riempiono con i
    // video rimasti invece di restare vuoti.
    let riserve = ordinati.filter(v => !scelti.some(x => x.id === v.id));
    for (let giro = 0; giro < 2 && meals.length < 5 && riserve.length > 0; giro++) {
      const quanti = Math.min(riserve.length, 5 - meals.length + 1);
      const prossimi = riserve.slice(0, quanti);
      riserve = riserve.slice(quanti);
      setLoadingMsg(`Mancano ${5 - meals.length} giorni: cerco altre ricette...`);
      meals = filtra([...meals, ...await scriviRicette(prossimi)]);
    }
    meals = meals.slice(0, 5);

    if (meals.length === 0) {
      setLoading(false); setLoadingMsg("");
      setApiError(filtro.vietate.length > 0
        ? "I video trovati non erano compatibili con le preferenze attive. Prova a toglierne qualcuna e rigenera."
        : "I video c'erano, ma la scrittura delle ricette non e' riuscita. Riprova fra un momento.");
      notify("Generazione non riuscita.");
      return;
    }

    meals = assignVisuals(meals).map((m, i) => ({
      ...m, color: COLORS[i % COLORS.length], emoji: EMOJIS[i % EMOJIS.length]
    }));
    const plan = Object.fromEntries(DAYS.map((d, i) => [d, meals[i] ? { ...meals[i], servings: 1 } : null]));

    const newWeeks = {
      ...weeks,
      [key]: { plan, locked: false, lockedList: null, meals, videoPriority: 0 }
    };
    updateWeeks(newWeeks, archive, prefsHistory, activePrefs);

    setLoading(false);
    setLoadingMsg("");
    notify(meals.length === 5
      ? "✨ Piano pronto — 5 ricette, ognuna scritta sul suo video."
      : `✨ Piano pronto — ${meals.length} ricette con video. Per gli altri giorni pesca dai preferiti o rigenera.`);
  };

  // ── UNA SOLA RICETTA ──────────────────────────────────────────────────────
  // Stesso motore della settimana: prima il video, poi la ricetta di QUEL
  // video, e soprattutto gli stessi controlli. Prima questi due pulsanti
  // (il 🔄 di un giorno e il ✨ di un giorno vuoto) inventavano il piatto e
  // poi gli cercavano un video, e si limitavano a CHIEDERE all'AI qualcosa di
  // diverso senza mai verificarlo: per questo rigenerando un giorno usciva un
  // piatto troppo simile agli altri.
  const generaUnaRicetta = async (evita, ingInTavola) => {
    const prefsStr = activePrefs.length > 0 ? activePrefs.join(", ") : "";
    let filtro = FILTRO_VUOTO;
    if (prefsStr) {
      setLoadingMsg("Leggo le tue preferenze...");
      filtro = await interpretaPreferenze(prefsStr);
    }
    const base = CATEGORIE.filter((_, i) => !filtro.esclusi.includes(i));
    const mescola = a => [...a].sort(() => Math.random() - 0.5);
    // Quattro temi invece di otto: serve un piatto solo, e ogni tema costa
    // una ricerca YouTube.
    const temi = [...new Set([...mescola(filtro.temiExtra), ...mescola(base.length ? base : CATEGORIE)])].slice(0, 4);

    setLoadingMsg("Cerco su YouTube un video di ricetta...");
    const nomi = [...new Set(evita.map(m => m.name).filter(Boolean))];
    const trovati = await scopriVideo(temi, nomi, {
      ban: filtro.vietate, boost: filtro.cercate, extra: filtro.cercate.join(" ")
    });
    if (trovati.length === 0) return null;

    const ordinati = trovati
      .map(v => ({ v, r: v.score + Math.random() * 7 }))
      .sort((a, b) => b.r - a.r)
      .map(x => x.v);
    // Davanti i video che non girano attorno a un ingrediente gia' in tavola.
    const liberi = ordinati.filter(v => { const i = ingDaTitolo(v.title); return !i || !ingInTavola.has(i); });
    const coda = [...liberi, ...ordinati.filter(v => !liberi.includes(v))];

    const radici = filtro.vietate.map(radice).filter(w => w.length >= 4);
    const viola = (m) => radici.length > 0 &&
      (normTxt(m.name) + " " + (m.ingredients || []).map(i => normTxt(i.name)).join(" "))
        .split(" ").map(radice).some(t => radici.some(w => t.startsWith(w)));

    setLoadingMsg("Scrivo la ricetta del video...");
    // Si prova un candidato alla volta e si ACCETTA solo quello che supera i
    // controlli. "Troppo simile" non si perdona mai; ripetere l'ingrediente
    // principale si', ma solo se non e' rimasto nient'altro.
    let ripiego = null;
    for (const v of coda.slice(0, 3)) {
      let m = null;
      try { m = await ricettaDalVideo(v, prefsStr, buildGustiCtx()); } catch { m = null; }
      if (!m || viola(m)) continue;
      if (troppoSimile(m, evita)) continue;
      const ing = primaryKey(m);
      if (ing && ingInTavola.has(ing)) { ripiego = ripiego || m; continue; }
      return m;
    }
    return ripiego;
  };

  // Tutto cio' da cui un singolo giorno deve tenersi alla larga: gli altri
  // giorni, le riserve, l'altra settimana e le ultime settimane archiviate.
  const contestoGiorno = (tab, day, tolto) => {
    const wd = getWD(tab);
    const altraTab = tab === "current" ? "next" : "current";
    const altriGiorni = DAYS.filter(d => d !== day).map(d => wd.plan[d]).filter(Boolean);
    const evita = [
      tolto, ...altriGiorni, ...(wd.meals || []),
      ...DAYS.map(d => getWD(altraTab).plan[d]),
      ...archive.slice(0, 3).flatMap(a => a.meals || [])
    ].filter(Boolean);
    return { altriGiorni, evita, ingInTavola: new Set(altriGiorni.map(primaryKey).filter(Boolean)) };
  };

  // ── SWAP ──────────────────────────────────────────────────────────────────
  const swapMeal = async (tab, day) => {
    const wd = getWD(tab);
    if (wd.locked) { notify("🔒 Sblocca prima di modificare."); return; }
    const inPlan = DAYS.map(d => wd.plan[d]?.id).filter(Boolean);
    const tolto = wd.plan[day];
    const altriGiorni = DAYS.filter(d => d !== day).map(d => wd.plan[d]).filter(Boolean);
    const chiaviAltri = new Set(altriGiorni.map(primaryKey).filter(Boolean));
    // Una riserva vale solo se e' davvero diversa: dal piatto che tolgo, dagli
    // altri giorni (nome e ingrediente principale) e da quello che hai scartato.
    const spare = (wd.meals || []).filter(m => m.id && !inPlan.includes(m.id)
      && voteOf(m) !== -1
      && !troppoSimile(m, [tolto, ...altriGiorni])
      && !chiaviAltri.has(primaryKey(m))
      && (!tolto || primaryKey(m) !== primaryKey(tolto)));

    if (spare.length > 0) {
      // Fra le riserve, quelle con video verificato hanno la precedenza.
      const spareWithVideo = spare.filter(m => m.video);
      const pool = spareWithVideo.length > 0 ? spareWithVideo : spare;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const newPlan = { ...wd.plan, [day]: { ...pick, servings: 1 } };
      const key = weekKey(tab);
      const newWeeks = { ...weeks, [key]: { ...wd, plan: newPlan } };
      updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
      notify("🔄 Sostituita con: " + pick.name);
      return;
    }

    setLoading(true); setLoadingMsg("Cerco una ricetta alternativa...");
    try {
      const ctx = contestoGiorno(tab, day, tolto);
      const trovata = await generaUnaRicetta(ctx.evita, ctx.ingInTavola);
      if (!trovata) {
        setLoading(false); setLoadingMsg("");
        notify("Non ho trovato niente di abbastanza diverso dagli altri giorni. Riprova fra poco.");
        return;
      }
      const meal = assignVisuals([trovata])[0];
      const newMeals = [...(wd.meals || []), meal];
      const newPlan = { ...wd.plan, [day]: { ...meal, servings: 1 } };
      const key = weekKey(tab);
      const newWeeks = { ...weeks, [key]: { ...wd, plan: newPlan, meals: newMeals } };
      updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
      notify("🔄 Sostituita con: " + meal.name);
    } catch {
      const fb = assignVisuals([FALLBACK_MEALS[Math.floor(Math.random() * FALLBACK_MEALS.length)]])[0];
      const newPlan = { ...wd.plan, [day]: { ...fb, servings: 1 } };
      const key = weekKey(tab);
      const newWeeks = { ...weeks, [key]: { ...wd, plan: newPlan } };
      updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
      notify("🔄 Sostituita con ricetta di esempio.");
    }
    setLoading(false); setLoadingMsg("");
  };

  // ── SERVINGS ──────────────────────────────────────────────────────────────
  const setServings = (tab, day, n) => {
    const wd = getWD(tab);
    if (wd.locked) { notify("🔒 Sblocca prima di modificare."); return; }
    const meal = wd.plan[day]; if (!meal) return;
    const newPlan = { ...wd.plan, [day]: { ...meal, servings: Math.max(1, Math.min(10, n)) } };
    const key = weekKey(tab);
    const newWeeks = { ...weeks, [key]: { ...wd, plan: newPlan } };
    updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
  };

  // ── LOCK / UNLOCK ─────────────────────────────────────────────────────────
  const lockWeek = (tab) => {
    const wd = getWD(tab);
    const sl = buildShoppingList(wd.plan);
    if (wd.lockedList) {
      const diff = diffLists(wd.lockedList, sl);
      if (diff.added.length || diff.removed.length || diff.changed.length) setDiffModal(diff);
    }
    const key = weekKey(tab);
    const newWeeks = { ...weeks, [key]: { ...wd, locked: true, lockedList: sl } };
    updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
    notify("🔒 Settimana bloccata!");
  };

  const unlockWeek = (tab) => {
    const wd = getWD(tab);
    const key = weekKey(tab);
    const newWeeks = { ...weeks, [key]: { ...wd, locked: false } };
    updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
    notify("🔓 Settimana sbloccata.");
  };

  // ── IMPORT DA CLAUDE.AI ───────────────────────────────────────────────────
  const confirmImport = async () => {
    const offer = importOffer;
    if (!offer) return;
    const tab = importTab;
    setImportOffer(null);
    setLoading(true);
    setLoadingMsg("Cerco su YouTube un video pertinente per ogni ricetta del piano...");
    const days = DAYS.filter(d => offer.plan[d]);
    const meals = days.map((d, i) => ({
      ...offer.plan[d],
      id: offer.plan[d].id ?? (Date.now() + i + Math.random()),
      color: offer.plan[d].color || COLORS[i % COLORS.length],
      emoji: offer.plan[d].emoji || EMOJIS[i % EMOJIS.length]
    }));
    const withVideo = await resolveVideos(meals, 2);
    const plan = emptyPlan();
    days.forEach((d, i) => { plan[d] = { ...withVideo[i], servings: offer.plan[d].servings || 1 }; });
    const key = weekKey(tab);
    const newWeeks = { ...weeks, [key]: { plan, locked: false, lockedList: null, meals: withVideo, videoPriority: 1 } };
    updateWeeks(newWeeks, archive, prefsHistory, activePrefs);
    setActiveTab(tab);
    setView("planner");
    setLoading(false);
    setLoadingMsg("");
    notify(`📲 Piano importato — ${withVideo.filter(m => m.video).length}/${withVideo.length} con video`);
  };

  // ── ARCHIVE ───────────────────────────────────────────────────────────────
  // ── ARCHIVIAZIONE AUTOMATICA ──────────────────────────────────────────────
  // Un piano non deve sparire perche' non hai fatto niente. Il planner legge
  // solo due chiavi, quella della settimana corrente e quella successiva:
  // passata la domenica, la settimana vecchia restava nei dati ma non la
  // leggeva piu' nessuno, e sembrava svanita. Qui ogni settimana piu' vecchia
  // di quella corrente, se ha almeno un piatto, finisce da sola in Archivio.
  // Il ref tiene conto di cosa e' gia' stato spostato in questa sessione: il
  // listener di Firestore puo' rimandare indietro i dati vecchi per un istante
  // e senza questo l'avviso si ripeterebbe.
  const autoArchiviate = useRef(new Set());
  useEffect(() => {
    if (!ready) return;
    const oggi = getWeekKey(0);
    const scadute = Object.keys(weeks)
      .filter(k => k < oggi)
      .filter(k => !autoArchiviate.current.has(k))
      .filter(k => !archive.some(a => a.weekKey === k))
      .filter(k => DAYS.some(d => weeks[k]?.plan?.[d]))
      .sort();
    if (scadute.length === 0) return;

    scadute.forEach(k => autoArchiviate.current.add(k));
    const nuove = scadute.map(k => ({
      weekKey: k, plan: weeks[k].plan, meals: weeks[k].meals || [],
      likedIds: [], auto: true
    })).reverse();                    // la piu' recente in cima, come l'archivio
    const newArchive = [...nuove, ...archive];
    const newWeeks = { ...weeks };
    scadute.forEach(k => { delete newWeeks[k]; });

    setArchive(newArchive);
    setWeeks(newWeeks);
    persist(newWeeks, newArchive, prefsHistory, activePrefs);
    notify(scadute.length === 1
      ? "📦 La settimana scorsa e' andata in Archivio da sola."
      : `📦 ${scadute.length} settimane passate sono andate in Archivio da sole.`);
  }, [ready, weeks, archive, persist, prefsHistory, activePrefs]); // eslint-disable-line react-hooks/exhaustive-deps

  const archiveWeek = (tab) => {
    const key = weekKey(tab);
    const wd = getWD(tab);
    if (archive.find(a => a.weekKey === key)) { notify("Già archiviata."); return; }
    const newArchive = [{ weekKey: key, plan: wd.plan, meals: wd.meals || [], likedIds: [] }, ...archive];
    setArchive(newArchive);
    persist(weeks, newArchive, prefsHistory, activePrefs);
    notify("📦 Settimana archiviata!");
  };


  // ── RENDER ────────────────────────────────────────────────────────────────
  // Compute sl here so useEffect can use it (hooks must be before early returns)
  const wd = getWD(activeTab);
  const plan = wd.plan;
  const locked = wd.locked;
  const sl = buildShoppingList(plan);
  const plannedCount = DAYS.filter(d => plan[d]).length;
  const activeSl = sl.filter(i => checkedSl[i.name] !== false);
  const hasData = DAYS.some(d => plan[d]);
  // Livello di priorità video che verrà usato alla prossima generazione (1..3).
  const videoCount = DAYS.filter(d => plan[d]?.video).length;
  const wLabel = (t) => `${t === "current" ? "Sett. corrente" : "Sett. successiva"} (W${weekKey(t).split("-W")[1]})`;

  // Reset checkedSl to all-checked whenever shopping list content changes
  const slKey = sl.map(i => i.name + i.qty).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setCheckedSl(Object.fromEntries(sl.map(i => [i.name, true]))); }, [slKey]);

  // Auth not yet initialized
  if (!authReady) return (
    <div style={{ minHeight:"100vh", background:"#F5F0E8", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"Georgia,serif", color:"#6B5D4F", fontSize:16 }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:40, marginBottom:12 }}>🥗</div>
        <div>Caricamento...</div>
      </div>
    </div>
  );

  // Not logged in — show login screen
  if (!user) return <LoginScreen />;

  if (!ready) return (
    <div style={{ minHeight:"100vh", background:"#F5F0E8", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"Georgia,serif", color:"#6B5D4F", fontSize:16 }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:40, marginBottom:12 }}>🥗</div>
        <div>Caricamento dati...</div>
      </div>
    </div>
  );

  if (loading) return (
    <div style={{ minHeight:"100vh", background:"#F5F0E8", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", fontFamily:"Georgia,serif", gap:20 }}>
      <div style={{ fontSize:48, animation:"spin 2s linear infinite" }}>🌿</div>
      <div style={{ fontSize:15, color:"#6B5D4F", textAlign:"center", maxWidth:280 }}>{loadingMsg}</div>
      <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"#F5F0E8", fontFamily:"Georgia,serif" }}>
      <div style={{ position:"fixed", inset:0, backgroundImage:"radial-gradient(circle at 20% 50%,rgba(212,169,106,.08),transparent 60%),radial-gradient(circle at 80% 20%,rgba(123,175,142,.08),transparent 60%)", pointerEvents:"none" }} />

      {notification && <div style={{ position:"fixed", top:16, left:"50%", transform:"translateX(-50%)", background:"#2C2C2C", color:"#F5F0E8", padding:"10px 22px", borderRadius:40, fontSize:13, zIndex:9999, boxShadow:"0 4px 20px rgba(0,0,0,.25)", whiteSpace:"nowrap" }}>{notification}</div>}

      {importOffer && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div style={{ background:"#fff", borderRadius:20, padding:26, maxWidth:460, width:"100%", boxShadow:"0 16px 48px rgba(0,0,0,.25)" }}>
            <h3 style={{ margin:"0 0 6px", fontSize:17, fontWeight:400, color:"#2C2C2C" }}>📲 Piano in arrivo da claude.ai</h3>
            <p style={{ margin:"0 0 12px", fontSize:12, color:"#9A8A72" }}>{Object.keys(importOffer.plan).length} ricette{importOffer.wk ? " · settimana " + importOffer.wk : ""}</p>
            <div style={{ display:"flex", flexDirection:"column", gap:6, marginBottom:14 }}>
              {DAYS.filter(d => importOffer.plan[d]).map(d => (
                <div key={d} style={{ display:"flex", gap:10, fontSize:13, color:"#2C2C2C", padding:"6px 0", borderBottom:"1px solid #F0EBE0" }}>
                  <span style={{ width:70, color:"#9A8A72", flexShrink:0 }}>{d}</span><span>{importOffer.plan[d].emoji} {importOffer.plan[d].name}</span>
                </div>
              ))}
            </div>
            <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:6 }}>Mettilo in</div>
            <div style={{ display:"flex", gap:6, marginBottom:10, flexWrap:"wrap" }}>
              {["current","next"].map(t => (
                <button key={t} onClick={() => setImportTab(t)} style={{ padding:"7px 14px", borderRadius:40, border:importTab===t?"none":"1.5px solid #C8BBA8", background:importTab===t?"#4A7A6A":"transparent", color:importTab===t?"#fff":"#6B5D4F", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>{wLabel(t)}</button>
              ))}
            </div>
            {DAYS.some(d => getWD(importTab).plan[d]) && (
              <div style={{ background:"#FFF8EC", border:"1.5px solid #EDD4A0", borderRadius:10, padding:"8px 12px", fontSize:12, color:"#8A6A2A", marginBottom:10 }}>
                Sostituisce il piano che c'è già in {wLabel(importTab).toLowerCase()}{getWD(importTab).locked ? " (anche se è bloccato)" : ""}.
              </div>
            )}
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:6 }}>
              <button onClick={() => setImportOffer(null)} style={{ padding:"9px 18px", borderRadius:40, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:13, cursor:"pointer", fontFamily:"Georgia,serif" }}>Annulla</button>
              <button onClick={confirmImport} style={{ padding:"9px 20px", borderRadius:40, border:"none", background:"#2C2C2C", color:"#F5F0E8", fontSize:13, cursor:"pointer", fontFamily:"Georgia,serif" }}>Importa e cerca i video</button>
            </div>
          </div>
        </div>
      )}

      {diffModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }} onClick={() => setDiffModal(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background:"#fff", borderRadius:20, padding:28, maxWidth:460, width:"100%", boxShadow:"0 16px 48px rgba(0,0,0,.25)" }}>
            <h3 style={{ margin:"0 0 16px", fontSize:16, color:"#2C2C2C" }}>📊 Variazioni lista spesa</h3>
            {diffModal.added.length > 0 && <><p style={{ fontSize:11, letterSpacing:2, color:"#7BAF8E", textTransform:"uppercase", margin:"0 0 6px" }}>Aggiunti</p>{diffModal.added.map(i=><div key={i.name} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:"1px solid #F0EBE0", fontSize:13 }}><span style={{color:"#7BAF8E"}}>+ {i.name}</span><span>{i.qty} {i.unit}</span></div>)}</>}
            {diffModal.removed.length > 0 && <><p style={{ fontSize:11, letterSpacing:2, color:"#C47A7A", textTransform:"uppercase", margin:"12px 0 6px" }}>Rimossi</p>{diffModal.removed.map(i=><div key={i.name} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:"1px solid #F0EBE0", fontSize:13 }}><span style={{color:"#C47A7A"}}>− {i.name}</span><span style={{color:"#B0A090"}}>{i.qty} {i.unit}</span></div>)}</>}
            {diffModal.changed.length > 0 && <><p style={{ fontSize:11, letterSpacing:2, color:"#D4A96A", textTransform:"uppercase", margin:"12px 0 6px" }}>Quantità cambiate</p>{diffModal.changed.map(i=><div key={i.name} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:"1px solid #F0EBE0", fontSize:13 }}><span>{i.name}</span><span style={{color:"#D4A96A"}}>{i.prevQty}→{i.qty} {i.unit}</span></div>)}</>}
            {!diffModal.added.length && !diffModal.removed.length && !diffModal.changed.length && <p style={{color:"#9A8A72",fontSize:13}}>Nessuna variazione.</p>}
            <button onClick={() => setDiffModal(null)} style={{ marginTop:18, padding:"9px 22px", borderRadius:40, border:"none", background:"#2C2C2C", color:"#fff", fontSize:13, cursor:"pointer", fontFamily:"Georgia,serif" }}>Chiudi</button>
          </div>
        </div>
      )}

      <header style={{ padding:"22px 24px 0", display:"flex", alignItems:"flex-start", justifyContent:"space-between", flexWrap:"wrap", gap:12 }}>
        <div>
          <div style={{ fontSize:10, letterSpacing:4, color:"#9A8A72", textTransform:"uppercase", marginBottom:2 }}>Meal Prep Studio</div>
          <h1 style={{ margin:0, fontSize:24, fontWeight:400, color:"#2C2C2C", lineHeight:1.2 }}>I tuoi pranzi <span style={{ fontStyle:"italic", color:"#7BAF8E" }}>settimanali</span></h1>
        </div>
        <div style={{ display:"flex", gap:5, flexWrap:"wrap", paddingTop:4, alignItems:"center" }}>
          {["planner","ricette","preferiti","spesa","archivio"].map(v => (
            <button key={v} onClick={() => { setView(v); setShowRecipe(null); setArchiveDetail(null); }} style={{ padding:"7px 14px", borderRadius:40, border:view===v?"none":"1.5px solid #C8BBA8", background:view===v?"#2C2C2C":"transparent", color:view===v?"#F5F0E8":"#6B5D4F", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>
              {v==="planner"?"📅 Planner":v==="ricette"?"📋 Ricette":v==="preferiti"?`❤️ Preferiti${preferiti.length?" ("+preferiti.length+")":""}`:v==="spesa"?"🛒 Spesa":"📦 Archivio"}
            </button>
          ))}
          {/* User avatar + logout */}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:4, paddingLeft:8, borderLeft:"1.5px solid #EDE6D6" }}>
            {user?.photoURL
              ? <img src={user.photoURL} alt="avatar" style={{ width:28, height:28, borderRadius:"50%", objectFit:"cover" }} />
              : <div style={{ width:28, height:28, borderRadius:"50%", background:"#7BAF8E", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:13, fontWeight:600 }}>{(user?.displayName||"U")[0].toUpperCase()}</div>
            }
            <button onClick={() => { if (window.confirm("Vuoi uscire dall'account?")) signOut(auth); }}
              style={{ padding:"4px 10px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#9A8A72", fontSize:11, cursor:"pointer", fontFamily:"Georgia,serif" }}>
              Esci
            </button>
          </div>
        </div>
      </header>

      <main style={{ padding:"16px 24px 48px", maxWidth:900, margin:"0 auto" }}>

        {view !== "archivio" && (
          <div style={{ display:"flex", gap:6, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            {["current","next"].map(t => (
              <button key={t} onClick={() => setActiveTab(t)} style={{ padding:"7px 16px", borderRadius:40, border:activeTab===t?"none":"1.5px solid #C8BBA8", background:activeTab===t?"#4A7A6A":"transparent", color:activeTab===t?"#fff":"#6B5D4F", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif", display:"flex", alignItems:"center", gap:4 }}>
                {wLabel(t)} {getWD(t).locked ? "🔒" : ""}
              </button>
            ))}
            <div style={{ flex:1 }} />
            {hasData && (locked
              ? <>
                  <button onClick={() => unlockWeek(activeTab)} style={{ padding:"6px 14px", borderRadius:40, border:"1.5px solid #C8BBA8", background:"transparent", color:"#9A8A72", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>🔓 Sblocca</button>
                  <button onClick={() => { const diff = diffLists(wd.lockedList || [], sl); setDiffModal(diff); }} style={{ padding:"6px 12px", borderRadius:40, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:12, cursor:"pointer" }}>📊 Variazioni</button>
                </>
              : <button onClick={() => lockWeek(activeTab)} style={{ padding:"6px 16px", borderRadius:40, border:"none", background:"#4A7A6A", color:"#fff", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>🔒 Blocca</button>
            )}
          </div>
        )}

        {apiError && <div style={{ background:"#FFF8EC", border:"1.5px solid #EDD4A0", borderRadius:12, padding:"10px 16px", fontSize:12, color:"#8A6A2A", marginBottom:14, lineHeight:1.5 }}>{apiError}</div>}

        {/* ── PLANNER ── */}
        {view === "planner" && (
          <div>
            {locked && <div style={{ background:"#E8F5EE", border:"1.5px solid #A8C4B4", borderRadius:10, padding:"9px 14px", fontSize:12, color:"#4A7A6A", marginBottom:12 }}>🔒 Settimana bloccata — ricette fisse. Clicca "Sblocca" per modificare.</div>}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
              <span style={{ color:"#6B5D4F", fontSize:12 }}>
                {plannedCount}/5 giorni pianificati
                {hasData && <span style={{ color: videoCount === 5 ? "#4A7A6A" : "#9A8A72", marginLeft:8 }}>▶️ {videoCount}/5 con video</span>}
              </span>
              {!locked && (
                <div style={{ display:"flex", gap:6 }}>
                  <button onClick={() => setShowPrefs(!showPrefs)} style={{ padding:"6px 12px", borderRadius:40, border: activePrefs.length > 0 ? "1.5px solid #4A7A6A" : "1.5px solid #C8BBA8", background: activePrefs.length > 0 ? "#E8F5EE" : "transparent", color: activePrefs.length > 0 ? "#4A7A6A" : "#6B5D4F", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>⚙️ Preferenze{activePrefs.length > 0 ? ` (${activePrefs.length})` : ""}</button>
                  <button onClick={() => generateWeek(activeTab)}
                    title={hasData
                      ? "Cerca altri video di ricetta e riscrive la settimana da capo"
                      : "Cerca video di ricetta veri e scrive la ricetta di ognuno"}
                    style={{ padding:"6px 16px", borderRadius:40, border:"none", background:"#D4A96A", color:"#fff", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif", boxShadow:"0 2px 8px rgba(212,169,106,.35)" }}>
                    {hasData
                      ? "🔁 Rigenera"
                      : "✨ Genera ricette"}
                  </button>
                </div>
              )}
            </div>

            {/* Preferenze: tag attivi + storico */}
            {showPrefs && !locked && (
              <div style={{ background:"#fff", borderRadius:12, padding:"14px 16px", border:"1.5px solid #EDE6D6", marginBottom:12 }}>

                {/* Tag attivi */}
                <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:8 }}>Preferenze attive (sempre usate nella generazione)</div>
                {activePrefs.length === 0
                  ? <div style={{ fontSize:12, color:"#B0A090", marginBottom:10, fontStyle:"italic" }}>Nessuna — le ricette saranno variate liberamente.</div>
                  : <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:12 }}>
                      {activePrefs.map((p, i) => (
                        <div key={i} style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 10px 5px 12px", borderRadius:20, background:"#4A7A6A", color:"#fff", fontSize:12, fontFamily:"Georgia,serif" }}>
                          <span>{p}</span>
                          <button onClick={() => {
                            const n = activePrefs.filter(x => x !== p);
                            setActivePrefs(n);
                            persist(weeks, archive, prefsHistory, n);
                          }} style={{ background:"rgba(255,255,255,.3)", border:"none", color:"#fff", cursor:"pointer", width:16, height:16, borderRadius:"50%", fontSize:11, display:"flex", alignItems:"center", justifyContent:"center", padding:0 }}>×</button>
                        </div>
                      ))}
                    </div>
                }

                {/* Storico disattivate */}
                {prefsHistory.filter(p => !activePrefs.includes(p)).length > 0 && (
                  <div style={{ marginBottom:12 }}>
                    <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:6 }}>Storico (clicca per riattivare)</div>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                      {prefsHistory.filter(p => !activePrefs.includes(p)).map((p, i) => (
                        <button key={i} onClick={() => {
                          const n = [...activePrefs, p];
                          setActivePrefs(n);
                          persist(weeks, archive, prefsHistory, n);
                        }} style={{ padding:"4px 12px", borderRadius:20, border:"1.5px solid #A8C4B8", background:"transparent", color:"#4A7A6A", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>
                          + {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Aggiungi nuova */}
                <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:6 }}>Aggiungi nuova preferenza</div>
                <div style={{ display:"flex", gap:8 }}>
                  <input value={prefsInput} onChange={e => setPrefsInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key !== "Enter" || !prefsInput.trim()) return;
                      const val = prefsInput.trim();
                      const newHist = prefsHistory.includes(val) ? prefsHistory : [val, ...prefsHistory].slice(0, 20);
                      const newActive = activePrefs.includes(val) ? activePrefs : [...activePrefs, val];
                      setPrefsHistory(newHist); setActivePrefs(newActive); setPrefsInput("");
                      persist(weeks, archive, newHist, newActive);
                    }}
                    placeholder="es. senza glutine, vegetariano, no pesce… (Invio per aggiungere)"
                    style={{ flex:1, padding:"8px 12px", borderRadius:8, border:"1.5px solid #C8BBA8", background:"#FDFAF5", fontSize:13, color:"#2C2C2C", fontFamily:"Georgia,serif", outline:"none" }} />
                  <button onClick={() => {
                    const val = prefsInput.trim(); if (!val) return;
                    const newHist = prefsHistory.includes(val) ? prefsHistory : [val, ...prefsHistory].slice(0, 20);
                    const newActive = activePrefs.includes(val) ? activePrefs : [...activePrefs, val];
                    setPrefsHistory(newHist); setActivePrefs(newActive); setPrefsInput("");
                    persist(weeks, archive, newHist, newActive);
                  }} style={{ padding:"8px 14px", borderRadius:8, border:"none", background:"#2C2C2C", color:"#fff", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif" }}>+ Aggiungi</button>
                </div>

                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:14 }}>
                  {prefsHistory.length > 0 && (
                    <button onClick={() => {
                      if (window.confirm("Cancellare tutto lo storico?")) {
                        setPrefsHistory([]); setActivePrefs([]);
                        persist(weeks, archive, [], []);
                      }
                    }} style={{ fontSize:11, color:"#C47A7A", background:"transparent", border:"none", cursor:"pointer", padding:0 }}>🗑 Cancella storico</button>
                  )}
                  <button onClick={() => setShowPrefs(false)} style={{ padding:"7px 18px", borderRadius:20, border:"none", background:"#D4A96A", color:"#fff", fontSize:12, cursor:"pointer", fontFamily:"Georgia,serif", marginLeft:"auto" }}>Chiudi</button>
                </div>
              </div>
            )}

            {!hasData ? (
              <div style={{ background:"#fff", borderRadius:18, padding:"36px 24px", textAlign:"center", border:"1.5px solid #EDE6D6" }}>
                <div style={{ fontSize:40, marginBottom:12 }}>🥗</div>
                <p style={{ color:"#6B5D4F", fontSize:14, marginBottom:20 }}>Nessun piano per {wLabel(activeTab).toLowerCase()}.</p>
                <button onClick={() => generateWeek(activeTab)} style={{ padding:"11px 28px", borderRadius:40, border:"none", background:"#2C2C2C", color:"#fff", fontSize:14, cursor:"pointer", fontFamily:"Georgia,serif" }}>✨ Genera il piano</button>
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
                {DAYS.map(day => {
                  const meal = plan[day];
                  return (
                    <div key={day} style={{ display:"flex", alignItems:"center", gap:12, background:"#fff", borderRadius:14, padding:"12px 14px", boxShadow:"0 2px 10px rgba(0,0,0,.05)", border:"1.5px solid #EDE6D6" }}>
                      <div style={{ width:68, flexShrink:0 }}>
                        <div style={{ fontSize:9, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase" }}>{day.slice(0,3)}</div>
                        <div style={{ fontSize:15, fontWeight:600, color:"#2C2C2C" }}>{day.slice(3)||day}</div>
                      </div>
                      {meal ? (
                        <div style={{ flex:1, display:"flex", alignItems:"center", gap:10 }}>
                          <div style={{ width:48, height:48, borderRadius:10, flexShrink:0, overflow:"hidden", position:"relative" }}>
                            <MealImage thumb={meal.video?.thumbHi || meal.video?.thumb} query={meal.imageQuery} name={meal.name} color={meal.color} emoji={meal.emoji} style={{ width:48, height:48 }} />
                          </div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:12, fontWeight:600, color:"#2C2C2C", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", marginBottom:2 }}>{meal.name}</div>
                            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                              <span style={{ fontSize:10, color:"#9A8A72" }}>⏱{meal.prep}min</span>
                              <span style={{ fontSize:10, color:"#9A8A72" }}>🔥{meal.kcal*(meal.servings||1)}kcal</span>
                              {meal.tags?.slice(0,1).map(t=><span key={t} style={{ fontSize:9, padding:"1px 6px", borderRadius:20, background:meal.color+"22", color:meal.color }}>{t}</span>)}
                            </div>
                          </div>
                          <div style={{ display:"flex", alignItems:"center", gap:3, background:"#F5F0E8", borderRadius:20, padding:"2px 6px", flexShrink:0 }}>
                            <button onClick={() => setServings(activeTab, day, (meal.servings||1)-1)} disabled={locked} style={{ width:20, height:20, borderRadius:"50%", border:"none", background:locked?"transparent":"#E8E0D0", color:"#6B5D4F", cursor:locked?"default":"pointer", fontSize:13, padding:0, lineHeight:1 }}>−</button>
                            <span style={{ fontSize:11, color:"#2C2C2C", minWidth:14, textAlign:"center" }}>{meal.servings||1}</span>
                            <button onClick={() => setServings(activeTab, day, (meal.servings||1)+1)} disabled={locked} style={{ width:20, height:20, borderRadius:"50%", border:"none", background:locked?"transparent":"#E8E0D0", color:"#6B5D4F", cursor:locked?"default":"pointer", fontSize:13, padding:0, lineHeight:1 }}>+</button>
                          </div>
                          <VoteButtons meal={meal} vote={voteOf(meal)} onVote={toggleVote} size={16} />
                          <div style={{ display:"flex", gap:4, flexShrink:0 }}>
                            <button onClick={() => { setShowRecipe(meal); setView("ricette"); }} style={{ padding:"4px 9px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:11, cursor:"pointer" }}>Ricetta</button>
                            {!locked && <button onClick={() => swapMeal(activeTab, day)} style={{ padding:"4px 8px", borderRadius:20, border:"1.5px solid #A8C4B8", background:"transparent", color:"#5A8A70", fontSize:12, cursor:"pointer" }}>🔄</button>}
                            {!locked && <button onClick={() => { const np={...plan,[day]:null}; const key=weekKey(activeTab); const nw={...weeks,[key]:{...wd,plan:np}}; updateWeeks(nw,archive,prefsHistory,activePrefs); }} style={{ padding:"4px 8px", borderRadius:20, border:"1.5px solid #F0C4C4", background:"transparent", color:"#C47A7A", fontSize:11, cursor:"pointer" }}>✕</button>}
                          </div>
                        </div>
                      ) : (
                        <div style={{ flex:1, display:"flex", alignItems:"center", gap:10 }}>
                          <div style={{ flex:1, height:38, borderRadius:9, border:"1.5px dashed #C8BBA8", display:"flex", alignItems:"center", paddingLeft:12, color:"#B0A090", fontSize:12 }}>Nessun pasto assegnato</div>
                          {!locked && preferiti.length > 0 && (
                            <button onClick={() => setView("preferiti")} title="Scegli da un piatto che hai già messo tra i preferiti — nessuna generazione, nessun costo"
                              style={{ padding:"5px 11px", borderRadius:20, border:"1.5px solid #EDD4A0", background:"#FFF8EC", color:"#8A6A2A", fontSize:11, cursor:"pointer", fontFamily:"Georgia,serif", whiteSpace:"nowrap" }}>
                              ❤️ Preferiti
                            </button>
                          )}
                          {!locked && (
                            <button onClick={async () => {
                              setLoading(true); setLoadingMsg("Genero una ricetta per " + day + "...");
                              try {
                                const ctx = contestoGiorno(activeTab, day, null);
                                const trovata = await generaUnaRicetta(ctx.evita, ctx.ingInTavola);
                                if (!trovata) {
                                  setLoading(false); setLoadingMsg("");
                                  notify("Non ho trovato niente di abbastanza diverso dagli altri giorni. Riprova fra poco.");
                                  return;
                                }
                                const meal = assignVisuals([trovata])[0];
                                const newMeals = [...(wd.meals || []), meal];
                                const newPlan = { ...plan, [day]: { ...meal, servings: 1 } };
                                const key = weekKey(activeTab);
                                const nw = { ...weeks, [key]: { ...wd, plan: newPlan, meals: newMeals } };
                                updateWeeks(nw, archive, prefsHistory, activePrefs);
                                notify("✨ Ricetta generata per " + day + "!");
                              } catch {
                                const fb = assignVisuals([FALLBACK_MEALS[Math.floor(Math.random() * FALLBACK_MEALS.length)]])[0];
                                const newPlan = { ...plan, [day]: { ...fb, servings: 1 } };
                                const key = weekKey(activeTab);
                                const nw = { ...weeks, [key]: { ...wd, plan: newPlan } };
                                updateWeeks(nw, archive, prefsHistory, activePrefs);
                                notify("📋 Ricetta di esempio inserita per " + day);
                              }
                              setLoading(false); setLoadingMsg("");
                            }} style={{ padding:"5px 12px", borderRadius:20, border:"none", background:"#D4A96A", color:"#fff", fontSize:11, cursor:"pointer", fontFamily:"Georgia,serif", whiteSpace:"nowrap", boxShadow:"0 2px 6px rgba(212,169,106,.35)" }}>
                              ✨ Genera
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── RICETTE ── */}
        {view === "ricette" && (
          <div>
            {showRecipe ? (
              <div>
                <button onClick={() => setShowRecipe(null)} style={{ marginBottom:14, padding:"6px 14px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:12, cursor:"pointer" }}>← Tutte le ricette</button>
                <div style={{ background:"#fff", borderRadius:18, overflow:"hidden", border:"1.5px solid #EDE6D6", boxShadow:"0 4px 20px rgba(0,0,0,.06)" }}>
                  {/* Foto del piatto */}
                  <div style={{ position:"relative", height:200, overflow:"hidden" }}>
                    <MealImage thumb={showRecipe.video?.thumbHi || showRecipe.video?.thumb} query={showRecipe.imageQuery} name={showRecipe.name} style={{ width:"100%", height:"100%" }} />
                    <div style={{ position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.55) 0%, transparent 60%)" }} />
                    <div style={{ position:"absolute", bottom:0, left:0, right:0, padding:"16px 20px" }}>
                      <div style={{ fontSize:28, marginBottom:4 }}>{showRecipe.emoji}</div>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <h2 style={{ margin:"0 0 4px", fontSize:19, fontWeight:600, color:"#fff", textShadow:"0 1px 4px rgba(0,0,0,.4)", flex:1, minWidth:0 }}>{showRecipe.name}</h2>
                        <div style={{ background:"rgba(255,255,255,.9)", borderRadius:20, padding:"2px 4px", flexShrink:0 }}>
                          <VoteButtons meal={showRecipe} vote={voteOf(showRecipe)} onVote={toggleVote} size={18} />
                        </div>
                      </div>
                      <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
                        <span style={{ fontSize:12, color:"rgba(255,255,255,.85)" }}>⏱ {showRecipe.prep} min</span>
                        <span style={{ fontSize:12, color:"rgba(255,255,255,.85)" }}>🔥 {showRecipe.kcal} kcal/porzione</span>
                      </div>
                    </div>
                  </div>
                  {/* Ricetta originale e video di preparazione verificato */}
                  {(showRecipe.recipeUrl || showRecipe.video || showRecipe.videoQuery) && (
                    <div style={{ padding:"12px 20px", borderBottom:"1.5px solid #EDE6D6" }}>
                      <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                        {showRecipe.recipeUrl && (
                          <a href={showRecipe.recipeUrl} target="_blank" rel="noreferrer"
                            style={{ display:"flex", alignItems:"center", gap:6, padding:"7px 14px", borderRadius:20, background:"#FFF8EC", border:"1.5px solid #EDD4A0", color:"#8A6A2A", fontSize:12, textDecoration:"none", fontFamily:"Georgia,serif" }}>
                            📖 Ricetta originale
                          </a>
                        )}
                        {!showRecipe.video && showRecipe.videoQuery && (
                          <a href={"https://www.youtube.com/results?search_query="+encodeURIComponent(showRecipe.videoQuery)} target="_blank" rel="noreferrer"
                            title="Per questo piatto non ho trovato un video abbastanza pertinente: qui cerchi tu su YouTube"
                            style={{ display:"flex", alignItems:"center", gap:6, padding:"7px 14px", borderRadius:20, background:"#F5F2EC", border:"1.5px solid #DDD3C2", color:"#8A7A66", fontSize:12, textDecoration:"none", fontFamily:"Georgia,serif" }}>
                            🔎 Cerca un video su YouTube
                          </a>
                        )}
                      </div>

                      {showRecipe.video && (
                        <div style={{ marginTop:12 }}>
                          <div style={{ position:"relative", width:"100%", paddingTop:"56.25%", borderRadius:12, overflow:"hidden", background:"#000" }}>
                            <iframe
                              src={"https://www.youtube-nocookie.com/embed/" + showRecipe.video.id}
                              title={showRecipe.video.title}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              style={{ position:"absolute", top:0, left:0, width:"100%", height:"100%", border:0 }}
                            />
                          </div>
                          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, marginTop:8, flexWrap:"wrap" }}>
                            <div style={{ minWidth:0, flex:1 }}>
                              <div style={{ fontSize:13, color:"#2C2C2C", lineHeight:1.35 }}>{showRecipe.video.title}</div>
                              <div style={{ fontSize:11, color:"#9A8A72", marginTop:2 }}>
                                {showRecipe.video.channel}
                                {showRecipe.video.durationSec ? " · " + fmtDur(showRecipe.video.durationSec) : ""}
                              </div>
                            </div>
                            <a href={showRecipe.video.url} target="_blank" rel="noreferrer"
                              style={{ flexShrink:0, padding:"6px 12px", borderRadius:20, background:"#FFF0F0", border:"1.5px solid #F0C4C4", color:"#C47A7A", fontSize:11, textDecoration:"none", fontFamily:"Georgia,serif" }}>
                              Apri su YouTube ↗
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div style={{ display:"grid", gridTemplateColumns:"300px 1fr" }}>
                    <div style={{ padding:"18px 20px", borderRight:"1.5px solid #EDE6D6" }}>
                      <h3 style={{ fontSize:10, letterSpacing:3, color:"#9A8A72", textTransform:"uppercase", marginBottom:10, marginTop:0 }}>Ingredienti (1 porzione)</h3>
                      {(showRecipe.ingredients||[]).map((ing,i)=>(
                        <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"7px 0", borderBottom:"1px solid #F0EBE0", fontSize:13, color:"#2C2C2C" }}>
                          <span>{ing.name}</span>
                          <span style={{ color:"#fff", background: showRecipe.color+"CC", borderRadius:20, padding:"2px 9px", fontSize:11, flexShrink:0, marginLeft:8 }}>{ing.qty} {ing.unit}</span>
                        </div>
                      ))}
                      {/* Info nutrizionali */}
                      <div style={{ marginTop:16, padding:"10px 12px", background:"#F5F0E8", borderRadius:10 }}>
                        <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:8 }}>Info nutrizionali</div>
                        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
                          <div style={{ textAlign:"center", padding:"8px", background:"#fff", borderRadius:8 }}>
                            <div style={{ fontSize:16, fontWeight:600, color:showRecipe.color }}>{showRecipe.kcal}</div>
                            <div style={{ fontSize:9, color:"#9A8A72", textTransform:"uppercase", letterSpacing:1 }}>Kcal</div>
                          </div>
                          <div style={{ textAlign:"center", padding:"8px", background:"#fff", borderRadius:8 }}>
                            <div style={{ fontSize:16, fontWeight:600, color:showRecipe.color }}>{showRecipe.prep}'</div>
                            <div style={{ fontSize:9, color:"#9A8A72", textTransform:"uppercase", letterSpacing:1 }}>Minuti</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div style={{ padding:"18px 20px" }}>
                      <h3 style={{ fontSize:10, letterSpacing:3, color:"#9A8A72", textTransform:"uppercase", marginBottom:12, marginTop:0 }}>Procedimento</h3>
                      {(showRecipe.steps||[]).map((step,i) => (
                        <div key={i} style={{ display:"flex", gap:12, marginBottom:14, padding:"12px 14px", background: i%2===0 ? "#FDFAF5" : "#fff", borderRadius:10, border:"1.5px solid #EDE6D6" }}>
                          <div style={{ width:26, height:26, borderRadius:"50%", flexShrink:0, background:showRecipe.color, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, color:"#fff", marginTop:1 }}>{i+1}</div>
                          <p style={{ margin:0, fontSize:13, color:"#2C2C2C", lineHeight:1.75 }}>{step}</p>
                        </div>
                      ))}
                      {/* Tips del cuoco */}
                      {showRecipe.tips && (
                        <div style={{ marginTop:16, padding:"14px 16px", background:"#FFF8EC", borderRadius:12, border:"1.5px solid #EDD4A0" }}>
                          <div style={{ fontSize:10, letterSpacing:2, color:"#D4A96A", textTransform:"uppercase", marginBottom:8, fontWeight:600 }}>💡 Consigli del cuoco</div>
                          <p style={{ margin:0, fontSize:12, color:"#6B5D4F", lineHeight:1.7 }}>{showRecipe.tips}</p>
                        </div>
                      )}
                      {/* Note meal prep */}
                      {showRecipe.prepNotes && (
                        <div style={{ marginTop:10, padding:"14px 16px", background:"#E8F5EE", borderRadius:12, border:"1.5px solid #A8C4B4" }}>
                          <div style={{ fontSize:10, letterSpacing:2, color:"#4A7A6A", textTransform:"uppercase", marginBottom:8, fontWeight:600 }}>📦 Preparazione anticipata</div>
                          <p style={{ margin:0, fontSize:12, color:"#4A7A6A", lineHeight:1.7 }}>{showRecipe.prepNotes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <p style={{ color:"#6B5D4F", fontSize:12, marginTop:0 }}>{(wd.meals||[]).length} ricette · {wLabel(activeTab)}</p>
                {!(wd.meals||[]).length ? <div style={{ background:"#fff", borderRadius:14, padding:"28px", textAlign:"center", border:"1.5px solid #EDE6D6", color:"#9A8A72" }}>Genera prima un piano nel Planner.</div> : (
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:12 }}>
                    {(wd.meals||[]).map(meal=>(
                      <div key={meal.id} onClick={()=>setShowRecipe(meal)} style={{ background:"#fff", borderRadius:14, overflow:"hidden", cursor:"pointer", border:"1.5px solid #EDE6D6", transition:"all .18s", boxShadow:"0 2px 8px rgba(0,0,0,.04)" }}
                        onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 8px 24px rgba(0,0,0,.1)"}}
                        onMouseLeave={e=>{e.currentTarget.style.transform="none";e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,.04)"}}>
                        {/* Foto thumbnail */}
                        <div style={{ position:"relative", height:120, overflow:"hidden" }}>
                          <MealImage thumb={meal.video?.thumbHi || meal.video?.thumb} query={meal.imageQuery} name={meal.name} style={{ width:"100%", height:"100%" }} />
                          <div style={{ position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.45) 0%, transparent 50%)" }} />
                          <div style={{ position:"absolute", bottom:6, left:10, fontSize:18 }}>{meal.emoji}</div>
                          {(meal.recipeUrl || meal.video) && (
                            <div style={{ position:"absolute", top:6, right:6, display:"flex", gap:4 }}>
                              {meal.recipeUrl && <span style={{ fontSize:11, background:"rgba(255,255,255,.85)", borderRadius:10, padding:"2px 6px" }}>📖</span>}
                              {meal.video && <span title={meal.video.title} style={{ fontSize:11, background:"rgba(255,255,255,.85)", borderRadius:10, padding:"2px 6px" }}>▶️</span>}
                            </div>
                          )}
                        </div>
                        <div style={{ padding:"10px 12px 8px" }}>
                          <h3 style={{ margin:"0 0 4px", fontSize:12, fontWeight:600, color:"#2C2C2C" }}>{meal.name}</h3>
                          <div style={{ display:"flex", gap:8, marginBottom:6 }}>
                            <span style={{ fontSize:10, color:"#9A8A72" }}>⏱{meal.prep}min</span>
                            <span style={{ fontSize:10, color:"#9A8A72" }}>🔥{meal.kcal}kcal</span>
                          </div>
                          <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
                            {(meal.tags||[]).map(t=><span key={t} style={{ fontSize:9, padding:"1px 7px", borderRadius:20, background:meal.color+"18", color:meal.color }}>{t}</span>)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── SPESA ── */}
        {/* ── PREFERITI ── */}
        {view === "preferiti" && (
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
              <span style={{ color:"#6B5D4F", fontSize:12 }}>
                {preferiti.length} preferiti{scartati.length > 0 ? ` · ${scartati.length} scartati` : ""} — l'AI ne tiene conto ad ogni generazione
              </span>
            </div>

            {preferiti.length === 0 ? (
              <div style={{ background:"#fff", borderRadius:18, padding:"36px 24px", textAlign:"center", border:"1.5px solid #EDE6D6" }}>
                <div style={{ fontSize:40, marginBottom:12 }}>🤍</div>
                <p style={{ color:"#6B5D4F", fontSize:14, marginBottom:6 }}>Nessun piatto tra i preferiti.</p>
                <p style={{ color:"#9A8A72", fontSize:12, margin:0 }}>
                  Clicca il cuore su una ricetta — nel planner, nella scheda o in archivio.<br />
                  Da qui potrai rimetterla in tavola senza rigenerarla.
                </p>
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
                {preferiti.map(({ meal }) => (
                  <div key={voteKey(meal)} style={{ display:"flex", alignItems:"center", gap:12, background:"#fff", borderRadius:14, padding:"12px 14px", border:"1.5px solid #EDE6D6", boxShadow:"0 2px 10px rgba(0,0,0,.05)" }}>
                    <div style={{ width:48, height:48, borderRadius:10, flexShrink:0, overflow:"hidden" }}>
                      <MealImage thumb={meal.video?.thumbHi || meal.video?.thumb} query={meal.imageQuery} name={meal.name} color={meal.color} emoji={meal.emoji} style={{ width:48, height:48 }} />
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:"#2C2C2C", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{meal.name}</div>
                      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:2 }}>
                        <span style={{ fontSize:10, color:"#9A8A72" }}>⏱{meal.prep}min</span>
                        <span style={{ fontSize:10, color:"#9A8A72" }}>🔥{meal.kcal}kcal</span>
                        {meal.video && <span style={{ fontSize:10, color:"#C47A7A" }}>▶️ video</span>}
                      </div>
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => { if (e.target.value) { assegnaPreferito(meal, e.target.value); e.target.value = ""; } }}
                      title="Mettilo in un giorno della settimana, senza rigenerare nulla"
                      style={{ padding:"5px 8px", borderRadius:20, border:"1.5px solid #A8C4B8", background:"transparent", color:"#5A8A70", fontSize:11, cursor:"pointer", fontFamily:"Georgia,serif", flexShrink:0 }}>
                      <option value="">↳ Metti in…</option>
                      {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <button onClick={() => { setShowRecipe(meal); setView("ricette"); }} style={{ padding:"4px 9px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:11, cursor:"pointer", flexShrink:0 }}>Ricetta</button>
                    <VoteButtons meal={meal} vote={voteOf(meal)} onVote={toggleVote} size={17} />
                  </div>
                ))}
              </div>
            )}

            {scartati.length > 0 && (
              <div style={{ marginTop:22 }}>
                <div style={{ fontSize:10, letterSpacing:3, color:"#9A8A72", textTransform:"uppercase", marginBottom:8 }}>Piatti che eviti</div>
                <div style={{ display:"flex", gap:7, flexWrap:"wrap" }}>
                  {scartati.map(({ meal }) => (
                    <span key={voteKey(meal)} style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 10px", borderRadius:20, background:"#F5F2EC", border:"1.5px solid #DDD3C2", fontSize:11, color:"#8A7A66" }}>
                      {meal.name}
                      <button onClick={() => toggleVote(meal, -1)} title="Togli dagli scartati" style={{ background:"transparent", border:"none", cursor:"pointer", color:"#B0A090", fontSize:13, padding:0, lineHeight:1 }}>✕</button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {view === "spesa" && (
          <div>
            {locked && <div style={{ background:"#E8F5EE", border:"1.5px solid #A8C4B4", borderRadius:10, padding:"9px 14px", fontSize:12, color:"#4A7A6A", marginBottom:12 }}>🔒 Lista bloccata — spunte e selezione fisse.</div>}
            {!plannedCount ? (
              <div style={{ background:"#fff", borderRadius:18, padding:"36px", textAlign:"center", border:"1.5px solid #EDE6D6" }}>
                <div style={{ fontSize:40, marginBottom:12 }}>🛒</div>
                <p style={{ color:"#6B5D4F" }}>Pianifica i pasti nel Planner.</p>
                <button onClick={()=>setView("planner")} style={{ padding:"9px 20px", borderRadius:40, border:"none", background:"#2C2C2C", color:"#fff", fontSize:13, cursor:"pointer", fontFamily:"Georgia,serif" }}>Vai al Planner</button>
              </div>
            ) : (
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:8 }}>
                  <span style={{ color:"#6B5D4F", fontSize:12 }}>
                    <strong>{activeSl.length}/{sl.length} prodotti</strong> selezionati
                    {!locked && <span style={{color:"#9A8A72"}}> · clicca per deselezionare</span>}
                  </span>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {!locked && (
                      <>
                        <button onClick={() => setCheckedSl(Object.fromEntries(sl.map(i=>[i.name,true])))} style={{ padding:"5px 10px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:11, cursor:"pointer" }}>✓ Tutti</button>
                        <button onClick={() => setCheckedSl(Object.fromEntries(sl.map(i=>[i.name,false])))} style={{ padding:"5px 10px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:11, cursor:"pointer" }}>✗ Nessuno</button>
                      </>
                    )}
                    <button onClick={() => {
                      const t = "🛒 Lista spesa — "+wLabel(activeTab)+"\n\n"+activeSl.map(i=>"• "+i.name+" — "+i.qty+" "+i.unit).join("\n");
                      navigator.clipboard.writeText(t).then(()=>notify("📋 Copiata ("+activeSl.length+" prodotti)!"));
                    }} style={{ padding:"6px 12px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:12, cursor:"pointer" }}>📋 Copia lista</button>
                    <button onClick={() => {
                      const encoded = encodeURIComponent(JSON.stringify(activeSl));
                      const label = encodeURIComponent(wLabel(activeTab));
                      const apiUrl = window.location.origin+"/api/shopping-list?items="+encoded+"&weekLabel="+label;
                      window.open(apiUrl, "_blank");
                      notify("📤 Lista pronta per Chrome ("+activeSl.length+" prodotti)!");
                    }} style={{ padding:"6px 12px", borderRadius:20, border:"1.5px solid #A8C4B8", background:"transparent", color:"#4A7A6A", fontSize:12, cursor:"pointer" }}>📤 Invia a Chrome</button>
                  </div>
                </div>

                {(() => {
                  // Categorize items by keyword
                  const CATS = [
                    { label:"🥩 Carne e Pesce",    color:"#C4855A", keys:["pollo","carne","tonno","salmone","merluzzo","tacchino","manzo","maiale","gamberett","pesce","prosciutto","pancetta","speck"] },
                    { label:"🥦 Verdure",           color:"#7BAF8E", keys:["zucchine","pomodor","insalata","spinaci","rucola","carote","carota","peperone","cetriolo","cipolla","aglio","broccoli","funghi","melanzane","sedano","finocchio","verdur","lattuga"] },
                    { label:"🌾 Cereali e Legumi",  color:"#D4A96A", keys:["farro","riso","quinoa","pasta","lenticchie","ceci","fagioli","avena","orzo","farina","pane","tortilla","edamame","mais","couscous"] },
                    { label:"🧀 Latticini e Uova",  color:"#8FA656", keys:["feta","parmigiano","mozzarella","yogurt","latte","burro","uova","uovo","formaggio","ricotta","panna"] },
                    { label:"🫙 Condimenti e Altro",color:"#9A8A72", keys:[] },
                  ];
                  function getCategory(name) {
                    const n = name.toLowerCase();
                    for (const cat of CATS.slice(0,-1)) {
                      if (cat.keys.some(k => n.includes(k))) return cat.label;
                    }
                    return CATS[CATS.length-1].label;
                  }
                  // Group items by category
                  const grouped = {};
                  sl.forEach(item => {
                    const cat = getCategory(item.name);
                    if (!grouped[cat]) grouped[cat] = [];
                    grouped[cat].push(item);
                  });
                  const catOrder = CATS.map(c => c.label).filter(l => grouped[l]);
                  return catOrder.map(catLabel => {
                    const catColor = CATS.find(c => c.label === catLabel)?.color || "#9A8A72";
                    const items = grouped[catLabel];
                    return (
                      <div key={catLabel} style={{ marginBottom:10 }}>
                        <div style={{ fontSize:11, fontWeight:600, color:catColor, letterSpacing:1, textTransform:"uppercase", padding:"8px 16px 6px", background:"#fff", borderRadius:"12px 12px 0 0", borderBottom:"1.5px solid #EDE6D6", border:"1.5px solid #EDE6D6" }}>
                          {catLabel} <span style={{color:"#B0A090",fontWeight:400}}>({items.filter(i=>checkedSl[i.name]!==false).length}/{items.length})</span>
                        </div>
                        <div style={{ background:"#fff", borderRadius:"0 0 12px 12px", border:"1.5px solid #EDE6D6", borderTop:"none", overflow:"hidden" }}>
                          {items.map((item, i) => {
                            const checked = checkedSl[item.name] !== false;
                            return (
                              <div key={item.name}
                                onClick={() => { if (!locked) setCheckedSl(prev => ({...prev, [item.name]: !checked})); }}
                                style={{ display:"flex", alignItems:"center", padding:"10px 14px", borderBottom:i<items.length-1?"1px solid #F0EBE0":"none", fontSize:13, gap:10, cursor:locked?"default":"pointer", background:checked?"#fff":"#F8F6F2", transition:"background .15s" }}>
                                <div style={{ width:19, height:19, borderRadius:5, flexShrink:0, border:checked?"none":"1.5px solid #C8BBA8", background:checked?"#7BAF8E":"transparent", display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}>
                                  {checked && <svg width="10" height="8" viewBox="0 0 12 10" fill="none"><path d="M1 5l3.5 3.5L11 1" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                                </div>
                                <span style={{ flex:1, color:checked?"#2C2C2C":"#B0A090", textDecoration:checked?"none":"line-through", transition:"all .15s" }}>{item.name}</span>
                                <span style={{ color:"#9A8A72", fontStyle:"italic", flexShrink:0, fontSize:12 }}>{item.qty} {item.unit}</span>
                                {checked && (
                                  <a href={"https://www.amazon.it/s?k="+encodeURIComponent(item.name)+"&i=amazonfresh"} target="_blank" rel="noreferrer"
                                    onClick={e=>e.stopPropagation()}
                                    title={"Cerca su Amazon Fresh: "+item.name}
                                    style={{ flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", width:24, height:24, borderRadius:6, background:"#FFF3E0", border:"1.5px solid #FFD180", textDecoration:"none", fontSize:12 }}>
                                    🛒
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  });
                })()}


                <div style={{ marginTop:12, padding:"11px 14px", background:"#EDF5F0", borderRadius:10, fontSize:12, color:"#5A8A6E" }}>💡 <strong>Tip:</strong> Cuoci cereali e legumi la domenica sera — si conservano 4-5 giorni in frigo.</div>
              </div>
            )}
          </div>
        )}

        {/* ── ARCHIVIO ── */}
        {view === "archivio" && (
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:8 }}>
              <span style={{ color:"#6B5D4F", fontSize:12 }}>{archive.length} settimane · ❤️ per insegnare i tuoi gusti all'AI</span>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                <button onClick={() => {
                  // Per portare i dati nella versione su claude.ai (Archivio -> Importa).
                  const blob = new Blob([JSON.stringify({ weeks, archive, votes, prefsHistory, activePrefs }, null, 1)], { type:"application/json" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "meal-prep-dati.json";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                  notify("⬇ Dati esportati");
                }} title="Scarica settimane, archivio, cuori e preferenze: si importano nella versione su claude.ai" style={{ padding:"6px 13px", borderRadius:20, border:"1.5px solid #A8C4B8", background:"transparent", color:"#4A7A6A", fontSize:12, cursor:"pointer" }}>⬇ Esporta dati</button>
                <button onClick={() => archiveWeek("current")} style={{ padding:"6px 13px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:12, cursor:"pointer" }}>+ Archivia sett. corrente</button>
              </div>
            </div>

            {!archive.length ? (
              <div style={{ background:"#fff", borderRadius:14, padding:"28px", textAlign:"center", border:"1.5px solid #EDE6D6", color:"#9A8A72", fontSize:13 }}>Nessuna settimana archiviata ancora.</div>
            ) : archiveDetail ? (() => {
              const aw = archive.find(a => a.weekKey === archiveDetail);
              if (!aw) return null;
              return (
                <div>
                  <button onClick={()=>setArchiveDetail(null)} style={{ marginBottom:14, padding:"6px 14px", borderRadius:20, border:"1.5px solid #C8BBA8", background:"transparent", color:"#6B5D4F", fontSize:12, cursor:"pointer" }}>← Archivio</button>
                  <div style={{ fontSize:12, color:"#9A8A72", marginBottom:12 }}>Settimana {aw.weekKey} · ❤️ clicca il cuore sulle ricette preferite</div>
                  <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                    {DAYS.map(day => {
                      const meal = aw.plan[day]; if (!meal) return null;
                      return (
                        <div key={day} style={{ display:"flex", alignItems:"center", gap:12, background:"#fff", borderRadius:12, padding:"11px 14px", border:"1.5px solid #EDE6D6" }}>
                          <div style={{ width:32, height:32, borderRadius:8, background:meal.color+"22", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>{meal.emoji}</div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:12, fontWeight:600, color:"#2C2C2C", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{meal.name}</div>
                            <div style={{ fontSize:10, color:"#9A8A72" }}>{day} · {meal.kcal} kcal · {meal.prep}min</div>
                          </div>
                          <VoteButtons meal={meal} vote={voteOf(meal)} onVote={toggleVote} size={19} />
                        </div>
                      );
                    })}
                  </div>
                  {contaPreferitiSettimana(aw) > 0 && <div style={{ marginTop:14, padding:"11px 14px", background:"#FFF8EC", borderRadius:10, border:"1.5px solid #EDE6D6", fontSize:12, color:"#6B5D4F" }}>❤️ <strong>{contaPreferitiSettimana(aw)}</strong> ricette preferite — l'AI ne terrà conto per i piani futuri.</div>}
                </div>
              );
            })() : (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(210px,1fr))", gap:12 }}>
                {archive.map(aw => (
                  <div key={aw.weekKey} onClick={()=>setArchiveDetail(aw.weekKey)} style={{ background:"#fff", borderRadius:14, padding:"16px", border:"1.5px solid #EDE6D6", cursor:"pointer", transition:"all .18s", boxShadow:"0 2px 8px rgba(0,0,0,.04)" }}
                    onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 8px 24px rgba(0,0,0,.1)"}}
                    onMouseLeave={e=>{e.currentTarget.style.transform="none";e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,.04)"}}>
                    <div style={{ fontSize:10, letterSpacing:2, color:"#9A8A72", textTransform:"uppercase", marginBottom:4 }}>{aw.weekKey}</div>
                    {aw.auto && <div title="Nessun piano viene perso: a settimana finita ci pensa l'app" style={{ display:"inline-block", fontSize:10, color:"#5A8A70", background:"#EAF3EE", border:"1px solid #CFE3D7", borderRadius:20, padding:"1px 8px", marginBottom:5 }}>archiviata da sola</div>}
                    <div style={{ fontSize:13, fontWeight:600, color:"#2C2C2C", marginBottom:6 }}>{DAYS.filter(d=>aw.plan[d]).length} pasti pianificati</div>
                    <div style={{ display:"flex", gap:3, marginBottom:8 }}>{DAYS.map(d=>aw.plan[d]?<span key={d} style={{fontSize:15}}>{aw.plan[d].emoji}</span>:null)}</div>
                    <div style={{ fontSize:11, color:contaPreferitiSettimana(aw)>0?"#C4855A":"#B0A090" }}>{contaPreferitiSettimana(aw)>0?`❤️ ${contaPreferitiSettimana(aw)} preferite`:"Nessuna preferenza"}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>
      <style>{"button:focus{outline:none}*{box-sizing:border-box}"}</style>
    </div>
  );
}
