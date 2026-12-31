import { NightSkyEngine } from './fireworks.js';
import { RomanticMusicPlayer } from './music.js';

const DRAFT_STORAGE_KEY = 'ny2027_surprise_draft_v1';
const OPENED_STORAGE_KEY = 'ny2027_opened_letters_v1';

const sky = new NightSkyEngine(document.getElementById('sky-canvas'));
const music = new RomanticMusicPlayer();

let appData = null;
let isPreviewMode = false;
let isMidnightReached = false;
let isPreviewMidnight = false;
let countdownTimer = null;
let openedLetters = new Set(JSON.parse(localStorage.getItem(OPENED_STORAGE_KEY) || '[]'));

// DOM references
const draftBanner = document.getElementById('draft-banner');
const lockScreen = document.getElementById('lock-screen');
const lockCard = document.getElementById('lock-card');
const lockTitle = document.getElementById('lock-title');
const lockHint = document.getElementById('lock-hint');
const lockError = document.getElementById('lock-error');
const passcodeForm = document.getElementById('passcode-form');
const passcodeInput = document.getElementById('passcode-input');
const keypad = document.getElementById('keypad');

const mainContent = document.getElementById('main-content');
const heroBadge = document.getElementById('hero-badge');
const heroTitle = document.getElementById('hero-title');
const heroSubtitle = document.getElementById('hero-subtitle');
const countdownPanel = document.getElementById('countdown-panel');
const countdownLabel = document.getElementById('countdown-label');
const cdDays = document.getElementById('cd-days');
const cdHours = document.getElementById('cd-hours');
const cdMins = document.getElementById('cd-mins');
const cdSecs = document.getElementById('cd-secs');

const midnightCard = document.getElementById('midnight-card');
const midnightHeading = document.getElementById('midnight-heading');
const midnightMessage = document.getElementById('midnight-message');

const previewMidnightBtn = document.getElementById('preview-midnight-btn');
const launchFireworkBtn = document.getElementById('launch-firework-btn');
const musicBtn = document.getElementById('music-btn');
const musicIcon = document.getElementById('music-icon');
const envelopesGrid = document.getElementById('envelopes-grid');
const footerCredit = document.getElementById('footer-credit');
const toastEl = document.getElementById('toast');

// Native <dialog> modal & Modern Web Guidance top-layer exit fallback
const letterDialog = document.getElementById('letter-dialog');
const letterCloseBtn = document.getElementById('letter-close-btn');
const letterDateEl = document.getElementById('letter-date');
const letterTitleEl = document.getElementById('letter-title');
const letterPhotoFrame = document.getElementById('letter-photo-frame');
const letterPhotoEl = document.getElementById('letter-photo');
const letterBodyEl = document.getElementById('letter-body');
const letterSignatureEl = document.getElementById('letter-signature');

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeLetterDialog() {
  if (!letterDialog.open) return;
  if (!supportsTopLayerExit()) {
    letterDialog.setAttribute('data-closing', '');
    const animations = letterDialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!letterDialog.hasAttribute('data-closing')) return;
    letterDialog.removeAttribute('data-closing');
  }
  letterDialog.close();
}

// Fallback light-dismiss when <dialog closedby="any"> is unsupported
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  letterDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = outside(e, letterDialog);
  });
  letterDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e, letterDialog)) {
      closeLetterDialog();
    }
  });
}

letterDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeLetterDialog();
});

letterCloseBtn.addEventListener('click', () => closeLetterDialog());

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

async function loadData() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('preview') === '1') {
    isPreviewMode = true;
    const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (rawDraft) {
      try {
        draftBanner.hidden = false;
        previewMidnightBtn.hidden = false;
        return JSON.parse(rawDraft);
      } catch {
        // fall through to live JSON
      }
    }
  }

  const res = await fetch(`./data/surprise.json?v=${Date.now()}`);
  if (!res.ok) throw new Error('Failed to load surprise data');
  return res.json();
}

function updateMusicUi() {
  musicIcon.textContent = music.isPlaying ? '♪' : '🔇';
  musicBtn.classList.toggle('playing', music.isPlaying);
  musicBtn.setAttribute('aria-pressed', String(music.isPlaying));
}

