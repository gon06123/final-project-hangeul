/* 01 자음 — ㄴ 불꽃놀이 (火 · 확산 · 타오름). 밤하늘에 글자로 된 불꽃을 쏘아 올린다.
   ㄴ 은 혀를 본뜬 글자. 획을 더할수록(가획) 소리가 세지듯, 불꽃도 더 높이 올라 더 넓게, 더 여러 겹으로 터진다.
   조작은 하나: 터뜨리고 싶은 곳을 꾹 누르고 있다가 떼기 (ㅇ 연못과 같은 손동작).
   · 누르고 있으면 손끝에 ㄴ 이 맺혀 부풀다가 획이 붙음: ㄴ → ㄷ → ㅌ (가획). 터질 크기(원)가 옅게 함께 커짐
   · 누른 채 끌면 처음 누른 자리에서 손끝까지 점선이 이어지고, 떼면 손끝(뗀 자리)에서 쏘아 처음 누른 자리에서 터짐
     (거의 안 끌고 떼면 화면 아래에서 솟아올라 누른 자리에서 터짐)
   · 터지면: 불티 하나하나가 작은 글자. 획을 거친 만큼 겹이 늘어남
     ㄴ = ㄴ 한 겹 · ㄷ = ㄷ 두 겹 · ㅌ = ㅌ 세 겹 (터진 글자로만). 글자는 바깥을 향해 퍼진 뒤 그 자리에서 오그라들며 타서 사라지고, 재 불티가 위로 날림
   · 병서: 손끝의 글자가 ㄷ 일 때 왼쪽을 누른 채 오른쪽 버튼도 누르면(키보드는 Shift) ㄷ 옆에 ㄷ 이 붙어 ㄸ — 가장 크게 터짐
   · 소리: 쏠 때 쉬익, 터질 때 펑 + 타닥타닥 (클수록 낮고 길게)
   키보드: Space/Enter 를 누르고 있다가 떼면 같음 (자리는 하늘 가운데 근처).
   밝은 화면이면 흰 종이 위 먹 불꽃, 어두운 화면이면 빛나는 불꽃 (무채색만). */
