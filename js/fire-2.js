/* ㄴ 불꽃 테스트 2번 — 화면 정중앙에 ㄴ 으로 이뤄진 타오르는 불꽃 (촛불·모닥불 불꽃 모양, 불꽃놀이 아님).
   · 먼저 불꽃 윤곽을 정함: 둥근 밑동 → 1/4 높이쯤 가장 넓음 → 위로 갈수록 뾰족한 끝 (물방울을 거꾸로 세운 꼴)
     윤곽은 바람에 흔들리듯 위로 갈수록 크게 휘고, 가장자리에 불꽃 혀가 천천히 일렁임
   · 그 윤곽 안을 ㄴ 으로 촘촘히 채우고, 글자들이 천천히 위로 흘러감 (타오름). 위로 갈수록 작아지고 옅어짐
   · 안쪽 작은 윤곽 = 속불꽃: 더 진하고 큰 ㄴ. 바깥 = 겉불꽃: 옅은 ㄴ. 가장자리는 스르르 옅어짐 (깜빡임 없음)
   · 끝에서 가끔 작은 ㄴ 불티가 떨어져 나와 날아오르다 사라짐
   · 글자는 모두 똑바로 섬. 밝은 화면이면 먹, 어두운 화면이면 빛 (무채색만) */
(() => {
  const canvas = document.getElementById('fire');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fireOn = () => document.body.dataset.view === 'fire';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rand = Math.random;

  // 빠르기: 1 이면 보통. 작을수록 느긋하게 (어지럽지 않게)
  const SPEED = reduce ? 0.15 : 0.4;

  /* ---------- 캔버스 ---------- */
  let W = 0, H = 0, dpr = 1;
  let ink = [14, 14, 14];
  const rgb = (str) => (str.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, a)})`;
  const isDark = () => document.documentElement.dataset.theme === 'dark';

  // 불꽃 크기·자리: 화면 정중앙 (불꽃 높이의 가운데가 화면 가운데)
  let FH = 400;          // 불꽃 높이(px)
  let RW = 130;          // 가장 넓은 곳의 반폭(px)
  let cx = 0, baseY = 0; // 밑동 가운데 (불꽃 맨 아래)
  let CELL = 26;         // ㄴ 을 채우는 칸 크기(px)
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    FH = Math.min(H * 0.62, W * 0.7);
    RW = FH * 0.3;
    cx = W / 2;
    baseY = H / 2 + FH / 2;
    CELL = Math.max(14, FH * 0.052);
  }

  /* ---------- 글자 (페이지 글꼴 Pretendard SemiBold) — 잉크 가운데를 (x, y) 에 ---------- */
  const FONT = 100;
  let fam = 'sans-serif';
  let G = { cx: 30, cy: -35, h: 70 };
  function refreshFont() {
    fam = getComputedStyle(document.body).fontFamily;
    const m = document.createElement('canvas').getContext('2d');
    m.font = `600 ${FONT}px ${fam}`;
    const t = m.measureText('ㄴ');
    G = {
      cx: (t.actualBoundingBoxRight - t.actualBoundingBoxLeft) / 2,
      cy: (t.actualBoundingBoxDescent - t.actualBoundingBoxAscent) / 2,
      h: (t.actualBoundingBoxAscent + t.actualBoundingBoxDescent) || FONT * 0.7,
    };
  }
  function drawN(x, y, size, alpha) {
    if (alpha <= 0.01 || size <= 0.5) return;
    const k = size / G.h;
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);
    ctx.fillStyle = rgba(ink, alpha);
    ctx.fillText('ㄴ', -G.cx, -G.cy);
  }
  refreshFont();
  if (document.fonts) {
    document.fonts.load(`600 ${FONT}px Pretendard`, 'ㄴ').then(refreshFont, () => {});
    document.fonts.ready.then(refreshFont);
  }

  /* ---------- 불꽃 윤곽 ---------- */
  // 높이 h (0 = 밑동, 1 = 끝) 에서의 반폭 (RW 의 배). 둥근 밑동 → 0.25 에서 가장 넓음 → 끝으로 뾰족
  const A = 0.25;
  function profile(h) {
    if (h <= 0 || h >= 1) return 0;
    if (h < A) return Math.sqrt(1 - Math.pow((A - h) / A, 2));      // 밑동: 둥근 그릇
    return Math.pow((1 - h) / (1 - A), 1.75);                         // 위: 옆선이 오목하게 뾰족이 모임 (물방울보다 길쭉한 불꽃)
  }
  // 바람: 위로 갈수록 크게 휘는 가운데 줄 (불꽃 전체가 함께 일렁임)
  function bend(h, t) {
    return FH * h * h * (0.09 * Math.sin(t * 0.0016 - h * 2.4) + 0.035 * Math.sin(t * 0.0037 - h * 4.6 + 1.3));
  }
  // 가장자리 불꽃 혀: 위쪽 가장자리가 천천히 부풀었다 들어감 (왼쪽·오른쪽 따로)
  function tongue(h, t, side) {
    const p = side > 0 ? 0 : 2.1;
    return 1 + h * (0.16 * Math.sin(h * 8 - t * 0.0042 + p) + 0.08 * Math.sin(h * 15 - t * 0.0061 + p * 1.7));
  }
  // 점 (x, y) 가 불꽃 안 어디쯤인지: 0 = 가장자리 밖, 1 = 가운데. inner 면 속불꽃 윤곽(작게·낮게)
  function inside(x, y, t, inner) {
    const H0 = inner ? FH * 0.75 : FH;   // 속불꽃: 바깥 불꽃의 3/4 높이
    const R0 = inner ? RW * 0.72 : RW;   // 속불꽃: 바깥 폭의 0.72

    const y0 = inner ? baseY - FH * 0.03 : baseY;
    const h = (y0 - y) / H0;
    if (h <= 0 || h >= 1) return 0;
    const hc = (baseY - y) / FH; // 휘어짐은 바깥 불꽃과 같은 줄을 따름
    const dx = x - (cx + bend(hc, t));
    const w = R0 * profile(h) * tongue(h, t, dx);
    if (w <= 0) return 0;
    return clamp01(1 - Math.abs(dx) / w);
  }

  /* ---------- 불티 ---------- */
  const sparks = []; // { x, y, vx, vy, t0, life, s }
  function spawnSpark(t0) {
    const tipY = baseY - FH * 0.85;
    sparks.push({
      x: cx + bend(0.85, t0) + (rand() - 0.5) * RW * 0.3, y: tipY,
      vx: (rand() - 0.5) * 0.02, vy: -(0.03 + rand() * 0.03),
      t0, life: 1800 + rand() * 1400, s: CELL * (0.35 + rand() * 0.2),
    });
  }

  /* ---------- 그리기 ---------- */
  let last = performance.now();
  let sacc = 0;
  let clock = 0; // 느리게 흐르는 시간 (SPEED 배)
  function frame(now) {
    const dt = Math.min(64, Math.max(0, now - last));
    last = now;
    if (fireOn()) {
      clock += dt * SPEED;
      ink = rgb(getComputedStyle(document.body).color);
      if (!reduce) {
        sacc += dt * 0.0012 * SPEED;
        for (; sacc >= 1; sacc--) spawnSpark(now);
      }
      draw(now, clock);
    }
    requestAnimationFrame(frame);
  }

  function draw(now, t) {
    const dark = isDark();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 불꽃 둘레의 은은한 빛
    const gy = baseY - FH * 0.3;
    const glow = ctx.createRadialGradient(cx, gy, 0, cx, gy, FH * 0.6);
    glow.addColorStop(0, rgba(ink, dark ? 0.13 : 0.035));
    glow.addColorStop(1, rgba(ink, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(cx - FH, gy - FH, FH * 2, FH * 2);

    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    ctx.font = `600 ${FONT}px ${fam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // ㄴ 을 칸마다 놓고, 칸 전체가 천천히 위로 흘러감. 줄마다 반 칸씩 엇갈려 벽돌처럼
    const rise = t * FH * 0.00028;          // 흘러간 거리(px)
    const rows = Math.ceil(FH / CELL) + 2;
    const span = rows * CELL;
    const cols = Math.ceil((RW * 1.6) / CELL) + 1;
    for (let r = 0; r < rows; r++) {
      const off = (r * CELL + rise) % span;    // 밑동에서 올라간 거리
      const y = baseY + CELL * 0.5 - off;
      const ring = Math.floor((r * CELL + rise) / span); // 한 바퀴 돌 때마다 엇갈림을 바꿔 같은 무늬가 되풀이되지 않게
      const shift = ((r + ring) % 2) * CELL * 0.5 + (((r * 7 + ring * 3) % 5) - 2) * CELL * 0.08;
      const hc = clamp01((baseY - y) / FH);
      const size = CELL * lerp(1.05, 0.45, Math.pow(hc, 0.9)); // 위로 갈수록 작게
      for (let c = -cols; c <= cols; c++) {
        const x = cx + c * CELL * 1.08 + shift + bend(hc, t);
        const o = inside(x, y, t, false);
        if (o <= 0) continue;
        const core = inside(x, y, t, true);
        // 진하기: 가장자리는 스르르, 위로 갈수록 옅게, 속불꽃은 진하게
        const edge = smooth(0, 0.35, o);
        const fade = 1 - smooth(0.6, 1, hc);
        const birth = smooth(0, 0.05, hc);
        const a = edge * fade * birth * (0.4 + 0.58 * smooth(0, 0.3, core));
        drawN(x, y, size * (1 + 0.15 * core), a);
      }
    }

    // 끝에서 떨어져 나온 불티
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      const k = (now - p.t0) / p.life;
      if (k >= 1) { sparks.splice(i, 1); continue; }
      const tt = now - p.t0;
      drawN(p.x + p.vx * tt, p.y + p.vy * tt, p.s * (1 - 0.5 * k), 0.6 * smooth(0, 0.1, k) * (1 - k));
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  window.hangulFire = {
    land() { resize(); },
    reset() { sparks.length = 0; sacc = 0; },
  };

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
})();
