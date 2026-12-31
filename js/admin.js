import { RomanticMusicPlayer, BUILTIN_TRACKS } from './music.js';

const DRAFT_STORAGE_KEY = 'ny2027_surprise_draft_v1';
const GH_SETTINGS_KEY = 'ny2027_gh_settings_v1';

const previewMusic = new RomanticMusicPlayer();
let state = null;

// Elements
const el = {
  partnerName: document.getElementById('partnerName'),
  senderName: document.getElementById('senderName'),
  siteTitle: document.getElementById('siteTitle'),
  subtitle: document.getElementById('subtitle'),
  midnightHeading: document.getElementById('midnightHeading'),
  midnightMessage: document.getElementById('midnightMessage'),
  passcodeEnabled: document.getElementById('passcodeEnabled'),
  passcodeCode: document.getElementById('passcodeCode'),
  passcodeTitle: document.getElementById('passcodeTitle'),
  passcodeHint: document.getElementById('passcodeHint'),
  passcodeWrong: document.getElementById('passcodeWrong'),
  countdownTarget: document.getElementById('countdownTarget'),
  countdownLabel: document.getElementById('countdownLabel'),
  musicMode: document.getElementById('musicMode'),
  builtinTrack: document.getElementById('builtinTrack'),
  builtinTrackWrap: document.getElementById('builtinTrackWrap'),
  customUrl: document.getElementById('customUrl'),
  customUrlWrap: document.getElementById('customUrlWrap'),
  customTitle: document.getElementById('customTitle'),
  customTitleWrap: document.getElementById('customTitleWrap'),
  testMusicBtn: document.getElementById('test-music-btn'),
  lettersList: document.getElementById('letters-list'),
  addLetterBtn: document.getElementById('add-letter-btn'),
  previewBtn: document.getElementById('preview-btn'),
  downloadBtn: document.getElementById('download-btn'),
  downloadBtn2: document.getElementById('download-btn-2'),
  importJsonInput: document.getElementById('import-json-input'),
  resetLiveBtn: document.getElementById('reset-live-btn'),
  ghRepo: document.getElementById('ghRepo'),
  ghToken: document.getElementById('ghToken'),
  publishGhBtn: document.getElementById('publish-gh-btn'),
  ghStatus: document.getElementById('gh-status'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2800);
}

// Convert ISO string to YYYY-MM-DDTHH:mm in GMT+7 (Thailand)
function isoToBangkokLocalInput(isoStr) {
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '2027-01-01T00:00';
  const bkkMs = date.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(bkkMs);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function bangkokLocalInputToIso(localVal) {
  if (!localVal) return '2027-01-01T00:00:00+07:00';
  return `${localVal}:00+07:00`;
}

// Compress uploaded photo on client canvas so JSON stays lightweight & fast on mobile
function compressImageFile(file, maxWidth = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function populateTracks() {
  el.builtinTrack.innerHTML = '';
  BUILTIN_TRACKS.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    el.builtinTrack.appendChild(opt);
  });
}

function syncMusicFieldsVisibility() {
  const isCustom = el.musicMode.value === 'custom';
  el.builtinTrackWrap.hidden = isCustom;
  el.customUrlWrap.hidden = !isCustom;
  el.customTitleWrap.hidden = !isCustom;
}

function fillFormFromState() {
  el.partnerName.value = state.meta?.partnerName || '';
  el.senderName.value = state.meta?.senderName || '';
  el.siteTitle.value = state.meta?.siteTitle || '';
  el.subtitle.value = state.meta?.subtitle || '';
  el.midnightHeading.value = state.meta?.midnightHeading || '';
  el.midnightMessage.value = state.meta?.midnightMessage || '';

  el.passcodeEnabled.checked = state.passcode?.enabled !== false;
  el.passcodeCode.value = state.passcode?.code || '';
  el.passcodeTitle.value = state.passcode?.title || '';
  el.passcodeHint.value = state.passcode?.hint || '';
  el.passcodeWrong.value = state.passcode?.wrongMessage || '';

  el.countdownTarget.value = isoToBangkokLocalInput(state.countdown?.targetIso);
  el.countdownLabel.value = state.countdown?.label || '';

  el.musicMode.value = state.music?.mode || 'builtin';
  el.builtinTrack.value = state.music?.builtinTrack || 'starlight';
  el.customUrl.value = state.music?.customUrl || '';
  el.customTitle.value = state.music?.customTitle || 'เพลงของเรา';
  syncMusicFieldsVisibility();

  renderLettersEditor();
}

