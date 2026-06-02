/* ============================================================
   FINPLAN — script.js
   ============================================================ */

'use strict';

/* ===== UTILS ===== */
function fmtRupiah(num) {
  if (isNaN(num) || num === null || num === undefined) return 'Rp0';
  return 'Rp' + Math.round(num).toLocaleString('id-ID');
}

function parseRupiah(str) {
  return parseFloat(str.toString().replace(/\./g, '').replace(',', '.')) || 0;
}

function calcFV(principal, monthly, rateAnnual, years) {
  const months = Math.round(years * 12);
  const r = rateAnnual / 100 / 12;
  let fvPrincipal, fvMonthly;
  if (r === 0) {
    fvPrincipal = principal;
    fvMonthly  = monthly * months;
  } else {
    fvPrincipal = principal * Math.pow(1 + r, months);
    fvMonthly  = monthly * ((Math.pow(1 + r, months) - 1) / r);
  }
  return fvPrincipal + fvMonthly;
}

function showError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

function clearError(id) {
  const el = document.getElementById(id);
  if (el) el.textContent = '';
}

function validatePositive(val, errId, label) {
  if (!val && val !== 0) { showError(errId, `${label} wajib diisi.`); return false; }
  if (val < 0) { showError(errId, `${label} tidak boleh negatif.`); return false; }
  if (val === 0 && label !== 'Dana yang dimiliki saat ini' && label !== 'Investasi bulanan') {
    showError(errId, `${label} tidak boleh 0.`); return false;
  }
  clearError(errId);
  return true;
}

/* Currency input auto-format */
function formatCurrencyInput(el) {
  let raw = el.value.replace(/\D/g, '');
  if (!raw) { el.value = ''; return; }
  el.value = parseInt(raw, 10).toLocaleString('id-ID');
}

function getCurrencyValue(id) {
  return parseFloat(document.getElementById(id).value.replace(/\./g, '').replace(',', '.')) || 0;
}

function getNumValue(id) {
  return parseFloat(document.getElementById(id).value) || 0;
}

/* Attach currency formatters on load */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.currency-input').forEach(el => {
    el.addEventListener('input', () => formatCurrencyInput(el));
  });
  buildNikahCostGrid();
  setupProgressiveDisclosure();
});

