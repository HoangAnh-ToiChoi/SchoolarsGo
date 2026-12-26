const KEY = document.body.dataset.key;
const inputs = [...document.querySelectorAll('input[type=radio]')];
const total = document.querySelectorAll('fieldset').length;

// Trình duyệt có thể chặn lưu với file mở từ đĩa: vẫn gán nhãn được, chỉ mất tự lưu
function readSaved() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

function currentLabels() {
  const labels = {};
  for (const input of inputs.filter(each => each.checked)) {
    const [person, id] = input.name.split('/');
    (labels[person] ??= {})[id] = input.value === 'yes';
  }
  return labels;
}

function update() {
  const labels = currentLabels();
  const done = inputs.filter(each => each.checked).length;
  let text = `Đã chọn ${done}/${total}`;
  try { localStorage.setItem(KEY, JSON.stringify(labels)); } catch { text += ' (trình duyệt không cho tự lưu)'; }
  document.getElementById('progress').textContent = text;
}

function goNext() {
  const row = [...document.querySelectorAll('fieldset')].find(each => !each.querySelector(':checked'));
  if (!row) return;
  row.closest('article').scrollIntoView({ block: 'start' });
  row.querySelector('input').focus({ preventScroll: true });
}

function download() {
  const blob = new Blob([JSON.stringify(currentLabels(), null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'labels.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const saved = readSaved();
for (const input of inputs) {
  const [person, id] = input.name.split('/');
  input.checked = saved[person]?.[id] === (input.value === 'yes');
  input.addEventListener('change', update);
}
document.getElementById('next').addEventListener('click', goNext);
document.getElementById('save').addEventListener('click', download);
update();