function collectStateFromForm() {
  state.meta = {
    partnerName: el.partnerName.value.trim(),
    senderName: el.senderName.value.trim(),
    siteTitle: el.siteTitle.value.trim(),
    subtitle: el.subtitle.value.trim(),
    midnightHeading: el.midnightHeading.value.trim(),
    midnightMessage: el.midnightMessage.value,
  };
  state.passcode = {
    enabled: el.passcodeEnabled.checked,
    code: el.passcodeCode.value.trim(),
    title: el.passcodeTitle.value.trim(),
    hint: el.passcodeHint.value.trim(),
    wrongMessage: el.passcodeWrong.value.trim(),
  };
  state.countdown = {
    targetIso: bangkokLocalInputToIso(el.countdownTarget.value),
    label: el.countdownLabel.value.trim(),
  };
  state.music = {
    mode: el.musicMode.value,
    builtinTrack: el.builtinTrack.value,
    customUrl: el.customUrl.value.trim(),
    customTitle: el.customTitle.value.trim(),
  };
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
  return state;
}

function renderLettersEditor() {
  el.lettersList.innerHTML = '';
  const letters = state.letters || [];

  letters.forEach((letter, idx) => {
    const item = document.createElement('div');
    item.className = 'letter-item';
    item.innerHTML = `
      <div class="letter-item-top">
        <span class="letter-badge">ซองที่ ${idx + 1}: ${escapeHtml(letter.title || 'ยังไม่มีหัวข้อ')}</span>
        <div class="letter-controls">
          <button type="button" class="btn btn-sm" data-act="up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn btn-sm" data-act="down" ${idx === letters.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="btn btn-sm btn-danger" data-act="delete">ลบซอง</button>
        </div>
      </div>

      <div class="form-grid">
        <div class="field">
          <label>ป้ายกำกับบนซอง</label>
          <input type="text" data-field="label" value="${escapeAttr(letter.label || '')}" placeholder="เช่น ซองที่ 01">
        </div>
        <div class="field">
          <label>วันที่ / คำโปรยเล็ก</label>
          <input type="text" data-field="date" value="${escapeAttr(letter.date || '')}" placeholder="เช่น 31 ธันวาคม 2026">
        </div>
        <div class="field full">
          <label>หัวข้อจดหมาย</label>
          <input type="text" data-field="title" value="${escapeAttr(letter.title || '')}" placeholder="เช่น ขอบคุณสำหรับปี 2026 นะ">
        </div>
        <div class="field full">
          <label>เนื้อความในซอง</label>
          <textarea data-field="body" placeholder="เขียนข้อความดีๆ ที่นี่...">${escapeHtml(letter.body || '')}</textarea>
        </div>
        <div class="field">
          <label>ลงท้าย (ลายเซ็น)</label>
          <input type="text" data-field="signature" value="${escapeAttr(letter.signature || '')}" placeholder="เช่น ด้วยความปรารถนาดี">
        </div>
        <div class="field" style="justify-content:center;">
          <label class="checkbox-row">
            <input type="checkbox" data-field="unlockAtMidnight" ${letter.unlockAtMidnight ? 'checked' : ''}>
            <span>🔒 ล็อกซองนี้ไว้เปิดตอนเที่ยงคืน</span>
          </label>
        </div>
        <div class="field full">
          <label>รูปภาพประกอบในจดหมาย (ไม่บังคับ)</label>
          <div class="photo-upload-row">
            ${letter.image ? `<img class="photo-preview" src="${escapeAttr(letter.image)}" alt="ตัวอย่างรูป">` : ''}
            <label class="btn btn-sm" style="cursor:pointer;">
              📷 อัปโหลดรูปจากเครื่อง
              <input type="file" accept="image/*" data-act="upload-img" hidden>
            </label>
            ${letter.image ? `<button type="button" class="btn btn-sm btn-danger" data-act="remove-img">ลบรูป</button>` : ''}
            <input type="url" data-field="imageUrl" placeholder="หรือวางลิงก์รูป (https://...)" value="${letter.image && letter.image.startsWith('http') ? escapeAttr(letter.image) : ''}" style="flex:1;min-width:200px;">
          </div>
        </div>
      </div>
    `;

    // Field bindings
    item.addEventListener('input', (e) => {
      const f = e.target.dataset.field;
      if (!f) return;
      if (f === 'imageUrl') {
        letter.image = e.target.value.trim();
      } else if (f === 'unlockAtMidnight') {
        letter.unlockAtMidnight = e.target.checked;
      } else {
        letter[f] = e.target.value;
      }
      if (f === 'title') {
        item.querySelector('.letter-badge').textContent = `ซองที่ ${idx + 1}: ${letter.title || 'ยังไม่มีหัวข้อ'}`;
      }
      collectStateFromForm();
    });

    item.addEventListener('change', async (e) => {
      if (e.target.dataset.act === 'upload-img') {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showToast('กำลังย่อขนาดรูปภาพให้โหลดไว...');
          const dataUrl = await compressImageFile(file);
          letter.image = dataUrl;
          collectStateFromForm();
          renderLettersEditor();
          showToast('เพิ่มรูปภาพเรียบร้อยแล้ว ✨');
        } catch (err) {
          showToast(err.message || 'อัปโหลดรูปไม่สำเร็จ');
        }
      }
    });

    item.addEventListener('click', (e) => {
      const act = e.target.dataset.act;
      if (!act) return;
      if (act === 'up' && idx > 0) {
        [letters[idx - 1], letters[idx]] = [letters[idx], letters[idx - 1]];
        collectStateFromForm();
        renderLettersEditor();
      } else if (act === 'down' && idx < letters.length - 1) {
        [letters[idx + 1], letters[idx]] = [letters[idx], letters[idx + 1]];
        collectStateFromForm();
        renderLettersEditor();
      } else if (act === 'delete') {
        if (confirm(`ต้องการลบ "${letter.title || 'ซองนี้'}" ใช่ไหม?`)) {
          letters.splice(idx, 1);
          collectStateFromForm();
          renderLettersEditor();
        }
      } else if (act === 'remove-img') {
        letter.image = '';
        collectStateFromForm();
        renderLettersEditor();
      }
    });

    el.lettersList.appendChild(item);
  });
}