/* ===== PAGE NAVIGATION ===== */
function openCalculator(type) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('backBtn').classList.add('visible');

  const map = {
    pensiun: 'pensiunPage',
    nikah: 'nikahPage',
    kendaraan: 'kendaraanPage',
    investasi: 'investasiPage',
  };
  const page = document.getElementById(map[type]);
  if (page) { page.classList.add('active'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
}

function goHome() {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('homePage').classList.add('active');
  document.getElementById('backBtn').classList.remove('visible');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== RESET ===== */
function resetCalc(type) {
  const map = {
    pensiun: pensiunSteps,
    nikah: nikahSteps,
    kendaraan: kendaraanSteps,
    investasi: investasiSteps,
  };
  const steps = map[type];
  if (!steps) return;

  // Hide all steps except the first
  steps.forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active');
    if (i === 0) el.classList.add('active');
  });

  // Clear all inputs in the section
  const pageMap = {
    pensiun: 'pensiunPage',
    nikah: 'nikahPage',
    kendaraan: 'kendaraanPage',
    investasi: 'investasiPage',
  };
  const page = document.getElementById(pageMap[type]);
  page.querySelectorAll('input').forEach(el => el.value = '');
  page.querySelectorAll('.error-msg').forEach(el => el.textContent = '');

  // Special resets
  if (type === 'nikah') {
    applyTemplate('ekonomis');
    document.getElementById('k-dpBox') && (document.getElementById('k-dpBox').style.display = 'none');
    updateNikahTotal();
  }
  if (type === 'kendaraan') {
    const box = document.getElementById('k-dpBox');
    if (box) box.style.display = 'none';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== PROGRESSIVE DISCLOSURE ===== */
const pensiunSteps = ['p-s1','p-s2','p-s3','p-s4','p-intermediate','p-result'];
const nikahSteps   = ['n-s0','n-s1','n-s2','n-s3','n-intermediate','n-result'];
const kendaraanSteps = ['k-s1','k-s2','k-s3','k-s4','k-intermediate','k-result'];
const investasiSteps = ['i-s1','i-s2','i-s3','i-s4','i-s5','i-result'];

// Input → next step pairs
const progressionMap = {
  'p-bulanan':     { nextId: 'p-s2', errId: 'p-bulanan-err', label: 'Pengeluaran bulanan', type: 'currency' },
  'p-usiaNow':     { nextId: 'p-s3', errId: 'p-usiaNow-err', label: 'Usia sekarang', type: 'number' },
  'p-usiaRetire':  { nextId: 'p-s4', errId: 'p-usiaRetire-err', label: 'Usia pensiun', type: 'number' },
  'p-danaAwal':    { nextId: 'p-s6', errId: 'p-danaAwal-err', label: 'Dana awal', type: 'currency', parent: 'p-intermediate' },
  'p-bulanInv':    { nextId: 'p-s7', errId: 'p-bulanInv-err', label: 'Investasi bulanan', type: 'currency', parent: 'p-intermediate' },

  'n-tahun':       { nextId: 'n-s3', errId: 'n-tahun-err', label: 'Tahun menikah', type: 'number' },
  'n-danaAwal':    { nextId: 'n-s5', errId: 'n-danaAwal-err', label: 'Dana awal', type: 'currency', parent: 'n-intermediate' },
  'n-bulanInv':    { nextId: 'n-s6', errId: 'n-bulanInv-err', label: 'Investasi bulanan', type: 'currency', parent: 'n-intermediate' },

  'k-tahun':       { nextId: 'k-s2', errId: 'k-tahun-err', label: 'Tahun pembelian', type: 'number' },
  'k-harga':       { nextId: 'k-s3', errId: 'k-harga-err', label: 'Harga kendaraan', type: 'currency' },
  'k-danaAwal':    { nextId: 'k-s6', errId: 'k-danaAwal-err', label: 'Dana awal', type: 'currency', parent: 'k-intermediate' },
  'k-bulanInv':    { nextId: 'k-s7', errId: 'k-bulanInv-err', label: 'Investasi bulanan', type: 'currency', parent: 'k-intermediate' },

  'i-target':      { nextId: 'i-s2', errId: 'i-target-err', label: 'Target dana', type: 'currency' },
  'i-tahun':       { nextId: 'i-s3', errId: 'i-tahun-err', label: 'Waktu target', type: 'number' },
  'i-danaAwal':    { nextId: 'i-s4', errId: 'i-danaAwal-err', label: 'Dana awal', type: 'currency' },
  'i-bulanInv':    { nextId: 'i-s5', errId: 'i-bulanInv-err', label: 'Investasi bulanan', type: 'currency' },
};

function revealStep(nextId, parentId) {
  const el = document.getElementById(nextId);
  if (!el) return;
  // If the next step is inside a parent container, just add active
  el.classList.add('active');
  setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 80);
}

function setupProgressiveDisclosure() {
  Object.keys(progressionMap).forEach(inputId => {
    const config = progressionMap[inputId];
    const el = document.getElementById(inputId);
    if (!el) return;

    el.addEventListener('change', () => {
      const val = config.type === 'currency' ? getCurrencyValue(inputId) : getNumValue(inputId);

      // Special: k-dp needs its own handler
      if (inputId === 'k-dp') return;

      if (val === null || val === undefined || el.value.trim() === '') {
        showError(config.errId, `${config.label} wajib diisi.`);
        return;
      }
      if (val < 0) {
        showError(config.errId, `${config.label} tidak boleh negatif.`);
        return;
      }
      clearError(config.errId);

      revealStep(config.nextId, config.parentId || null);
    });

    el.addEventListener('keydown', e => {
      if (e.key === 'Enter') el.dispatchEvent(new Event('change'));
    });
  });

  // k-dp special
  const kdp = document.getElementById('k-dp');
  if (kdp) {
    kdp.addEventListener('input', updateKendaraanDP);
    kdp.addEventListener('change', () => {
      const v = getNumValue('k-dp');
      if (!v || v < 0) { showError('k-dp-err', 'Persentase DP wajib diisi.'); return; }
      if (v > 100) { showError('k-dp-err', 'Tidak boleh lebih dari 100%.'); return; }
      clearError('k-dp-err');
      revealStep('k-s4');
    });
    kdp.addEventListener('keydown', e => { if (e.key === 'Enter') kdp.dispatchEvent(new Event('change')); });
  }

  // p-inflasi just needs to show button, already visible in step
}

/* ===== KENDARAAN DP AUTO CALC ===== */
function updateKendaraanDP() {
  const harga = getCurrencyValue('k-harga');
  const dp = getNumValue('k-dp');
  if (!harga || !dp) { document.getElementById('k-dpBox').style.display = 'none'; return; }
  const dpAmt = harga * dp / 100;
  const kkb = harga - dpAmt;
  document.getElementById('k-dpNow').textContent = fmtRupiah(dpAmt);
  document.getElementById('k-kkbPokok').textContent = fmtRupiah(kkb);
  document.getElementById('k-dpBox').style.display = 'block';
}

/* ===== NIKAH COST GRID ===== */
const costItems = [
  { key: 'venue',     label: 'Venue / Gedung' },
  { key: 'mc',        label: 'MC' },
  { key: 'wo',        label: 'Wedding Organizer' },
  { key: 'makeup',    label: 'Makeup' },
  { key: 'pakaian',   label: 'Pakaian / Seragam' },
  { key: 'mahar',     label: 'Mahar' },
  { key: 'dok',       label: 'Dokumentasi' },
  { key: 'musik',     label: 'Music / Entertainment' },
  { key: 'dekor',     label: 'Dekorasi' },
  { key: 'catering',  label: 'Catering' },
  { key: 'souvenir',  label: 'Souvenir' },
  { key: 'undangan',  label: 'Undangan' },
  { key: 'lainnya',   label: 'Lain-lain' },
];

const templates = {
  ekonomis: { venue:3000000, mc:500000, wo:2000000, makeup:1000000, pakaian:2000000, mahar:1000000, dok:2000000, musik:1500000, dekor:2000000, catering:15000000, souvenir:2000000, undangan:500000, lainnya:1000000 },
  standar:  { venue:20000000, mc:3000000, wo:15000000, makeup:5000000, pakaian:10000000, mahar:5000000, dok:10000000, musik:8000000, dekor:15000000, catering:60000000, souvenir:8000000, undangan:2000000, lainnya:5000000 },
  sultan:   { venue:100000000, mc:15000000, wo:80000000, makeup:20000000, pakaian:50000000, mahar:25000000, dok:50000000, musik:40000000, dekor:80000000, catering:300000000, souvenir:30000000, undangan:10000000, lainnya:20000000 },
};

function buildNikahCostGrid() {
  const grid = document.getElementById('nikahCostGrid');
  if (!grid) return;
  grid.innerHTML = costItems.map(item => `
    <div class="cost-item">
      <div class="cost-item-label">${item.label}</div>
      <input type="text" id="n-cost-${item.key}" class="cost-item-input currency-input" placeholder="0" autocomplete="off" oninput="updateNikahTotal()" />
    </div>
  `).join('');

  // attach formatters
  grid.querySelectorAll('.currency-input').forEach(el => {
    el.addEventListener('input', () => { formatCurrencyInput(el); updateNikahTotal(); });
  });

  applyTemplate('ekonomis');
}

function applyTemplate(name) {
  // Update active state
  document.querySelectorAll('.template-btn').forEach(b => b.classList.remove('active-tmpl'));
  const btn = document.querySelector(`[data-template="${name}"]`);
  if (btn) btn.classList.add('active-tmpl');

  const tmpl = templates[name];
  costItems.forEach(item => {
    const el = document.getElementById(`n-cost-${item.key}`);
    if (el) {
      el.value = tmpl[item.key].toLocaleString('id-ID');
    }
  });
  updateNikahTotal();
}

function updateNikahTotal() {
  let total = 0;
  costItems.forEach(item => {
    const el = document.getElementById(`n-cost-${item.key}`);
    if (el) total += parseFloat(el.value.replace(/\./g, '').replace(',', '.')) || 0;
  });
  const el = document.getElementById('n-totalNow');
  if (el) el.textContent = fmtRupiah(total);
}

function getNikahTotal() {
  let total = 0;
  costItems.forEach(item => {
    const el = document.getElementById(`n-cost-${item.key}`);
    if (el) total += parseFloat(el.value.replace(/\./g, '').replace(',', '.')) || 0;
  });
  return total;
}

/* ===== NIKAH STEP 2 (after cost grid) ===== */
function nikahStep2() {
  const total = getNikahTotal();
  if (total <= 0) { alert('Mohon isi minimal satu komponen biaya.'); return; }
  revealStep('n-s2');
}

/* ===== PENSIUN CALCULATORS ===== */
function calcPensiunIntermediate() {
  const bulanan   = getCurrencyValue('p-bulanan');
  const usiaNow   = getNumValue('p-usiaNow');
  const usiaRetire = getNumValue('p-usiaRetire');
  const inflasi   = getNumValue('p-inflasi');

  let ok = true;
  if (!bulanan || bulanan <= 0) { showError('p-bulanan-err', 'Pengeluaran bulanan wajib diisi.'); ok = false; }
  if (!usiaNow  || usiaNow <= 0) { showError('p-usiaNow-err', 'Usia sekarang wajib diisi.'); ok = false; }
  if (!usiaRetire || usiaRetire <= 0) { showError('p-usiaRetire-err', 'Usia pensiun wajib diisi.'); ok = false; }
  if (usiaRetire <= usiaNow) { showError('p-usiaRetire-err', 'Usia pensiun harus lebih besar dari usia sekarang.'); ok = false; }
  if (inflasi < 0) { showError('p-inflasi-err', 'Inflasi tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const tahunan = bulanan * 12;
  const tahun   = usiaRetire - usiaNow;
  const futureExp = tahunan * Math.pow(1 + inflasi / 100, tahun);
  const danaDibutuhkan = futureExp / 0.04;

  document.getElementById('p-danaNeeded').textContent   = fmtRupiah(danaDibutuhkan);
  document.getElementById('p-futureExp').textContent    = fmtRupiah(futureExp);
  document.getElementById('p-tahunPensiun').textContent = `${tahun} tahun`;

  // Store for final calc
  window._pensiunData = { danaDibutuhkan, tahun };

  revealStep('p-intermediate');
}

function calcPensiunFinal() {
  const danaAwal  = getCurrencyValue('p-danaAwal');
  const bulanInv  = getCurrencyValue('p-bulanInv');
  const ret       = getNumValue('p-return');

  let ok = true;
  if (danaAwal < 0) { showError('p-danaAwal-err', 'Dana awal tidak boleh negatif.'); ok = false; }
  if (bulanInv < 0) { showError('p-bulanInv-err', 'Investasi bulanan tidak boleh negatif.'); ok = false; }
  if (ret < 0) { showError('p-return-err', 'Return tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const { danaDibutuhkan, tahun } = window._pensiunData || {};
  if (!danaDibutuhkan) return;

  const fv = calcFV(danaAwal, bulanInv, ret, tahun);
  const selisih = fv - danaDibutuhkan;
  const tercapai = fv >= danaDibutuhkan;

  const bulanan = getCurrencyValue('p-bulanan');
  const futureExp = bulanan * 12 * Math.pow(1 + getNumValue('p-inflasi') / 100, tahun);

  const html = buildResultHTML({
    tercapai,
    statusDesc: tercapai ? 'Dana investasi kamu cukup untuk membiayai masa pensiun.' : 'Perlu menabung lebih atau meningkatkan return investasi.',
    rows: [
      { label: 'Dana pensiun dibutuhkan', value: fmtRupiah(danaDibutuhkan) },
      { label: 'Pengeluaran tahunan saat pensiun', value: fmtRupiah(futureExp) },
      { label: 'Lama menuju pensiun', value: `${tahun} tahun` },
      { label: 'Dana yang berhasil dikumpulkan', value: fmtRupiah(fv), cls: 'accent' },
      { label: 'Selisih', value: fmtRupiah(Math.abs(selisih)), cls: tercapai ? 'success-clr' : 'danger-clr' },
    ],
  });

  document.getElementById('p-resultContent').innerHTML = html;
  revealStep('p-result');
}

/* ===== NIKAH CALCULATORS ===== */
function calcNikahIntermediate() {
  const total   = getNikahTotal();
  const tahun   = getNumValue('n-tahun');
  const inflasi = getNumValue('n-inflasi');

  let ok = true;
  if (total <= 0) { alert('Mohon isi rincian biaya pernikahan terlebih dahulu.'); return; }
  if (tahun < 0) { showError('n-tahun-err', 'Tahun tidak boleh negatif.'); ok = false; }
  if (tahun === 0 && !document.getElementById('n-tahun').value) { showError('n-tahun-err', 'Waktu menikah wajib diisi.'); ok = false; }
  if (inflasi < 0) { showError('n-inflasi-err', 'Inflasi tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const futureTotal = total * Math.pow(1 + inflasi / 100, tahun);
  document.getElementById('n-futureTotal').textContent = fmtRupiah(futureTotal);

  window._nikahData = { futureTotal, tahun };
  revealStep('n-intermediate');
}

function calcNikahFinal() {
  const danaAwal = getCurrencyValue('n-danaAwal');
  const bulanInv = getCurrencyValue('n-bulanInv');
  const ret      = getNumValue('n-return');

  let ok = true;
  if (danaAwal < 0) { showError('n-danaAwal-err', 'Dana awal tidak boleh negatif.'); ok = false; }
  if (bulanInv < 0) { showError('n-bulanInv-err', 'Investasi bulanan tidak boleh negatif.'); ok = false; }
  if (ret < 0) { showError('n-return-err', 'Return tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const { futureTotal, tahun } = window._nikahData || {};
  if (!futureTotal) return;

  const fv = calcFV(danaAwal, bulanInv, ret, tahun);
  const selisih = fv - futureTotal;
  const tercapai = fv >= futureTotal;

  const html = buildResultHTML({
    tercapai,
    statusDesc: tercapai ? 'Dana tabunganmu cukup untuk membiayai pernikahan impian.' : 'Perlu menambah tabungan atau investasi bulanan.',
    rows: [
      { label: 'Biaya pernikahan (masa depan)', value: fmtRupiah(futureTotal) },
      { label: 'Dana yang berhasil dikumpulkan', value: fmtRupiah(fv), cls: 'accent' },
      { label: 'Selisih', value: fmtRupiah(Math.abs(selisih)), cls: tercapai ? 'success-clr' : 'danger-clr' },
    ],
  });

  document.getElementById('n-resultContent').innerHTML = html;
  revealStep('n-result');
}

/* ===== KENDARAAN CALCULATORS ===== */
function calcKendaraanIntermediate() {
  const tahun   = getNumValue('k-tahun');
  const harga   = getCurrencyValue('k-harga');
  const dp      = getNumValue('k-dp');
  const inflasi = getNumValue('k-inflasi');

  let ok = true;
  if (tahun < 0) { showError('k-tahun-err', 'Tahun tidak boleh negatif.'); ok = false; }
  if (!harga || harga <= 0) { showError('k-harga-err', 'Harga kendaraan wajib diisi.'); ok = false; }
  if (!dp || dp <= 0 || dp > 100) { showError('k-dp-err', 'Persentase DP harus antara 1–100%.'); ok = false; }
  if (inflasi < 0) { showError('k-inflasi-err', 'Inflasi tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const futurePrize = harga * Math.pow(1 + inflasi / 100, tahun);
  const futureDP    = futurePrize * dp / 100;

  document.getElementById('k-futurePrize').textContent = fmtRupiah(futurePrize);
  document.getElementById('k-futureDP').textContent    = fmtRupiah(futureDP);

  window._kendaraanData = { futurePrize, futureDP, tahun };
  revealStep('k-intermediate');
}

function calcKendaraanFinal() {
  const danaAwal = getCurrencyValue('k-danaAwal');
  const bulanInv = getCurrencyValue('k-bulanInv');
  const ret      = getNumValue('k-return');

  let ok = true;
  if (danaAwal < 0) { showError('k-danaAwal-err', 'Dana awal tidak boleh negatif.'); ok = false; }
  if (bulanInv < 0) { showError('k-bulanInv-err', 'Investasi bulanan tidak boleh negatif.'); ok = false; }
  if (ret < 0) { showError('k-return-err', 'Return tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const { futurePrize, futureDP, tahun } = window._kendaraanData || {};
  if (!futurePrize) return;

  const fv = calcFV(danaAwal, bulanInv, ret, tahun);
  const selisih = fv - futureDP;
  const tercapai = fv >= futureDP;

  const html = buildResultHTML({
    tercapai,
    statusDesc: tercapai ? 'Dana investasimu cukup untuk membayar DP kendaraan.' : 'Perlu menambah tabungan atau investasi bulanan.',
    rows: [
      { label: 'Harga kendaraan masa depan', value: fmtRupiah(futurePrize) },
      { label: 'DP masa depan (target)', value: fmtRupiah(futureDP) },
      { label: 'Dana yang berhasil dikumpulkan', value: fmtRupiah(fv), cls: 'accent' },
      { label: 'Selisih', value: fmtRupiah(Math.abs(selisih)), cls: tercapai ? 'success-clr' : 'danger-clr' },
    ],
  });

  document.getElementById('k-resultContent').innerHTML = html;
  revealStep('k-result');
}

/* ===== INVESTASI CALCULATOR ===== */
function calcInvestasiFinal() {
  const target   = getCurrencyValue('i-target');
  const tahun    = getNumValue('i-tahun');
  const danaAwal = getCurrencyValue('i-danaAwal');
  const bulanInv = getCurrencyValue('i-bulanInv');
  const ret      = getNumValue('i-return');

  let ok = true;
  if (!target || target <= 0) { showError('i-target-err', 'Target dana wajib diisi.'); ok = false; }
  if (tahun < 0) { showError('i-tahun-err', 'Waktu target tidak boleh negatif.'); ok = false; }
  if (danaAwal < 0) { showError('i-danaAwal-err', 'Dana awal tidak boleh negatif.'); ok = false; }
  if (bulanInv < 0) { showError('i-bulanInv-err', 'Investasi bulanan tidak boleh negatif.'); ok = false; }
  if (ret < 0) { showError('i-return-err', 'Return tidak boleh negatif.'); ok = false; }
  if (!ok) return;

  const fv = calcFV(danaAwal, bulanInv, ret, tahun);
  const selisih = fv - target;
  const tercapai = fv >= target;

  const html = buildResultHTML({
    tercapai,
    statusDesc: tercapai ? 'Investasimu akan mencapai target yang ditetapkan.' : 'Investasimu belum cukup untuk mencapai target.',
    rows: [
      { label: 'Target dana', value: fmtRupiah(target) },
      { label: 'Dana saat ini', value: fmtRupiah(danaAwal) },
      { label: 'Investasi bulanan', value: fmtRupiah(bulanInv) },
      { label: 'Return tahunan', value: `${ret}%` },
      { label: 'Lama investasi', value: `${tahun} tahun` },
      { label: 'Hasil investasi', value: fmtRupiah(fv), cls: 'accent' },
      { label: 'Selisih terhadap target', value: fmtRupiah(Math.abs(selisih)), cls: tercapai ? 'success-clr' : 'danger-clr' },
    ],
  });

  document.getElementById('i-resultContent').innerHTML = html;
  revealStep('i-result');
}

/* ===== BUILD RESULT HTML ===== */
function buildResultHTML({ tercapai, statusDesc, rows }) {
  const statusClass = tercapai ? 'success' : 'danger';
  const statusTitle = tercapai ? 'Target Tercapai' : 'Target Belum Tercapai';
  const icon = tercapai ? '✓' : '✕';

  const rowsHTML = rows.map(r => `
    <div class="result-row">
      <span class="result-label">${r.label}</span>
      <span class="result-value ${r.cls || ''}">${r.value}</span>
    </div>
  `).join('');

  return `
    <div class="status-card ${statusClass}">
      <div class="status-icon">${icon}</div>
      <div class="status-title">${statusTitle}</div>
      <div class="status-desc">${statusDesc}</div>
    </div>
    <div class="result-grid">
      ${rowsHTML}
    </div>
  `;
}
