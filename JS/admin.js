/* admin.js – Console d'administration */

document.addEventListener('DOMContentLoaded', function() {
  renderParticipants();
  renderSegments();
  renderConfig();
  renderStats();

  document.getElementById('exportCSV').addEventListener('click',  function() { exportCSV(getParticipants()); });
  document.getElementById('exportJSON').addEventListener('click', function() { exportJSON(getParticipants()); });
  document.getElementById('exportTXT').addEventListener('click',  function() { exportTXT(getParticipants()); });
  document.getElementById('clearData').addEventListener('click',  clearAllData);
  document.getElementById('addSegment').addEventListener('click', addSegmentRow);
  document.getElementById('saveSegments').addEventListener('click', saveAllSegments);
  document.getElementById('saveConfig').addEventListener('click', saveAllConfig);

  var searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.addEventListener('input', function() { renderParticipants(this.value); });

  /* Navigation par onglets */
  document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.addEventListener('click', function() { switchTab(this.dataset.tab); });
  });
});

/* ─────────── Onglets ─────────── */
function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach(function(p) {
    p.classList.toggle('hidden', p.id !== 'tab-' + name);
  });
}

/* ─────────── Participants ─────────── */
function renderParticipants(filter) {
  filter = (filter || '').toLowerCase();
  var list  = getParticipants().filter(function(p) {
    if (!filter) return true;
    return (p.name || '').toLowerCase().includes(filter) ||
           p.email.toLowerCase().includes(filter) ||
           p.result.toLowerCase().includes(filter);
  });

  document.getElementById('participantCount').textContent = getParticipants().length;
  var tbody = document.getElementById('participantsTbody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Aucune participation trouvée.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(p, i) {
    return '<tr>' +
      '<td>' + esc(p.name || '—') + '</td>' +
      '<td>' + esc(p.email) + '</td>' +
      '<td><span class="badge">' + esc(p.result) + '</span></td>' +
      '<td>' + new Date(p.date).toLocaleString('fr-CA') + '</td>' +
      '<td><button class="btn-icon" onclick="deleteParticipant(' + i + ')" title="Supprimer">✕</button></td>' +
    '</tr>';
  }).join('');
}

function deleteParticipant(index) {
  if (!confirm('Supprimer cette participation ?')) return;
  var list = getParticipants();
  list.splice(index, 1);
  localStorage.setItem(LS_PARTICIPANTS, JSON.stringify(list));
  renderParticipants(document.getElementById('searchInput').value);
  renderStats();
}

function clearAllData() {
  if (!confirm('Supprimer TOUTES les participations ? Cette action est irréversible.')) return;
  localStorage.removeItem(LS_PARTICIPANTS);
  renderParticipants();
  renderStats();
}

/* ─────────── Segments ─────────── */
function renderSegments() {
  var segs = getSegments();
  var container = document.getElementById('segmentsList');
  container.innerHTML = segs.map(function(seg, i) {
    return '<div class="seg-row" data-index="' + i + '">' +
      '<input type="color" class="seg-color" value="' + seg.color + '" title="Couleur">' +
      '<input type="text"   class="seg-label" value="' + esc(seg.label) + '" placeholder="Nom du lot">' +
      '<div class="seg-meta">' +
        '<label>Poids<input type="number" class="seg-prob" value="' + seg.probability + '" min="1" max="100" title="Probabilité (poids relatif)"></label>' +
        '<label>Stock<input type="number" class="seg-stock" value="' + (seg.stock !== null ? seg.stock : '') + '" min="0" placeholder="∞" title="Vide = illimité"></label>' +
      '</div>' +
      '<button class="btn-icon btn-danger" onclick="removeSegRow(this)" title="Supprimer ce lot">✕</button>' +
    '</div>';
  }).join('');
}

function addSegmentRow() {
  var segs = getSegments();
  segs.push({ label: 'Nouveau lot', color: '#6FBF4A', probability: 10, stock: null });
  saveSegments(segs);
  renderSegments();
}

function removeSegRow(btn) {
  var rows = document.querySelectorAll('.seg-row');
  if (rows.length <= 2) { alert('Minimum 2 segments requis.'); return; }
  btn.closest('.seg-row').remove();
}

function saveAllSegments() {
  var rows = document.querySelectorAll('.seg-row');
  var segs = Array.from(rows).map(function(row) {
    var stockVal = row.querySelector('.seg-stock').value;
    return {
      color:       row.querySelector('.seg-color').value,
      label:       row.querySelector('.seg-label').value.trim() || 'Lot',
      probability: parseInt(row.querySelector('.seg-prob').value) || 10,
      stock:       stockVal !== '' ? parseInt(stockVal) : null,
    };
  });
  saveSegments(segs);
  renderStats();
  toast('Segments sauvegardés !');
}

/* ─────────── Configuration couleurs ─────────── */
function renderConfig() {
  var cfg = getConfig();
  document.getElementById('cfgSpin').value   = cfg.spinButtonColor;
  document.getElementById('cfgReset').value  = cfg.resetButtonColor;
  document.getElementById('cfgBg').value     = cfg.bgColor;
  document.getElementById('cfgTitle').value  = cfg.titleColor;
}

function saveAllConfig() {
  saveConfig({
    spinButtonColor:  document.getElementById('cfgSpin').value,
    resetButtonColor: document.getElementById('cfgReset').value,
    bgColor:          document.getElementById('cfgBg').value,
    titleColor:       document.getElementById('cfgTitle').value,
  });
  toast('Configuration sauvegardée !');
}

/* ─────────── Statistiques ─────────── */
function renderStats() {
  var participants = getParticipants();
  var segs = getSegments();
  var counts = {};
  participants.forEach(function(p) { counts[p.result] = (counts[p.result] || 0) + 1; });

  var html = segs.map(function(seg) {
    var won  = counts[seg.label] || 0;
    var tot  = seg.stock !== null ? seg.stock : null;
    var left = tot !== null ? Math.max(0, tot - won) : null;
    var pct  = won + (tot ? '/' + tot : '');
    return '<div class="stat-card">' +
      '<span class="stat-dot" style="background:' + seg.color + '"></span>' +
      '<div class="stat-info">' +
        '<strong>' + esc(seg.label) + '</strong>' +
        '<span>' + won + ' gagné' + (won > 1 ? 's' : '') + '</span>' +
        (tot !== null ? '<span class="stat-stock">Restant : ' + left + ' / ' + tot + '</span>' : '<span class="stat-stock">Stock : ∞</span>') +
      '</div>' +
      '<div class="stat-pct">' + pct + '</div>' +
    '</div>';
  }).join('');

  document.getElementById('statsContainer').innerHTML = html ||
    '<p class="empty-row">Aucune donnée.</p>';
}

/* ─────────── Utilitaires ─────────── */
function toast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 2600);
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