function escapeHtml(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replaceAll('"', '&quot;');
}

function downloadJson() {
  const data = collectStateFromForm();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'surprise.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('ดาวน์โหลดไฟล์ surprise.json แล้ว ⬇');
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function publishToGitHub() {
  const repo = el.ghRepo.value.trim();
  const token = el.ghToken.value.trim();
  if (!repo || !token) {
    el.ghStatus.className = 'status-msg err';
    el.ghStatus.textContent = 'กรุณากรอกชื่อ Repository และ GitHub Token ก่อนครับ';
    return;
  }

  localStorage.setItem(GH_SETTINGS_KEY, JSON.stringify({ repo, token }));
  const data = collectStateFromForm();
  const apiUrl = `https://api.github.com/repos/${repo}/contents/data/surprise.json`;

  el.publishGhBtn.disabled = true;
  el.ghStatus.className = 'status-msg';
  el.ghStatus.textContent = 'กำลังบันทึกขึ้น GitHub...';

  try {
    // 1. Fetch current file SHA
    let sha = undefined;
    const getRes = await fetch(apiUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    // 2. Commit updated data/surprise.json
    const contentB64 = toBase64Utf8(JSON.stringify(data, null, 2) + '\n');
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Update New Year 2027 surprise content via Admin panel',
        content: contentB64,
        sha,
      }),
    });

    if (!putRes.ok) {
      const errBody = await putRes.json().catch(() => ({}));
      throw new Error(errBody.message || `GitHub API Error (${putRes.status})`);
    }

    el.ghStatus.className = 'status-msg ok';
    el.ghStatus.textContent = '✅ บันทึกขึ้น GitHub เรียบร้อยแล้ว! เว็บออนไลน์จะอัปเดตภายใน ~30 วินาที';
    showToast('อัปเดตเว็บออนไลน์สำเร็จแล้ว 🚀');
  } catch (err) {
    el.ghStatus.className = 'status-msg err';
    el.ghStatus.textContent = `❌ ไม่สำเร็จ: ${err.message}`;
  } finally {
    el.publishGhBtn.disabled = false;
  }
}