function unlockExperience(startAudio = true) {
  lockScreen.classList.add('unlocked');
  mainContent.classList.add('visible');

  // Celebratory welcome burst
  sky.launchRocket(window.innerWidth * 0.3, window.innerHeight * 0.28, false);
  setTimeout(() => {
    sky.launchRocket(window.innerWidth * 0.7, window.innerHeight * 0.24, true);
  }, 320);

  if (startAudio) {
    music.play().then(updateMusicUi);
  }
}

function renderMidnightState() {
  const celebrate = isMidnightReached || isPreviewMidnight;
  countdownPanel.hidden = celebrate;
  midnightCard.classList.toggle('active', celebrate);
  sky.setCelebrationMode(celebrate);

  if (isMidnightReached || !isPreviewMode) {
    previewMidnightBtn.hidden = true;
  } else {
    previewMidnightBtn.hidden = false;
    previewMidnightBtn.textContent = isPreviewMidnight
      ? '⏳ กลับไปดูเคาท์ดาวน์จริง'
      : '🎆 ทดลองดูตอนเที่ยงคืน';
  }

  renderEnvelopes();
}

function startCountdown() {
  const targetMs = new Date(appData.countdown.targetIso).getTime();

  const updateTick = () => {
    const now = Date.now();
    const diff = targetMs - now;

    if (Number.isNaN(targetMs) || diff <= 0) {
      if (!isMidnightReached) {
        isMidnightReached = true;
        renderMidnightState();
      }
      cdDays.textContent = '00';
      cdHours.textContent = '00';
      cdMins.textContent = '00';
      cdSecs.textContent = '00';
      return;
    }

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    cdDays.textContent = String(days).padStart(2, '0');
    cdHours.textContent = String(hours).padStart(2, '0');
    cdMins.textContent = String(mins).padStart(2, '0');
    cdSecs.textContent = String(secs).padStart(2, '0');
  };

  updateTick();
  clearInterval(countdownTimer);
  countdownTimer = setInterval(updateTick, 1000);
}

function openLetter(letter) {
  const canOpen = !letter.unlockAtMidnight || isMidnightReached || isPreviewMidnight;
  if (!canOpen) {
    showToast('ซองนี้จะปลดล็อกตอนเที่ยงคืนน้า รออีกนิดนะ 🌿✨');
    return;
  }

  openedLetters.add(letter.id);
  localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify([...openedLetters]));
  renderEnvelopes();

  letterDateEl.textContent = letter.date || '';
  letterTitleEl.textContent = letter.title || '';
  letterBodyEl.textContent = letter.body || '';
  letterSignatureEl.textContent = letter.signature
    ? `— ${letter.signature}`
    : `— ${appData.meta.senderName || ''}`;

  if (letter.image) {
    letterPhotoEl.src = letter.image;
    letterPhotoEl.alt = letter.title || 'ภาพความทรงจำของเรา';
    letterPhotoFrame.hidden = false;
  } else {
    letterPhotoEl.removeAttribute('src');
    letterPhotoFrame.hidden = true;
  }

  letterDialog.showModal();
  sky.launchRocket(window.innerWidth * 0.5, window.innerHeight * 0.22, true);
}

