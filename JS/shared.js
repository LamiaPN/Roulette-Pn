/* shared.js – Données et utilitaires partagés entre index.html et admin.html */

const LS_SEGMENTS     = 'roulette_segments';
const LS_PARTICIPANTS = 'roulette_participants';
const LS_CONFIG       = 'roulette_config';

/* Lots par défaut – modifiables dans admin.html */
const DEFAULT_SEGMENTS = [
  { label: '10% de réduction',        color: '#6FBF4A', probability: 20, stock: null },
  { label: '20% de réduction',        color: '#4A9BDF', probability: 15, stock: null },
  { label: '50% de réduction',        color: '#D64045', probability:  5, stock: 10   },
  { label: 'Rencontrer des experts',  color: '#0B0D0C', probability: 10, stock:  5   },
  { label: 'Apprendre & tirer profit',color: '#8E9490', probability: 25, stock: null },
  { label: '2ème chance',             color: '#F5A623', probability: 15, stock: null },
  { label: 'Vous former -50%',        color: '#58a038', probability: 10, stock: 20   },
];

/* ---------- Segments ---------- */
function getSegments() {
  try {
    const raw = localStorage.getItem(LS_SEGMENTS);
    return raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(DEFAULT_SEGMENTS));
  } catch { return JSON.parse(JSON.stringify(DEFAULT_SEGMENTS)); }
}
function saveSegments(segments) {
  localStorage.setItem(LS_SEGMENTS, JSON.stringify(segments));
}

/* ---------- Participants ---------- */
function getParticipants() {
  try {
    const raw = localStorage.getItem(LS_PARTICIPANTS);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function addParticipant(p) {
  const list = getParticipants();
  list.unshift({ ...p, date: new Date().toISOString() });
  localStorage.setItem(LS_PARTICIPANTS, JSON.stringify(list));
}

/* ---------- Configuration UI ---------- */
function getConfig() {
  const defaults = {
    spinButtonColor:  '#6FBF4A',
    resetButtonColor: '#8E9490',
    bgColor:          '#F4F5F4',
    titleColor:       '#0B0D0C',
  };
  try {
    const raw = localStorage.getItem(LS_CONFIG);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch { return defaults; }
}
function saveConfig(cfg) {
  localStorage.setItem(LS_CONFIG, JSON.stringify(cfg));
}

/* ---------- API stub (remplacer WEBHOOK_URL) ---------- */
function sendToAPI(participant) {
  const WEBHOOK_URL = ''; /* Ex: https://script.google.com/macros/s/xxx/exec */
  if (!WEBHOOK_URL) return Promise.resolve({ ok: true, stub: true });
  return fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(participant),
  });
}

/* ---------- Exports ---------- */
function exportCSV(participants) {
  const BOM  = '﻿';
  const head = ['Nom', 'Email', 'Résultat', 'Date'].join(',');
  const rows = participants.map(p => [
    csvQ(p.name || ''), csvQ(p.email), csvQ(p.result),
    csvQ(new Date(p.date).toLocaleString('fr-CA')),
  ].join(','));
  dlFile(BOM + [head, ...rows].join('\r\n'), 'participants.csv', 'text/csv;charset=utf-8;');
}
function exportJSON(participants) {
  dlFile(JSON.stringify(participants, null, 2), 'participants.json', 'application/json');
}
function exportTXT(participants) {
  const P = (s, n) => String(s || '').padEnd(n).slice(0, n);
  const h = P('Nom', 22) + P('Email', 32) + P('Résultat', 28) + 'Date';
  const rows = participants.map(p =>
    P(p.name || '—', 22) + P(p.email, 32) + P(p.result, 28) +
    new Date(p.date).toLocaleString('fr-CA')
  );
  dlFile([h, '-'.repeat(94), ...rows].join('\n'), 'participants.txt', 'text/plain;charset=utf-8;');
}

function csvQ(v)  { return '"' + String(v).replace(/"/g, '""') + '"'; }
function dlFile(content, name, mime) {
  const a   = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([content], { type: mime })),
    download: name,
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