async function loadLiveJson() {
  const res = await fetch(`./data/surprise.json?v=${Date.now()}`);
  if (!res.ok) throw new Error('โหลดข้อมูลไม่สำเร็จ');
  return res.json();
}

async function init() {
  populateTracks();

  // Restore saved GitHub settings (browser local only)
  try {
    const savedGh = JSON.parse(localStorage.getItem(GH_SETTINGS_KEY) || '{}');
    if (savedGh.repo) el.ghRepo.value = savedGh.repo;
    if (savedGh.token) el.ghToken.value = savedGh.token;
  } catch {
    // ignore
  }

  // Load draft if exists, else live JSON
  const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
  if (rawDraft) {
    try {
      state = JSON.parse(rawDraft);
    } catch {
      state = await loadLiveJson();
    }
  } else {
    state = await loadLiveJson();
  }

  fillFormFromState();

  // Live auto-save draft on form changes
  document.querySelectorAll('input, textarea, select').forEach((input) => {
    if (input.id === 'ghRepo' || input.id === 'ghToken' || input.id === 'import-json-input') return;
    input.addEventListener('input', () => collectStateFromForm());
    input.addEventListener('change', () => {
      if (input.id === 'musicMode') syncMusicFieldsVisibility();
      collectStateFromForm();
    });
  });

  el.addLetterBtn.addEventListener('click', () => {
    state.letters = state.letters || [];
    const n = state.letters.length + 1;
    state.letters.push({
      id: `letter-${Date.now()}`,
      label: `ซองที่ ${String(n).padStart(2, '0')}`,
      title: 'ข้อความใหม่ถึงเธอ 🌿',
      date: 'ปีใหม่ 2027',
      unlockAtMidnight: false,
      image: '',
      body: 'เขียนข้อความดีๆ ที่นี่...',
      signature: state.meta?.senderName || 'ด้วยความปรารถนาดี',
    });
    collectStateFromForm();
    renderLettersEditor();
    showToast('เพิ่มซองจดหมายใหม่แล้ว ✉️');
  });

  el.testMusicBtn.addEventListener('click', async () => {
    collectStateFromForm();
    previewMusic.configure(state.music);
    const playing = await previewMusic.toggle();
    el.testMusicBtn.textContent = playing ? '⏹ หยุดเพลง' : '♪ ทดลองฟังเพลง';
  });

  el.previewBtn.addEventListener('click', () => {
    collectStateFromForm();
    window.open('./index.html?preview=1', '_blank');
  });

  el.downloadBtn.addEventListener('click', downloadJson);
  el.downloadBtn2.addEventListener('click', downloadJson);

  el.importJsonInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = JSON.parse(reader.result);
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
        fillFormFromState();
        showToast('นำเข้าไฟล์เรียบร้อยแล้ว ✨');
      } catch {
        showToast('ไฟล์ JSON ไม่ถูกต้อง');
      }
    };
    reader.readAsText(file);
  });

  el.resetLiveBtn.addEventListener('click', async () => {
    if (!confirm('รีเซ็ตข้อมูลในหน้า Admin กลับไปใช้ข้อมูลล่าสุดที่อยู่บนเว็บ?')) return;
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    state = await loadLiveJson();
    fillFormFromState();
    showToast('รีเซ็ตกลับเป็นข้อมูลล่าสุดแล้ว');
  });

  el.publishGhBtn.addEventListener('click', publishToGitHub);
}

init();
