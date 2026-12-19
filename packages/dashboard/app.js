document.documentElement.lang = 'zh-CN';
document.title = '庭院灌溉 · Rain Bird';
const viewport = document.createElement('meta');
viewport.name = 'viewport';
viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
document.head.append(viewport);

const zones = Array.from({length:8}, (_, i) => '区域 ' + (i+1));
let count = 0;
const labels = Array(8).fill('');
const zoneTitle = n => labels[n-1] ? '区域 ' + n + ' · ' + labels[n-1] : '区域 ' + n;
const $ = selector => document.querySelector(selector);
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const leaf = icon('M12 21V11M12 16Q2 16 2 6Q12 6 12 16M12 12Q12 3 22 3Q22 12 12 12');
$('esp-app').innerHTML = `
<header>${leaf}<b>庭院灌溉</b><span id="link">连接中</span></header>
<main>
  <section id="garden">
    <small>RAIN BIRD　 / 　ESP-TM2</small>
    <h1 id="status">读取状态中…</h1><p id="detail"></p>
    <svg class="land" viewBox="0 0 360 105" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="299" cy="31" r="24" fill="#ffce77"/>
      <path fill="#94be92" d="M0 53Q72 11 170 51T360 34V105H0Z"/>
      <path fill="#599579" d="M0 85Q90 66 193 47T360 57V105H0Z"/>
      <path fill="#36775f" d="M0 47Q71 49 189 83L360 92V105H0Z"/>
      <path fill="#205848" d="M0 98Q122 95 249 68T360 67V105H0Z"/>
      <path fill="#ffedcd" d="M230 47L245 34 260 47V64H230Z"/>
      <path fill="#ad5836" d="M225 49L245 29 265 49H258L245 37 232 49Z"/>
      <path fill="#194c42" d="M242 53H248V64H242ZM279 59V36H282V59ZM206 75V45H209V75Z"/>
      <ellipse cx="280" cy="30" rx="9" ry="21" fill="#2d7056"/>
      <ellipse cx="208" cy="40" rx="8" ry="24" fill="#184d40"/>
      <g stroke="#d5f7ed" stroke-width="2" stroke-dasharray="3 5" fill="none" stroke-linecap="round">
        <path d="M103 83Q61 21 26 68M103 83Q138 10 182 68M103 83Q103 33 121 36"/>
      </g>
      <path d="M103 87V78M97 78H109" stroke="#f2f7dd" stroke-width="4"/>
    </svg>
  </section>
  <div class="heading"><h2>手动灌溉</h2><button id="edit" disabled>区域设置</button></div>
  <div class="zones">${zones.map((name,i)=>`
    <article hidden>
      <h3><span>0${i+1}</span><b>${name}</b></h3>
      <div class="row">
        <div class="step">
          <button aria-label="${name}减少一分钟" data-delta="-1">−</button>
          <label><input type="number" inputmode="numeric" aria-label="${name}分钟" min="1" max="100" step="1" required value="10"> 分钟</label>
          <button aria-label="${name}增加一分钟" data-delta="1">+</button>
        </div>
        <button class="run" disabled>启动</button>
      </div>
    </article>`).join('')}</div>
  <button id="stop" disabled>${icon('M6 6H18V18H6Z')}停止全部灌溉</button>
  <p id="notice" role="status"></p>
</main>
<details><summary>设备与配网</summary>设备　rainbird-s3.local<br>运行时长按 BOOT 键 5 秒后松开，连接 RainBird Setup 热点，打开 192.168.4.1/setup。请勿在开机时按住 BOOT。</details>
<dialog id="settings">
  <h2>区域设置</h2>
  <label>区域数量<select id="count">${[4,5,6,7,8].map(n=>`<option>${n}</option>`).join('')}</select></label>
  <small>名称可留空。减少区域数量会保留已填写的名称。</small>
  <div id="names">${zones.map(name=>`<label>${name}<input type="text" maxlength="16" placeholder="未命名"></label>`).join('')}</div>
  <p role="status"></p>
  <div class="row"><button id="discard">取消</button><button id="save">保存</button></div>
</dialog>
<dialog id="start"><h2>确认启动灌溉？</h2><p></p><div class="row"><button id="cancel">取消</button><button id="confirm">确认启动</button></div></dialog>`;