(() => {
  const canvas = document.getElementById('fire');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const live = document.getElementById('live');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fireOn = () => document.body.dataset.view === 'fire';
  const isEn = () => document.documentElement.lang === 'en';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeOut4 = (t) => 1 - Math.pow(1 - t, 4);
  const rand = Math.random;
  const TAU = Math.PI * 2;

  const STAGES = ['ㄴ', 'ㄷ', 'ㅌ'];
  const RADIUS = { 'ㄴ': 1.15, 'ㄷ': 1.65, 'ㅌ': 2.3, 'ㄸ': 3.6 }; // 터지는 크기 (보통 글자 크기의 배)
  // 겹마다 불티 글자 (안쪽 → 바깥). 터진 글자 하나로만, 획이 많을수록 겹이 늘어남
  const RINGS = { 'ㄴ': ['ㄴ'], 'ㄷ': ['ㄷ', 'ㄷ'], 'ㅌ': ['ㅌ', 'ㅌ', 'ㅌ'], 'ㄸ': ['ㄸ', 'ㄸ', 'ㄸ'] };
  const EXPAND = reduce ? 200 : 820;   // 불티가 다 퍼지기까지(ms)
  const LIFE = 2300;                   // 불티가 사라지기까지(ms, 대강)
  // 누르고 있는 동안: 단계마다 부풀다가(GROW) 다 부푼 채 머문 뒤(TOP) 획이 붙음
  const GROW = 1400, TOP = 500; // ㅇ 연못과 같은 빠르기 (1.9초마다 한 단계)
  const STAGE_AT = [0, GROW + TOP, (GROW + TOP) * 2]; // ㄴ · ㄷ · ㅌ 가 되는 때(ms)
  const POP = 260;                     // 획이 붙을 때 톡 튀는 시간(ms)
  const MIN_DRAG = 20;                 // 이만큼(px) 끌어야 뗀 자리에서 쏨 (덜 끌면 화면 아래에서)

  /* ---------- 캔버스 ---------- */
  let W = 0, H = 0, dpr = 1, S0 = 80, uu = 1;
  let ink = [14, 14, 14], paper = [255, 255, 255];
  const rgb = (str) => (str.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, a)})`;
  function readColors() {
    const cs = getComputedStyle(document.body);
    ink = rgb(cs.color);
    paper = rgb(cs.backgroundColor);
  }
  const isDark = () => document.documentElement.dataset.theme === 'dark';

  /* ---------- 글자 (페이지 글꼴 Pretendard SemiBold) ---------- */
  const FONT = 100;
  let fam = 'sans-serif';
  let HREF = 0;                 // ㄴ ㄷ ㅌ ㄸ 가운데 가장 큰 잉크 높이(px) = 글자 크기 1
  const infos = new Map();
  const mctx = document.createElement('canvas').getContext('2d');
  function refreshFont() {
    fam = getComputedStyle(document.body).fontFamily;
    infos.clear();
    HREF = 0;
  }
  function info(ch) {
    let o = infos.get(ch);
    if (o) return o;
    mctx.font = `600 ${FONT}px ${fam}`;
    const m = mctx.measureText(ch);
    o = {
      cx: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
      cy: (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2,
      h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
    };
    infos.set(ch, o);
    return o;
  }
  function href() {
    if (!HREF) HREF = Math.max(...['ㄴ', 'ㄷ', 'ㅌ', 'ㄸ'].map((c) => info(c).h)) || FONT * 0.7;
    return HREF;
  }
  // 글자 가운데를 (x, y) 에 두고 그림. size = 글자 높이(px)
  function drawChar(ch, x, y, size, alpha, rot = 0) {
    if (alpha <= 0.002 || size <= 0.5) return;
    const o = info(ch);
    const k = size / href();
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(k, k);
    ctx.font = `600 ${FONT}px ${fam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(ink, alpha);
    ctx.fillText(ch, -o.cx, -o.cy);
    ctx.restore();
  }
  refreshFont();
  if (document.fonts) {
    document.fonts.load(`600 ${FONT}px Pretendard`, 'ㄴㄷㅌㄸ').then(refreshFont, () => {});
    document.fonts.ready.then(refreshFont);
  }

  /* ---------- 자리: 왼쪽 설명을 피한 빈 곳 (키보드로 쏠 자리, 안내 글 자리) ---------- */
  const sideEl = document.querySelector('.side-info[data-scene="fire"]');
  let home = { x: 0, y: 0 };
  function layout() {
    let left = 0;
    if (sideEl && W > 700) {
      const r = sideEl.getBoundingClientRect();
      if (r.width) left = r.right + 24;
    }
    home = { x: (left + W) / 2, y: H * 0.4 };
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    uu = Math.min(W, H) / 1000;
    S0 = Math.max(56, Math.min(120, Math.min(W, H) * 0.1));
    readColors();
    layout();
  }

  /* ---------- 놀이 상태 ---------- */
  const shells = [];    // 날아가는 글자 { type, x0, y0, x1, y1, t0, dur }
  const bursts = [];    // 터진 불꽃 { x, y, type, R, t0, sparks }
  const embers = [];    // 날아가는 글자 꼬리 불티 { x, y, vx, vy, t0, life }
  let history = [];     // 저장용: 터진 불꽃
  let everShot = false, everD = false, madeDD = false;
  let gesture = null;   // { id, x, y, lift, t0, stage }

  /* ---------- 소리 — 첫 누르기 때 켜짐 ---------- */
  let actx = null, master = null, noiseBuf = null;
  function wakeAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { actx = new AC(); } catch { return; }
      master = actx.createGain();
      master.gain.value = 0.9;
      const comp = actx.createDynamicsCompressor();
      // 밤하늘 메아리: 짧게 한 번 더 울림
      const dl = actx.createDelay(1);
      dl.delayTime.value = 0.28;
      const fb = actx.createGain();
      fb.gain.value = 0.24;
      master.connect(comp);
      comp.connect(actx.destination);
      comp.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
  }
  document.addEventListener('pointerdown', wakeAudio, { capture: true });
  document.addEventListener('keydown', wakeAudio, { capture: true });
  const audioOn = () => actx && actx.state === 'running' && fireOn() && !document.hidden;

  function tone(f, delay, o) {
    if (!audioOn()) return;
    const t = actx.currentTime + Math.max(0, delay);
    const osc = actx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || 0.3));
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }
  // 걸러 낸 잡음. f0 → f1 로 거름 주파수가 옮겨 감
  function noise(delay, dur, o) {
    if (!audioOn()) return;
    const t = actx.currentTime + Math.max(0, delay);
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, Math.round(actx.sampleRate * 2), actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
    }
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, rand() * 1.2); src.stop(t + dur + 0.05);
  }
  const sStage = (st) => tone([392, 494, 587][st], 0, { type: 'triangle', gain: 0.14, dur: 0.2, to: [392, 494, 587][st] * 1.06, glide: 0.08 });
  const sLaunch = (dur) => {
    noise(0, dur, { f0: 500, f1: 2600, q: 1.2, gain: 0.26, attack: 0.04 });
    tone(260, 0, { gain: 0.05, dur, to: 900, glide: dur, attack: 0.05 });
  };
  const SIZE = { 'ㄴ': 0.6, 'ㄷ': 0.8, 'ㅌ': 1, 'ㄸ': 1.3 };
  const CRACKLE = { 'ㄴ': 6, 'ㄷ': 10, 'ㅌ': 16, 'ㄸ': 24 };
  function sBoom(type) {
    const s = SIZE[type];
    tone(130 - 40 * s, 0, { gain: 0.6 * s, dur: 0.7 * s + 0.2, to: 36, glide: 0.4 });
    noise(0, 0.6 + 0.6 * s, { type: 'lowpass', f0: 1600, f1: 160, q: 0.5, gain: 0.5 * s });
    for (let i = 0; i < CRACKLE[type]; i++) {
      noise(0.45 + rand() * 1.1 * s, 0.03, { type: 'highpass', f0: 2800 + rand() * 2000, gain: (0.05 + rand() * 0.12) * s });
    }
  }

  /* ---------- 불꽃: 불티 하나하나가 작은 글자 ---------- */
  // 겹마다 고르게 둘러 놓음. 안쪽 겹은 작고 촘촘하게, 바깥 겹은 크게
  function makeSparks(type, R, m = 1) {
    const out = [];
    const rings = RINGS[type];
    const n = rings.length;
    const twist = rand() * TAU;
    rings.forEach((ch, i) => {
      const rr = R * (n === 1 ? 1 : lerp(0.45, 1, i / (n - 1)));
      const size = S0 * (0.3 + 0.1 * i) * (type === 'ㄸ' ? 1.45 : 1) * Math.sqrt(m);
      const gap = size * (ch === 'ㄸ' ? 2.7 : 2.0); // 글자 사이 (똑바로 서 있어 옆 글자와 닿기 쉬우니 넉넉히, ㄸ 은 폭이 넓어 더)
      const count = Math.max(6, Math.min(36, Math.round((TAU * rr) / gap)));
      const off = twist + (i % 2 ? Math.PI / count : 0); // 겹마다 엇갈리게
      for (let k = 0; k < count; k++) {
        const a = off + (k / count) * TAU + (rand() - 0.5) * 0.12;
        const r = rr * (0.94 + rand() * 0.1);
        out.push({
          ch, size, a,
          tx: Math.cos(a) * r, ty: Math.sin(a) * r,
          d: i * 60 + rand() * 40,            // 바깥 겹이 살짝 늦게
          life: LIFE * (0.8 + rand() * 0.35) + i * 150,
          burn: EXPAND + 200 + rand() * 500, // 이때부터 타 들어감 (글자마다 조금씩 다르게)
        });
      }
    });
    return out;
  }
  // 불티 자리 (터진 곳 기준): 퍼진 뒤 그 자리에 머물며 아주 조금만 더 번짐 (떨어지지 않음)
  function sparkPos(s, te) {
    const k = easeOut4(clamp01(te / EXPAND)) + 0.06 * clamp01((te - EXPAND) / (s.life - EXPAND));
    return [s.tx * k, s.ty * k];
  }
  // 타 들어간 정도 (0 = 온전, 1 = 다 탐)
  const burnOf = (s, te) => clamp01((te - s.burn) / Math.max(1, s.life - s.burn));
  function sparkAlpha(s, te) {
    if (te < 0 || te > s.life) return 0;
    return 1 - Math.pow(burnOf(s, te), 1.4); // 깜빡임 없이 타면서 옅어짐
  }

  // m: 크기 배수 (뗄 때 많이 부풀었을수록 큼) — 터지는 넓이와 불티 글자 크기 모두에
  function addBurst(x, y, type, now, m = 1) {
    const R = RADIUS[type] * S0 * m;
    const b = { x, y, type, R, t0: now, sparks: makeSparks(type, R, m) };
    bursts.push(b);
    history.push(b);
    if (history.length > 30) history.shift();
    sBoom(type);
    return b;
  }

  // 쏜 글자가 닿아 터짐
  function explode(sh, now) {
    addBurst(sh.x1, sh.y1, sh.type, now, sh.m);
  }

  /* ---------- 꾹 누르기: 손끝에 맺힌 글자가 부풀다가 획이 붙음 ---------- */
  const stageAt = (g, now) => { const el = now - g.t0; return el >= STAGE_AT[2] ? 2 : el >= STAGE_AT[1] ? 1 : 0; };
  // 지금 손끝의 글자: 병서(ㄸ)가 되었으면 더 자라지 않음
  const holdType = (g, now) => (g.dbl ? 'ㄸ' : STAGES[stageAt(g, now)]);
  // 이번 단계에서 부푼 정도 (0 → 1, 처음과 끝은 천천히). 병서가 되면 그때 크기로 멈춤
  const smooth = (t) => t * t * (3 - 2 * t);
  function swellOf(g, now) {
    if (g.dbl) return g.dblU;
    const st = stageAt(g, now);
    return smooth(clamp01((now - g.t0 - STAGE_AT[st]) / GROW));
  }
  // 손끝 글자의 크기 (ㅇ 연못처럼): 단계마다 0.6 → 1.5 배로 부풀다가, 획이 붙는 순간 확 뭉쳤다(0.6) 출렁이며 다시 부풂.
  // 획이 많을수록 조금씩 더 큼
  function holdScale(g, now) {
    const u = swellOf(g, now);
    if (g.dbl) {
      // 병서: ㄷ 옆에 ㄷ 이 붙는 순간 크게 톡 튀고 그 크기로 머묾
      const k = clamp01((now - g.dbl) / (POP * 1.4));
      return lerp(0.6, 1.5, u) * 1.12 * (reduce ? 1 : 1 + 0.45 * (1 - k) * Math.cos(k * 9));
    }
    const st = stageAt(g, now);
    const t = now - g.t0 - STAGE_AT[st];
    let s = lerp(0.6, 1.5, u) * (1 + 0.12 * st);
    if (st > 0 && t < POP && !reduce) {
      const k = t / POP;
      s *= 1 + 0.35 * (1 - k) * Math.cos(k * 9);
    }
    return s;
  }
  // 터질 크기 배수: 많이 부풀었을 때 뗄수록 크게 터짐 (0.7 ~ 1.2)
  const burstMul = (g, now) => lerp(0.7, 1.2, swellOf(g, now));

  // 병서: 누르고 있는 동안 오른쪽 버튼(키보드는 Shift)을 더 누르면, 손끝의 ㄷ 옆에 ㄷ 이 하나 더 붙어 ㄸ.
  // ㄷ 일 때만 됨 (ㄴ·ㅌ 이면 글자가 도리도리 흔들림)
  function double(g, now) {
    if (g.dbl) return;
    if (stageAt(g, now) !== 1) {
      g.nope = now;
      tone(150, 0, { type: 'triangle', gain: 0.1, dur: 0.15 });
      live.textContent = '병서는 ㄷ 일 때만 됩니다. ㄷ 이 되면 오른쪽 버튼을 누르세요.';
      holdRule('병서', 3000, now);
      return;
    }
    g.dblU = swellOf(g, now); // 그때 부푼 크기로 멈춤
    g.dbl = now;
    tone(587, 0, { type: 'triangle', gain: 0.14, dur: 0.18 });
    tone(587, 0.09, { type: 'triangle', gain: 0.14, dur: 0.25 });
    holdRule('병서', 4000, now);
    live.textContent = 'ㄷ 옆에 ㄷ 이 붙어 ㄸ 이 되었습니다.';
  }

  const dragged = (g) => Math.hypot(g.x - g.x0, g.y - g.y0) > MIN_DRAG;
  function shoot(g, now) {
    const type = holdType(g, now);
    if (type === 'ㄸ') madeDD = true;
    // 끌었으면 뗀 자리에서 쏘아 처음 누른 자리에서 터짐. 안 끌었으면 화면 아래에서 솟아오름
    const from = dragged(g) ? { x: g.x, y: g.y } : { x: g.x0, y: H + S0 * 0.5 };
    const dist = Math.hypot(g.x0 - from.x, g.y0 - from.y);
    const dur = reduce ? 150 : 350 + 650 * clamp01(dist / H);
    shells.push({ type, m: burstMul(g, now), x0: from.x, y0: from.y, x1: g.x0, y1: g.y0, t0: now, dur });
    everShot = true;
    if (type === 'ㄷ') everD = true;
    sLaunch(dur / 1000);
    live.textContent = type === 'ㄴ' ? 'ㄴ 불꽃이 올라가 ㄴ 한 겹으로 작게 터집니다.'
      : type === 'ㄷ' ? 'ㄷ 불꽃이 올라가 ㄷ 두 겹으로 터집니다. ㄷ 일 때 오른쪽 버튼도 누르면 ㄸ 이 됩니다.'
      : type === 'ㅌ' ? 'ㅌ 불꽃이 올라가 ㅌ 세 겹으로 크게 터집니다.'
      : 'ㄸ 불꽃이 올라가 ㄸ 세 겹으로 가장 크게 터집니다.';
  }

  /* ---------- 손동작: 꾹 누르고 있다가 떼기 ---------- */
  canvas.addEventListener('pointerdown', (e) => {
    if (!fireOn() || gesture) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* 포인터가 이미 사라진 경우 */ }
    // 손가락이면 글자가 손끝에 가리지 않게 조금 위에
    const lift = e.pointerType === 'touch' ? S0 * 0.9 : 0;
    const x = e.clientX, y = e.clientY - lift;
    gesture = { id: e.pointerId, x0: x, y0: y, x, y, lift, t0: performance.now(), stage: 0 }; // x0·y0 = 터질 자리
  });
  canvas.addEventListener('pointermove', (e) => {
    // 누른 채 움직이면 맺힌 글자가 따라옴
    if (!gesture || e.pointerId !== gesture.id) return;
    gesture.x = e.clientX;
    gesture.y = e.clientY - gesture.lift;
    if (e.pointerType !== 'mouse') return;
    // 왼쪽을 누른 채 다른 버튼을 누르고 떼면 pointerdown·up 대신 pointermove 가 옴
    if (e.button === 2 && (e.buttons & 2)) double(gesture, performance.now()); // 오른쪽 버튼 더 누름 → 병서
    else if (e.button === 0 && !(e.buttons & 1)) { // 왼쪽만 먼저 뗌 → 쏨 (오른쪽은 아직 누르고 있어도)
      const g = gesture;
      gesture = null;
      shoot(g, performance.now());
    }
  });
  // 오른쪽 버튼을 눌러도 메뉴가 뜨지 않게
  canvas.addEventListener('contextmenu', (e) => { if (fireOn()) e.preventDefault(); });
  canvas.addEventListener('pointerup', (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const g = gesture;
    gesture = null;
    shoot(g, performance.now());
  });
  canvas.addEventListener('pointercancel', (e) => { if (gesture && e.pointerId === gesture.id) gesture = null; });

  // 키보드: Space/Enter 누르고 있다가 떼면 같음 (자리는 하늘 가운데 근처)
  const isKey = (e) => e.key === ' ' || e.key === 'Enter';
  window.addEventListener('keydown', (e) => {
    if (!fireOn()) return;
    if (e.key === 'Shift' && gesture) { double(gesture, performance.now()); return; } // 키보드 병서
    if (!isKey(e)) return;
    if (e.target.closest?.('button, a, [role="button"], [role="menu"]')) return;
    e.preventDefault();
    if (e.repeat || gesture) return;
    const x = home.x + (rand() - 0.5) * S0 * 4;
    const y = home.y + (rand() - 0.5) * S0 * 2;
    gesture = { id: 'key', x0: x, y0: y, x, y, lift: 0, t0: performance.now(), stage: 0 };
  });
  window.addEventListener('keyup', (e) => {
    if (!gesture || gesture.id !== 'key' || !isKey(e)) return;
    const g = gesture;
    gesture = null;
    shoot(g, performance.now());
  });

  /* ---------- 왼쪽 설명: 가획·병서 (지금 안내하거나 방금 한 쪽 하나만) ---------- */
  const rulesEl = document.getElementById('fire-rules');
  const ruleEls = rulesEl ? [...rulesEl.querySelectorAll('.rule')] : [];
  let ruleHoldState = { name: '', until: 0 };
  let shownRule = null;
  function holdRule(name, ms, now) { ruleHoldState = { name, until: now + ms }; }
  function updateRules(now) {
    const guide = everD && !madeDD ? '병서' : '가획';
    const name = now < ruleHoldState.until ? ruleHoldState.name : guide;
    if (name === shownRule) return;
    shownRule = name;
    ruleEls.forEach((r) => r.classList.toggle('is-active', r.dataset.rule === name));
  }

  /* ---------- 그리기 ---------- */
  function drawBursts(now) {
    const dark = isDark();
    const lw = Math.max(1, 1.4 * uu);
    ctx.save();
    ctx.lineCap = 'round';
    if (dark) ctx.globalCompositeOperation = 'lighter';
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      const t = now - b.t0;
      if (t > LIFE * 1.6) { bursts.splice(i, 1); continue; }
      // 터지는 순간의 빛
      if (t < 220) {
        const k = t / 220;
        const rr = b.R * (0.3 + 0.3 * k);
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, rr);
        g.addColorStop(0, rgba(ink, (dark ? 0.5 : 0.18) * (1 - k)));
        g.addColorStop(1, rgba(ink, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rr, 0, TAU);
        ctx.fill();
      }
      for (const s of b.sparks) {
        const te = t - s.d;
        const a = sparkAlpha(s, te);
        if (a <= 0.01) continue;
        const [x1, y1] = sparkPos(s, te);
        // 퍼지는 동안: 글자 뒤로 꼬리
        if (te < EXPAND * 1.1) {
          const [x0, y0] = sparkPos(s, Math.max(0, te - 90));
          ctx.strokeStyle = rgba(ink, a * 0.35);
          ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(b.x + x0, b.y + y0); ctx.lineTo(b.x + x1, b.y + y1); ctx.stroke();
        }
        // 글자: 둥글게 놓이되 모두 똑바로 섬, 처음엔 작게 튀어나옴.
        // 타 들어가면 오그라들며 옅어지고, 재 불티가 위로 날림
        const grow = 0.4 + 0.6 * easeOut(clamp01(te / (EXPAND * 0.5)));
        const burn = burnOf(s, te);
        drawChar(s.ch, b.x + x1, b.y + y1, s.size * grow * (1 - 0.5 * burn), a); // 기울이지 않고 똑바로
        if (burn > 0 && burn < 0.9 && !reduce && rand() < 0.07) {
          embers.push({
            x: b.x + x1 + (rand() - 0.5) * s.size * 0.6, y: b.y + y1 + (rand() - 0.5) * s.size * 0.6,
            vx: (rand() - 0.5) * 0.02, vy: -(0.015 + rand() * 0.03), t0: now, life: 500 + rand() * 500,
          });
        }
      }
    }
    // 날아가는 글자의 꼬리 불티 · 타는 글자의 재 불티
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      const t = now - e.t0;
      if (t > e.life) { embers.splice(i, 1); continue; }
      const k = t / e.life;
      ctx.fillStyle = rgba(ink, 0.7 * (1 - k));
      ctx.beginPath();
      ctx.arc(e.x + e.vx * t, e.y + e.vy * t, Math.max(0.8, 1.8 * uu) * (1 - k * 0.5), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShells(now) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      const k = clamp01((now - sh.t0) / sh.dur);
      const q = easeOut(k);
      const x = lerp(sh.x0, sh.x1, q);
      const y = lerp(sh.y0, sh.y1, q);
      if (k >= 1) { shells.splice(i, 1); explode(sh, now); continue; }
      if (!reduce) for (let j = 0; j < 2; j++) {
        embers.push({ x: x + (rand() - 0.5) * 3, y: y + (rand() - 0.5) * 3, vx: (rand() - 0.5) * 0.03, vy: 0.02 + rand() * 0.04, t0: now, life: 380 + rand() * 300 });
      }
      // 올라갈수록 작아짐 (멀어짐)
      drawChar(sh.type, x, y, S0 * lerp(0.42, 0.26, q), 0.95, Math.sin(now * 0.02) * 0.15);
    }
    if (embers.length > 600) embers.splice(0, embers.length - 600);
  }

  // 누르고 있는 동안: 손끝의 글자 + 터질 크기(점선 원). 획이 붙으면 소리와 함께 톡 튐
  function drawHold(now) {
    if (gesture) {
      const g = gesture;
      const st = stageAt(g, now);
      if (st !== g.stage && !g.dbl) {
        g.stage = st;
        sStage(st);
        holdRule('가획', 2500, now);
      }
      const type = holdType(g, now);
      const s = holdScale(g, now);
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = Math.max(1, 1.3 * uu);
      // 처음 누른 자리 = 터질 자리: 터질 크기 원
      ctx.strokeStyle = rgba(ink, 0.25);
      ctx.beginPath();
      ctx.arc(g.x0, g.y0, RADIUS[type] * S0 * burstMul(g, now), 0, TAU);
      ctx.stroke();
      // 끈 길: 처음 누른 자리 → 지금 손끝 (손끝에서 쏘아 처음 자리로 날아감)
      if (dragged(g)) {
        ctx.strokeStyle = rgba(ink, 0.4);
        ctx.beginPath();
        ctx.moveTo(g.x0, g.y0);
        ctx.lineTo(g.x, g.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = rgba(ink, 0.4);
        ctx.beginPath();
        ctx.arc(g.x0, g.y0, Math.max(2, 3 * uu), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // 글자는 손끝에 맺힘 (여기서 쏨)
      // ㄷ 이 아닐 때 병서를 하려 하면 도리도리 (0.35초)
      const nk = g.nope ? clamp01((now - g.nope) / 350) : 1;
      const shake = nk < 1 && !reduce ? Math.sin(nk * 30) * (1 - nk) * S0 * 0.08 : 0;
      drawChar(type, g.x + shake, g.y, S0 * 0.45 * s, 0.95);
    }
    // 처음 안내 글
    if (!everShot && !gesture) {
      ctx.font = `500 ${Math.max(14, S0 * 0.18)}px ${fam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(ink, 0.5);
      ctx.fillText(isEn() ? 'Press and hold where you want a firework, then let go' : '불꽃을 터뜨릴 곳을 꾹 누르고 있다가 떼세요', home.x, home.y);
    }
  }

  /* ---------- 저장: 터진 불꽃을 다 퍼진 모양으로 SVG 에 ---------- */
  function fireSVG() {
    const f = (v) => +v.toFixed(2);
    const col = `rgb(${ink.join(',')})`;
    const bg = `rgb(${paper.join(',')})`;
    const out = [];
    for (const b of history) {
      for (const s of b.sparks) {
        out.push(`  <text transform="translate(${f(b.x + s.tx)} ${f(b.y + s.ty)})" font-size="${f(s.size * 1.3)}" fill="${col}" text-anchor="middle" dominant-baseline="central">${s.ch}</text>`);
      }
    }
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" width="${Math.round(W * 2)}" height="${Math.round(H * 2)}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif" font-weight="600">`,
      `  <title>ㄴ 불꽃</title>`,
      `  <rect width="${Math.round(W)}" height="${Math.round(H)}" fill="${bg}"/>`,
      ...out,
      `</svg>`,
    ].join('\n');
  }
  document.getElementById('save-svg')?.addEventListener('click', () => {
    if (!fireOn()) return;
    window.saveImage(fireSVG(), 'ㄴ불꽃', isEn() ? 'Fireworks of ㄴ' : 'ㄴ 불꽃');
  });

  /* ---------- 원판(js/penta.js)과 주고받는 것 ---------- */
  window.hangulFire = {
    // 불꽃 화면이 열림 → 자리만 다시 맞춤
    land() { layout(); },
    // 처음 상태로 (들어갈 때, 그리고 나온 뒤 화면이 다 사라지고 나서)
    reset() {
      shells.length = 0;
      bursts.length = 0;
      embers.length = 0;
      history = [];
      gesture = null;
      everShot = false; everD = false; madeDD = false;
      ruleHoldState = { name: '', until: 0 };
      shownRule = null;
      ruleEls.forEach((r) => r.classList.remove('is-active'));
    },
  };

  resize();
  window.addEventListener('resize', resize);

  /* ---------- 매 프레임 ---------- */
  function frame(now) {
    if (fireOn() || bursts.length || shells.length) {
      readColors();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawBursts(now);
      drawShells(now);
      drawHold(now);
      updateRules(now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
