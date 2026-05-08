/* app.js – Logique de la roulette interactive */

document.addEventListener('DOMContentLoaded', () => {
  const canvas     = document.getElementById('wheelCanvas');
  const ctx        = canvas.getContext('2d');
  const spinBtn    = document.getElementById('spinBtn');
  const resetBtn   = document.getElementById('resetBtn');
  const emailInput = document.getElementById('emailInput');
  const nameInput  = document.getElementById('nameInput');
  const errorMsg   = document.getElementById('errorMsg');
  const resultBox  = document.getElementById('resultBox');
  const resultText = document.getElementById('resultText');
  const winSound      = document.getElementById('winSound');
const winPopup      = document.getElementById('winPopup');
const popupResult   = document.getElementById('popupResult');
const closePopupBtn = document.getElementById('closePopupBtn');

  let segments   = getSegments();
  let rotation   = 0;
  let isSpinning = false;
  let animId     = null;

  applyConfig();
  resizeCanvas();
  window.addEventListener('resize', debounce(resizeCanvas, 160));
  spinBtn.addEventListener('click', onSpin);
  resetBtn.addEventListener('click', onReset);
  emailInput.addEventListener('input', clearError);
  closePopupBtn.addEventListener('click', () => {
  winPopup.classList.add('hidden');
});

  /* ── Config ── */
  function applyConfig() {
    const cfg = getConfig();
    spinBtn.style.background  = cfg.spinButtonColor;
    resetBtn.style.background = cfg.resetButtonColor;
    document.body.style.background = cfg.bgColor;
    const title = document.querySelector('.card-title');
    if (title) title.style.color = cfg.titleColor;
  }

  /* ── Redimensionnement ── */
  function resizeCanvas() {
    const maxSize = Math.min(canvas.parentElement.clientWidth, 500);
    canvas.width  = maxSize;
    canvas.height = maxSize;
    segments = getSegments();
    drawWheel();
  }

  /* ── Dessin de la roue ── */
  function drawWheel() {
    const S  = canvas.width;
    const cx = S / 2, cy = S / 2, r = S / 2 - 8;
    ctx.clearRect(0, 0, S, S);

    const total = segments.reduce((s, g) => s + (g.probability || 1), 0);
    let angle   = rotation - Math.PI / 2; /* départ en haut (12h) */

    segments.forEach(function(seg) {
      var slice = (2 * Math.PI * (seg.probability || 1)) / total;

      /* Fond du segment */
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle   = seg.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth   = 2;
      ctx.stroke();

      /* Texte */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle + slice / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = contrastColor(seg.color);
      var fs = Math.max(10, Math.min(14, S / 30));
      ctx.font = '600 ' + fs + 'px Inter, Arial, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur  = 3;
      drawLines(seg.label, r - 14, 0, r * 0.54, fs + 3);
      ctx.restore();

      angle += slice;
    });

    /* Cercle central */
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, 2 * Math.PI);
    ctx.fillStyle   = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur  = 10;
    ctx.fill();
    ctx.shadowBlur  = 0;
  }

  /* Texte multi-lignes dans le segment (ctx déjà positionné et tourné) */
  function drawLines(text, x, y, maxW, lineH) {
    var words = text.split(' ');
    var lines = [];
    var line  = '';
    words.forEach(function(w) {
      var t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; }
      else line = t;
    });
    if (line) lines.push(line);
    var top = y - (lines.length * lineH) / 2;
    lines.forEach(function(l, i) { ctx.fillText(l, x, top + i * lineH + lineH * 0.75); });
  }

  /* Noir ou blanc selon luminosité du fond */
  function contrastColor(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return '#fff';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return r * 0.299 + g * 0.587 + b * 0.114 > 145 ? '#0B0D0C' : '#FFFFFF';
  }

  /* ── Validation ── */
  function validate() {
    var v = emailInput.value.trim();
    if (!v) { showError('Veuillez entrer votre adresse email.'); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { showError('Adresse email invalide.'); return false; }
    return true;
  }

  /* ── Lancer la rotation ── */
  function onSpin() {
    if (isSpinning || !validate()) return;

    resultBox.classList.add('hidden');
    isSpinning           = true;
    spinBtn.disabled     = true;
    spinBtn.textContent  = 'En cours…';

    var winIndex = weightedRandom(segments);
    var target   = computeTarget(winIndex);
    var dur      = 4500 + Math.random() * 1500;
    var t0       = performance.now();
    var r0       = rotation;

    function tick(now) {
      var p  = Math.min((now - t0) / dur, 1);
      rotation = r0 + (target - r0) * easeOut(p);
      drawWheel();
      if (p < 1) {
        animId = requestAnimationFrame(tick);
      } else {
        rotation         = target;
        isSpinning       = false;
        spinBtn.disabled = false;
        spinBtn.textContent = 'Tourner';
        onResult(segments[winIndex]);
      }
    }
    animId = requestAnimationFrame(tick);
  }

  /* Angle cible pour que le segment gagnant arrive sous le pointeur (haut, 12h) */
  function computeTarget(winIndex) {
    var total = segments.reduce(function(s, g) { return s + (g.probability || 1); }, 0);
    var acc = 0;
    for (var i = 0; i < winIndex; i++) acc += (2 * Math.PI * segments[i].probability) / total;
    var slice  = (2 * Math.PI * segments[winIndex].probability) / total;
    var margin = slice * 0.15;
    var landAt = acc + margin + Math.random() * (slice - 2 * margin);

    /* rotation + landAt ≡ 0 (mod 2π) */
    var extraSpins = 5 + Math.floor(Math.random() * 4);
    var minTarget  = rotation + extraSpins * 2 * Math.PI;
    return Math.ceil((minTarget + landAt) / (2 * Math.PI)) * 2 * Math.PI - landAt;
  }

  function weightedRandom(segs) {
    var total = segs.reduce(function(s, g) { return s + (g.probability || 1); }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < segs.length; i++) { r -= segs[i].probability || 1; if (r <= 0) return i; }
    return segs.length - 1;
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  /* ─────────────────────────────
   CONFETTIS PLEIN ÉCRAN
───────────────────────────── */

function launchConfetti() {
  const duration = 4000;
  const animationEnd = Date.now() + duration;
  const defaults = {
    startVelocity: 30,
    spread: 360,
    ticks: 140,
    zIndex: 9999};

  function randomInRange(min, max) {
    return Math.random() * (max - min) + min;}
  const interval = setInterval(function() {
    const timeLeft = animationEnd - Date.now();
    if (timeLeft <= 0) {
      clearInterval(interval);
      return;}

    const particleCount = 300 * (timeLeft / duration);
     /* CONFETTIS PARTOUT SUR L'ÉCRAN */
    confetti(Object.assign({}, defaults, {particleCount,origin: {
      x: randomInRange(0, 1),
        y: randomInRange(0, 0.2)
      }
    }));

  }, 180);
}


  /* ── Résultat ── */
  function onResult(seg) {

  resultText.textContent = seg.label;

  resultBox.classList.remove('hidden');

  resultBox.scrollIntoView({

    behavior: 'smooth',

    block: 'nearest'
  });
/* ─────────────────────────────
   POPUP GAGNANT
───────────────────────────── */

function showWinPopup(text) {

  popupResult.textContent = text;

  winPopup.classList.remove('hidden');
}



    
  /* ─────────────────────────────
     PAS DE CONFETTI POUR :
     - 2eme chance
     - merci
  ───────────────────────────── */

  const label = seg.label.toLowerCase();

  const excluded = [

    '2eme chance',
    '2ème chance',
      ];

  const shouldCelebrate = !excluded.some(word =>
    label.includes(word)
  );

  if (shouldCelebrate) {

  launchConfetti();

  if (winSound) {

    winSound.currentTime = 0;

    winSound.play().catch(() => {});
  }

  showWinPopup(seg.label);
}
  /* ───────────────────────────── */

  var p = {

    name: nameInput
      ? nameInput.value.trim()
      : '',

    email: emailInput.value.trim(),

    result: seg.label,
  };

  addParticipant(p);

  sendToAPI(p).catch(function() {});
}

  /* ── Réinitialiser ── */
  function onReset() {
    if (animId) cancelAnimationFrame(animId);
    isSpinning           = false;
    spinBtn.disabled     = false;
    spinBtn.textContent  = 'Tourner';
    emailInput.value     = '';
    if (nameInput) nameInput.value = '';
    rotation = 0;
    resultBox.classList.add('hidden');
    clearError();
    drawWheel();
  }

  function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.classList.remove('hidden');
    emailInput.setAttribute('aria-invalid', 'true');
    emailInput.focus();
  }
  function clearError() {
    errorMsg.textContent = '';
    errorMsg.classList.add('hidden');
    emailInput.removeAttribute('aria-invalid');
  }
  function debounce(fn, ms) {
    var t; return function() { var a = arguments; clearTimeout(t); t = setTimeout(function() { fn.apply(null, a); }, ms); };
  }
});