let linked = false, busy = false, selected = null, pending = null;
const modal = $('#start');
const say = text => $('#notice').textContent = text;
function controls() {
  document.querySelectorAll('.run').forEach(button => {
    button.disabled = !linked || !count || busy || !!pending;
  });
  $('#stop').disabled = !linked;
  if (!linked) modal.close();
}
async function request(path, method = 'GET') {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 3500);
  try {
    const response = await fetch('/' + path, {method, signal:abort.signal, cache:'no-store'});
    if (!response.ok) throw Error(response.status);
    if (method === 'GET') return (await response.json()).value;
  } finally { clearTimeout(timer); }
}
function display(online, connected, zone, seconds, watering) {
  linked = connected;
  $('#link').textContent = online ? 'ESP32 在线' : 'ESP32 离线';
  $('#link').classList.toggle('online', online);
  const current = zoneTitle(zone);
  const running = watering || zone > 0;
  $('#status').textContent = !online ? '控制器状态未知' : !linked ? 'ESP-TM2 未连接' :
    running ? (zone > 0 ? current : '正在灌溉') : 'ESP-TM2 待机中';
  const clock = Number.isFinite(seconds) && seconds >= 0 ?
    Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0') : '同步中';
  $('#detail').textContent = !online ? '请检查局域网连接，正在重试' :
    !linked ? '请检查 ESP-TM2 供电和通信接线' :
    running ? '灌溉中 · 剩余 ' + clock : '当前没有区域在灌溉';
  document.querySelectorAll('article').forEach((card,i) => card.classList.toggle('active', linked && zone === i+1));
  if (pending) {
    if (linked && (pending.zone ? zone === pending.zone : zone === 0 && !watering)) {
      say(pending.zone ? current + '正在灌溉' : '已停止灌溉');
      pending = null;
    } else if (!linked || Date.now() > pending.until) {
      say('未确认执行结果，请检查控制器。');
      pending = null;
    }
  }
  controls();
}
async function poll() {
  try {
    const connected = await request('binary_sensor/Controller') === true;
    const zone = connected ? await request('sensor/Zone') : null;
    const watering = connected && await request('binary_sensor/Watering');
    const seconds = connected && (zone > 0 || watering) ? await request('sensor/Remaining') : null;
    display(true, connected, zone, seconds, watering);
    if (!count) {
      try { await readSettings(); }
      catch { say('区域设置读取失败，正在重试…'); }
    }
  } catch { display(false, false); }
  setTimeout(poll, linked ? 1500 : 3000);
}
let serial = 0;
async function send(zone, minutes) {
  if (!linked || (zone && (busy || pending))) return;
  const ticket = ++serial;
  busy = true;
  pending = null;
  controls();
  say('正在发送…');
  try {
    await request(zone ? 'number/Run' + zone + '/set?value=' + minutes : 'button/Stop/press', 'POST');
    if (ticket !== serial) return;
    pending = {zone, until:Date.now()+20000};
    say('已发送，等待控制器确认…');
  } catch {
    if (ticket === serial) say('未确认执行结果，请检查控制器。');
  } finally {
    if (ticket === serial) { busy = false; controls(); }
  }
}
document.querySelectorAll('article').forEach((card,i) => {
  const input = card.querySelector('input');
  for (const step of card.querySelectorAll('[data-delta]')) {
    step.onclick = () => step.dataset.delta === '1' ? input.stepUp() : input.stepDown();
  }
  card.querySelector('.run').onclick = () => {
    if (!input.reportValidity() || !linked) return;
    selected = [i+1,input.valueAsNumber];
    modal.querySelector('p').textContent = zoneTitle(i+1) + ' · ' + input.value + ' 分钟。启动将替换当前灌溉任务。';
    modal.showModal();
  };
});
$('#cancel').onclick = () => modal.close();
$('#confirm').onclick = () => { modal.close(); send(...selected); };
$('#stop').onclick = () => send(0);

const settings = $('#settings');
const fields = [...document.querySelectorAll('#names input')];
const cards = [...document.querySelectorAll('article')];
const selector = $('#count');
const save = $('#save');
const discard = $('#discard');
const edit = $('#edit');
const message = $('#settings p');
function renderZones() {
  cards.forEach((card,i) => {
    card.hidden = i >= count;
    card.querySelector('b').textContent = labels[i] || zones[i];
    card.querySelector('.run').setAttribute('aria-label','启动' + zoneTitle(i+1));
  });
  edit.textContent = '区域设置 · ' + count + ' 区';
  edit.disabled = false;
  controls();
}
async function readSettings() {
  const n = Number(await request('number/ZoneCount'));
  if (!Number.isInteger(n) || n < 4 || n > 8) throw Error('count');
  for (let i=0; i<8; i++) {
    const value = await request('text/Label' + (i+1));
    if (typeof value !== 'string') throw Error('name');
    labels[i] = value;
  }
  count = n;
  renderZones();
  say('');
}
selector.onchange = () => fields.forEach((field,i) => {
  field.parentElement.hidden = i >= Number(selector.value);
});
edit.onclick = () => {
  selector.value = count;
  fields.forEach((field,i) => field.value = labels[i]);
  selector.onchange();
  message.textContent = '';
  settings.showModal();
};
discard.onclick = () => settings.close();
settings.oncancel = event => { if (save.disabled) event.preventDefault(); };
async function writeSetting(path, value) {
  await request(path + '/set?value=' + encodeURIComponent(value), 'POST');
  for (let retry=0; retry<4; retry++) {
    await new Promise(resolve => setTimeout(resolve,120));
    if (String(await request(path)) === String(value)) return;
  }
  throw Error('readback');
}
save.onclick = async () => {
  const n = Number(selector.value);
  const names = fields.map(field => field.value.trim());
  save.disabled = discard.disabled = selector.disabled = true;
  fields.forEach(field => field.disabled = true);
  message.textContent = '正在保存到 ESP32…';
  try {
    for (let i=0; i<n; i++) {
      if (labels[i] === names[i]) continue;
      await writeSetting('text/Label' + (i+1), names[i]);
      labels[i] = names[i];
    }
    if (n !== count) await writeSetting('number/ZoneCount', n);
    count = n;
    settings.close();
  } catch {
    message.textContent = '部分设置未确认，请检查连接并重试。';
  } finally {
    save.disabled = discard.disabled = selector.disabled = false;
    fields.forEach(field => field.disabled = false);
    renderZones();
  }
};
poll();