function renderEnvelopes() {
  const letters = appData?.letters || [];
  const celebrate = isMidnightReached || isPreviewMidnight;
  envelopesGrid.innerHTML = '';

  letters.forEach((letter, idx) => {
    const isLocked = Boolean(letter.unlockAtMidnight && !celebrate);
    const isOpened = openedLetters.has(letter.id);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'envelope-card';
    if (isLocked) card.classList.add('locked-midnight');
    if (isOpened && !isLocked) card.classList.add('opened');

    const statusText = isLocked
      ? '🔒 เปิดได้ตอนเที่ยงคืน'
      : isOpened
      ? '✓ เปิดอ่านแล้ว'
      : '✨ แตะเพื่อเปิดซอง';

    card.innerHTML = `
      <div class="envelope-visual" aria-hidden="true">
        <div class="envelope-body"></div>
        <div class="envelope-flap"></div>
        <div class="wax-seal">${isLocked ? '🔒' : '🌿'}</div>
      </div>
      <div class="envelope-label">${escapeHtml(letter.label || `ซองที่ 0${idx + 1}`)}</div>
      <h3 class="envelope-title">${escapeHtml(letter.title || 'ข้อความถึงเธอ')}</h3>
      <span class="envelope-status">${statusText}</span>
    `;

    card.addEventListener('click', () => openLetter(letter));
    envelopesGrid.appendChild(card);
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function setupPasscodeGate() {
  const pc = appData.passcode || {};
  if (!pc.enabled || !pc.code) {
    unlockExperience(false);
    return;
  }

  lockTitle.textContent = pc.title || 'ความลับสำหรับคนพิเศษ';
  lockHint.textContent = pc.hint || 'กรอกรหัสลับของเราเพื่อเปิดเซอร์ไพรส์';

  // Hide numeric keypad if passcode contains letters
  const isNumericOnly = /^\d+$/.test(String(pc.code).trim());
  keypad.hidden = !isNumericOnly;

  const verify = () => {
    const entered = passcodeInput.value.trim().toLowerCase();
    const expected = String(pc.code).trim().toLowerCase();
    if (entered === expected) {
      lockError.textContent = '';
      unlockExperience(true);
    } else {
      lockError.textContent = pc.wrongMessage || 'รหัสยังไม่ถูกน้า ลองใหม่อีกที 💛';
      lockCard.classList.remove('shake');
      void lockCard.offsetWidth;
      lockCard.classList.add('shake');
      passcodeInput.select();
    }
  };

  passcodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    verify();
  });

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-key]');
    if (!btn) return;
    const key = btn.dataset.key;
    if (key === 'clear') {
      passcodeInput.value = '';
      lockError.textContent = '';
    } else if (key === 'back') {
      passcodeInput.value = passcodeInput.value.slice(0, -1);
    } else {
      passcodeInput.value += key;
      if (passcodeInput.value.length === String(pc.code).trim().length) {
        verify();
      }
    }
  });
}

async function init() {
  try {
    appData = await loadData();
  } catch (err) {
    console.error(err);
    showToast('ไม่สามารถโหลดข้อมูลเซอร์ไพรส์ได้');
    return;
  }

  document.title = appData.meta?.siteTitle || 'Happy New Year 2027 🌿';
  heroBadge.textContent = `🌿 สำหรับ ${appData.meta?.partnerName || 'คนพิเศษ'} 🌿`;
  heroTitle.textContent = appData.meta?.siteTitle || 'คืนข้ามปี 2027';
  heroSubtitle.textContent = appData.meta?.subtitle || '';
  countdownLabel.textContent = appData.countdown?.label || 'นับถอยหลังสู่ปี 2027';
  midnightHeading.textContent = appData.meta?.midnightHeading || 'Happy New Year 2027';
  midnightMessage.textContent = appData.meta?.midnightMessage || '';
  footerCredit.textContent = `ทำด้วยความตั้งใจจาก ${appData.meta?.senderName || 'เราเอง'} 🌿`;

  music.configure(appData.music);
  updateMusicUi();

  musicBtn.addEventListener('click', async () => {
    await music.toggle();
    updateMusicUi();
  });

  previewMidnightBtn.addEventListener('click', () => {
    isPreviewMidnight = !isPreviewMidnight;
    renderMidnightState();
    showToast(
      isPreviewMidnight
        ? 'เปิดโหมดทดลองเที่ยงคืนแล้ว! ซองลับปลดล็อกแล้วนะ 🎆'
        : 'กลับมาที่เวลาเคาท์ดาวน์จริงแล้ว ⏳'
    );
  });

  launchFireworkBtn.addEventListener('click', () => {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        sky.launchRocket(
          window.innerWidth * (0.2 + Math.random() * 0.6),
          window.innerHeight * (0.15 + Math.random() * 0.3),
          true
        );
      }, i * 180);
    }
  });

  setupPasscodeGate();
  startCountdown();
  renderEnvelopes();
}

init();
