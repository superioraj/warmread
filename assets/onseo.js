/* ==========================================================================
   온서 溫書 — 자음이 내려 산이 되는 풍경
   · 첫 화면  : 자음이 비처럼 내리고, 글자 산이 솟고, 제목과 메뉴가 차례로 나타납니다.
   · 안쪽 페이지: 꼬리말에 글자 산을 한 번 그립니다. (+ 스크롤 등장, 이야기 걸러 보기)
   · 온서 소개  : 글자 구름이 띄운 달, 사진을 비추는 조명이 마우스를 따라 움직입니다.
   · 그 밖의 머리: 자음으로 그린 책등 · 결 · 원고지가 마우스에 반응합니다.
   ========================================================================== */
(() => {
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const css = getComputedStyle(document.documentElement);
const tone = (name, fallback) => css.getPropertyValue(name).trim() || fallback;

const INK = tone('--ink', '#2A2724');
const PAPER = tone('--paper', '#F7F7F7');
const FOG = tone('--fog', '#E2E2E0');
const LETTERS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => 1 - (1 - clamp(x)) ** 3;

/* 글꼴이 준비된 뒤에 그립니다. 혹시 늦어져도 2.5초 뒤에는 시작합니다. */
function fonts(...wanted) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const loading = Promise.allSettled(wanted.map(([font, text]) => document.fonts.load(font, text)));
  return Promise.race([loading, new Promise(done => setTimeout(done, 2500))]);
}

/* 창 크기가 실제로 달라졌을 때만, 한 프레임에 한 번 다시 그립니다. */
function onResize(canvas, redo) {
  let w = canvas.clientWidth, h = canvas.clientHeight, queued = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => {
      if (canvas.clientWidth === w && canvas.clientHeight === h) return;
      w = canvas.clientWidth; h = canvas.clientHeight;
      redo();
    });
  });
}

/* --------------------------------------------------------------------------
   글자 산
   산등성이 네 겹(먼 산 → 앞산)을 각각 따로 그려 두고 겹쳐서 씁니다.
   view 는 캔버스가 '가상의 화면' 아래쪽 몇 할을 보여 주는지입니다(첫 화면 1).
   -------------------------------------------------------------------------- */
const HEIGHT = [.745, .812, .88, .95];   // 산등성이 높이(화면 높이에 대한 비율)
const SWELL = [.10, .094, .078, .065];   // 가운데가 솟는 정도
const SIZE = [.77, .98, 1.14, .91];      // 글자 크기
const HAZE = [.27, .48, .73, 1];         // 안개(바탕) 짙기
const DEPTH = [.21, .32, .43, .54];      // 먹 짙기

function landscape(canvas, view = 1) {
  const ctx = canvas.getContext('2d');
  const scene = { ctx, w: 0, h: 0, unit: 0, layers: [] };
  let seed = 78, full = 0;

  // 늘 같은 풍경이 나오도록 씨앗이 정해진 난수를 씁니다.
  const random = scene.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const letter = scene.letter = () => LETTERS[Math.floor(random() * 14)];

  const ridge = scene.ridge = (x, l) => {
    const u = x / scene.w, v = Math.abs(2 * u - 1), sin = Math.sin;
    return full * (HEIGHT[l] - SWELL[l] * sin(v * 2.3) + .025 * sin(u * 10 + l * 2.5) + .016 * sin(18 * u + l * 1.2) + .006 * sin(29 * u + l)) - (full - scene.h);
  };

  const glyph = scene.glyph = (a, g, x, y, turn, size, alpha) => {
    a.save();
    a.translate(x, y);
    a.rotate(turn);
    a.globalAlpha = alpha;
    a.fillStyle = INK;
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    a.font = '400 ' + size + 'px Solmoe,serif';
    a.fillText(g, 0, 0);
    a.restore();
  };

  scene.build = () => {
    seed = 78;
    const w = scene.w = canvas.clientWidth, h = scene.h = canvas.clientHeight;
    const d = Math.min(2, devicePixelRatio || 1);
    full = h / view;
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const unit = scene.unit = Math.min(24, Math.max(14, full * .025), w < 600 ? 17 : 24);

    scene.layers = [];
    for (let l = 0; l < 4; l++) {
      const layer = document.createElement('canvas');
      layer.width = canvas.width;
      layer.height = canvas.height;
      const a = layer.getContext('2d');
      a.scale(d, d);
      const size = unit * SIZE[l];

      // 산의 바탕: 종이색으로 덮고 그 위에 안개를 올립니다.
      a.beginPath();
      a.moveTo(0, h);
      for (let x = 0; x < w + 3; x += 2) a.lineTo(x, ridge(x, l) + size * .31 + random() * 1.5);
      a.lineTo(w, h);
      a.fillStyle = PAPER;
      a.fill();
      a.fillStyle = FOG;
      a.globalAlpha = HAZE[l];
      a.fill();
      a.globalAlpha = 1;

      // 산을 이루는 자음들: 등성이를 따라 줄지어 쌓습니다.
      const rows = Math.ceil(.34 * full / (size * .8)) + 1;
      for (let j = 0; j < rows; j++) {
        for (let x = -random() * size; x < w + size;) {
          const z = size * (.83 + random() * .31);
          const y = ridge(x, l) + j * size * .8 + (random() - .5) * size * .19;
          if (y < h + size) {
            glyph(a, letter(), x, y, (random() - .5) * .85 + (ridge(x + 3, l) - ridge(x - 3, l)) * .11, Math.round(z), DEPTH[l] * (.73 + .27 * random()));
          }
          x += z * (.8 + .19 * random());
        }
      }
      scene.layers.push(layer);
    }
  };
  return scene;
}

/* --------------------------------------------------------------------------
   첫 화면
   -------------------------------------------------------------------------- */
function intro() {
  const canvas = $('.sky'), title = $('h1'), sub = $('.tagline');
  const header = $('.site-header'), menu = $$('.menu a');
  const scene = landscape(canvas);
  const { ctx, ridge, glyph, random, letter } = scene;

  // 등장 순서: [요소, 나타나기 시작하는 때(초)]
  const cast = [[title, 2.35], [sub, 3.25], ...menu.map((el, i) => [el, 4.35 + i * .16])];
  const END = 4.35 + (menu.length - 1) * .16 + 1.75;   // 모두 자리를 잡는 때
  const KEY = 'onseo:intro';

  let rain = [], t = 0, prev = 0, speed = 1, arrived = false;

  // 같은 방문 안에서 다시 돌아왔을 때는 연출을 건너뜁니다(새로 고침하면 다시 봅니다).
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  const reloaded = !!nav && nav.type === 'reload';
  let seen = false;
  try { seen = sessionStorage.getItem(KEY) === '1'; } catch (e) { /* 저장소를 못 쓰는 환경 */ }
  if (still || location.hash === '#home' || (seen && !reloaded)) {
    t = 8;
    if (!still) document.body.classList.add('settled');
  }

  function build() {
    scene.build();
    const { w, h, unit } = scene;
    rain = Array.from({ length: Math.max(26, Math.round(w * h / 15600)) }, () => ({
      x: random() * w,
      phase: random(),
      rot: random() * 1.6 - .8,
      period: 3.3 + random() * 4.8,
      g: letter(),
      s: Math.round(unit * (.78 + random() * .64)),
      alpha: .35 + random() * .65
    }));
    arrived = false;
    draw();
  }

  function draw() {
    const { w, h, layers } = scene;
    ctx.clearRect(0, 0, w, h);

    // 산: 먼 산부터 차례로 아래에서 솟아오릅니다.
    const rise = l => h * .42 * (1 - ease((t - .14 - (3 - l) * .48) / 3.25));
    layers.forEach((layer, l) => ctx.drawImage(layer, 0, rise(l), w, h));

    // 비: 자음이 내려와 산 위에 살짝 튀며 내려앉습니다.
    const dawn = clamp(t / .9);                       // 첫 순간에는 서서히 나타나도록
    const calm = ease((t - 1.85) / 1.45);             // 제목이 설 자리는 비워 둡니다
    for (const b of rain) {
      const p = (t / b.period + b.phase) % 1;
      const x = b.x + 19 * Math.sin(t * 1.07 + b.phase * 50);
      const floor = Math.min(...layers.map((_, l) => ridge(x, l) + rise(l))) - b.s * .4;
      const y = p < .92
        ? -35 + (floor + 35) * (.65 * p / .92 + .35 * (p / .92) ** 2)
        : floor - 4 * Math.sin((p - .92) / .08 * Math.PI);
      const edge = Math.max(Math.abs(x / w - .5) / (w < 600 ? .43 : .255), Math.abs(y / h - .395) / .32);
      let alpha = b.alpha * dawn * (1 - calm * (1 - .67 * clamp((edge - .83) * 4))) * clamp((1 - p) * 16);
      if (y < (w <= 740 ? 110 : 86)) alpha *= .08;    // 메뉴 뒤에서는 흐리게
      glyph(ctx, b.g, x, y, b.rot * Math.sin(p * 4 + b.phase), b.s, alpha);
    }

    // 제목 → 한 줄 소개 → 메뉴
    if (arrived) return;
    for (const [el, start] of cast) {
      const k = ease((t - start) / 1.75);
      el.style.opacity = k;
      el.style.transform = k < 1 ? 'translateY(' + (1 - k) * (el === title ? h * .33 : 22) + 'px)' : '';
      el.style.visibility = k ? 'visible' : 'hidden';
    }
    header.style.setProperty('--line', ease((t - 4.1) / 1.6));
    if (t >= END) {
      arrived = true;
      try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* 무시 */ }
    }
  }

  function tick(now) {
    t += Math.min(.08, (now - prev) / 1000) * speed;
    prev = now;
    if (speed > 1 && t >= END) speed = 1;
    draw();
    requestAnimationFrame(tick);
  }

  // 연출 도중 화면을 누르거나 Enter·Space·Esc 를 누르면 빠르게 넘깁니다.
  const hurry = e => {
    if (t >= END || (e.type === 'keydown' && !['Enter', ' ', 'Escape'].includes(e.key))) return;
    speed = 8;
  };
  addEventListener('pointerdown', hurry);
  addEventListener('keydown', hurry);

  // 필요한 글자만 알려 주어야 작은 글꼴 파일만 내려받습니다.
  fonts(['500 80px Solmoe', title.firstChild.nodeValue], ['400 24px Solmoe', LETTERS + sub.textContent]).then(() => {
    build();
    onResize(canvas, build);
    if (still) return;
    prev = performance.now();
    requestAnimationFrame(tick);
  });
}

/* --------------------------------------------------------------------------
   안쪽 페이지
   -------------------------------------------------------------------------- */
function footerHills() {
  const canvas = $('.hills');
  if (!canvas) return;
  const scene = landscape(canvas, .42);
  const paint = () => {
    scene.build();
    scene.layers.forEach(layer => scene.ctx.drawImage(layer, 0, 0, scene.w, scene.h));
    scene.layers = [];
  };
  fonts(['400 16px Solmoe', LETTERS]).then(() => {
    paint();
    onResize(canvas, paint);
  });
}

/* 스크롤하면 구획이 조용히 떠오릅니다. */
function reveal() {
  const targets = $$('.reveal');
  if (still || !('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('shown'));
    return;
  }
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('shown');
      watcher.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  targets.forEach(el => watcher.observe(el));
}

/* 목록 걸러 보기(지금은 쓰는 곳이 없습니다. 갈래를 나눠 보여 주고 싶을 때 씁니다)
   <div class="filter" data-for="목록 id"> 안의 버튼 data-type 과 목록 항목의 data-type 을 맞춥니다. */
function filters() {
  for (const group of $$('.filter')) {
    const list = document.getElementById(group.dataset.for);
    if (!list) continue;
    group.addEventListener('click', e => {
      const chosen = e.target.closest('button');
      if (!chosen) return;
      $$('button', group).forEach(b => b.setAttribute('aria-pressed', String(b === chosen)));
      const type = chosen.dataset.type;
      $$('[data-type]', list).forEach(item => { item.hidden = type !== 'all' && item.dataset.type !== type; });
    });
  }
}

/* --------------------------------------------------------------------------
   온서 소개: 글자 구름이 띄운 달
   구름을 그려서 달을 드러내는 옛 그림의 방법(홍운탁월)을 자음으로 옮겼습니다.
   달은 비워 둔 종이이고, 둘레의 자음이 구름입니다.
   마우스가 지나가면 구름이 안개처럼 비켜나고, 달은 마우스 쪽으로 조금 기웁니다.
   마우스가 달에 닿으면 달무리가 따듯하게 번집니다(溫).
   -------------------------------------------------------------------------- */
function moon() {
  const canvas = $('.moon');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const pointer = { x: 0, y: 0, on: false };
  const lean = { x: 0, y: 0, warm: 0 };          // 달이 기운 만큼, 달무리의 온기(0~1)
  let w = 0, h = 0, d = 1, R = 0, bits = [], seed = 41, frame = 0, prev = 0;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const build = () => {
    seed = 41;
    w = canvas.clientWidth; h = canvas.clientHeight;
    d = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * d;
    canvas.height = h * d;
    const title = $('h1', canvas.parentNode);               // 달은 제목이 들어앉을 만큼만 큽니다
    const fit = title ? parseFloat(getComputedStyle(title).fontSize) * 3 : 215;
    R = Math.min(w * .36, h * .33, fit, 215);               // 달의 반지름
    const ax = Math.min(w * .5, R * 3.5), ay = h * .5;      // 구름이 퍼지는 범위(가로로 길게)
    const unit = Math.max(12, Math.min(19, R * .09));
    const tries = Math.round(4 * ax * ay / (unit * unit) * 2.6);

    bits = [];
    for (let i = 0; i < tries; i++) {
      const x = (random() * 2 - 1) * ax, y = (random() * 2 - 1) * ay;
      const r = Math.hypot(x, y), far = Math.hypot(x / ax, y / ay);
      const dice = random(), tone = random(), g = LETTERS[Math.floor(random() * 14)];
      const scale = random(), turn = random(), depth = random();
      if (r < R * .93 || far >= 1) continue;
      const out = (r - R) / R;                                // 달 가장자리에서 얼마나 멀리 있는지
      // 달 둘레의 짙은 띠: 오른쪽 위는 구름이 걷혀 달이 여백으로 풀립니다.
      const open = .5 + .5 * Math.cos(Math.atan2(y, x) + .8);
      const ring = Math.exp(-((out / .13) ** 2)) * (1 - .86 * open ** 1.8) * .9;
      // 가로로 길게 흐르는 구름의 결
      const drift = .5 + .5 * Math.sin(y / R * 5.2 + Math.sin(x / R * 1.15 + 1.7) * 1.3 + 1.1);
      const cloud = (1 - far) ** .9 * Math.exp(-((out / 1.7) ** 2)) * drift ** 2.4 * .8;
      const dense = Math.max(ring, cloud);
      if (dice > dense) continue;
      bits.push({
        x, y, g,
        size: Math.round(unit * (.78 + Math.floor(scale * 4) * .16)),
        turn: (turn - .5) * 1.1,
        alpha: (.09 + .33 * dense) * (.6 + .4 * tone) * Math.min(1, (1 - far) * 3.2),
        z: .25 + .75 * depth,                                 // 깊이: 가까운 글자일수록 많이 움직입니다
        ox: 0, oy: 0, ot: 0
      });
    }
    bits.sort((a, b) => a.size - b.size);                     // 같은 크기끼리 모아 그립니다
    draw();
  };

  const draw = () => {
    const cx = w / 2, cy = h / 2;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 0;
    for (const b of bits) {
      if (b.size !== size) ctx.font = '400 ' + (size = b.size) + 'px Solmoe,serif';
      const t = b.turn + b.ot, cos = Math.cos(t) * d, sin = Math.sin(t) * d;
      ctx.setTransform(cos, sin, -sin, cos, (cx + b.x + b.ox) * d, (cy + b.y + b.oy) * d);
      ctx.globalAlpha = b.alpha;
      ctx.fillText(b.g, 0, 0);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.globalAlpha = 1;

    const mx = cx + lean.x, my = cy + lean.y, warm = lean.warm;
    if (warm > .004) {                                        // 달무리
      const halo = ctx.createRadialGradient(mx, my, R * .92, mx, my, R * 1.62);
      halo.addColorStop(0, 'rgba(255,242,220,' + .5 * warm + ')');
      halo.addColorStop(.45, 'rgba(255,243,222,' + .16 * warm + ')');
      halo.addColorStop(1, 'rgba(255,243,222,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, R * 1.62, 0, 7);
      ctx.fill();
    }
    // 달: 종이보다 조금 더 흰 여백. 마우스가 닿으면 온기가 돕니다.
    ctx.fillStyle = 'rgb(' + Math.round(252 + 2 * warm) + ',' + Math.round(252 - warm) + ',' + Math.round(250 - 6 * warm) + ')';
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, 7);
    ctx.fill();
  };

  const tick = now => {
    const dt = Math.min(.05, (now - prev) / 1000);
    prev = now;
    const k = 1 - Math.exp(-dt * 5.5), cx = w / 2, cy = h / 2;
    const nx = pointer.on ? Math.max(-1, Math.min(1, (pointer.x - cx) / (w / 2))) : 0;
    const ny = pointer.on ? Math.max(-1, Math.min(1, (pointer.y - cy) / (h / 2))) : 0;
    const touch = pointer.on && Math.hypot(pointer.x - cx - lean.x, pointer.y - cy - lean.y) < R ? 1 : 0;
    const reach = Math.max(90, R * .62);                      // 마우스 둘레에서 구름이 비켜나는 범위
    let rest = Math.abs(nx * R * .07 - lean.x) + Math.abs(ny * R * .05 - lean.y) + Math.abs(touch - lean.warm) * 8;

    lean.x += (nx * R * .07 - lean.x) * k;
    lean.y += (ny * R * .05 - lean.y) * k;
    lean.warm += (touch - lean.warm) * (1 - Math.exp(-dt * 3.2));

    for (const b of bits) {
      let tx = -nx * 20 * b.z, ty = -ny * 11 * b.z, tt = 0;
      if (pointer.on) {
        const dx = cx + b.x + tx - pointer.x, dy = cy + b.y + ty - pointer.y, far = Math.hypot(dx, dy) || 1;
        if (far < reach) {
          const push = (1 - far / reach) ** 2;
          tx += dx / far * push * reach * .42;
          ty += dy / far * push * reach * .42;
          tt = push * (b.z - .6) * 2.2;
        }
      }
      rest = Math.max(rest, Math.abs(tx - b.ox), Math.abs(ty - b.oy));
      b.ox += (tx - b.ox) * k;
      b.oy += (ty - b.oy) * k;
      b.ot += (tt - b.ot) * k;
    }
    draw();
    frame = rest > .06 ? requestAnimationFrame(tick) : 0;      // 다 가라앉으면 멈춥니다
  };
  const wake = () => {
    if (frame) return;
    prev = performance.now();
    frame = requestAnimationFrame(tick);
  };

  fonts(['400 16px Solmoe', LETTERS]).then(() => {
    build();
    onResize(canvas, build);
    if (still) return;
    follow((x, y) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = x - box.left;
      pointer.y = y - box.top;
      pointer.on = pointer.y > -60 && pointer.y < h + 60;     // 달 가까이에 있을 때만
      wake();
    }, () => { pointer.on = false; wake(); });
  });
}

/* --------------------------------------------------------------------------
   권하는 책 · 책 이야기 · 작가 소개: 머리의 글자 그림
   온서 소개의 달처럼 자음으로 은은하게 그리고, 제목은 먹으로 또렷이 둡니다.
   · 책등(권하는 책)  : 글자를 세로로 쌓은 책들이 제목 양옆에 서 있고, 마우스 가까운 책이 뽑혀 올라옵니다.
   · 결(책 이야기)    : 제목 위아래로 글자 줄이 물결치고, 마우스를 따라 흐르고 일렁입니다.
   · 원고지(작가 소개): 칸마다 한 자씩. 마우스가 지나간 칸에 글씨가 써졌다가 스밉니다.
   -------------------------------------------------------------------------- */
const pick = random => LETTERS[Math.floor(random() * 14)];

/* 마우스가 움직이거나 손가락이 닿아 움직일 때 move(x, y)를, 화면을 떠나면 away()를 부릅니다.
   터치 화면에서는 스크롤하는 손가락의 자리가 곧 마우스 자리입니다. */
function follow(move, away) {
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY); }, { passive: true });
  const touch = e => (e.touches[0] ? move(e.touches[0].clientX, e.touches[0].clientY) : away());
  for (const type of ['touchstart', 'touchmove']) addEventListener(type, touch, { passive: true });
  for (const type of ['touchend', 'touchcancel', 'blur']) addEventListener(type, away, { passive: true });
  document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') away(); });
}

/* 세 그림이 함께 쓰는 틀: 캔버스 크기 맞추기, 제목 자리 재기, 마우스 자리, 움직일 때만 그리기.
   make(s) 는 한 장면을 지어 '한 걸음 그리는 함수'를 돌려주고, 그 함수는 아직 움직이는 중이면 true 를 돌려줍니다. */
function stage(canvas, make) {
  const hero = canvas.parentNode, title = $('h1', hero), desc = $('.desc', hero);
  const s = { ctx: canvas.getContext('2d'), w: 0, h: 0, d: 1, px: 0, py: 0, on: false, title: null, random: null };
  let step = null, frame = 0, prev = 0;

  const build = () => {
    let seed = 29;
    s.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    s.w = canvas.clientWidth;
    s.h = canvas.clientHeight;
    s.d = Math.min(2, devicePixelRatio || 1);
    canvas.width = s.w * s.d;
    canvas.height = s.h * s.d;
    // 제목 글씨가 실제로 차지하는 자리(캔버스 기준)
    const range = document.createRange();
    range.selectNodeContents(title);
    s.title = {
      size: parseFloat(getComputedStyle(title).fontSize),
      wide: range.getBoundingClientRect().width,
      top: title.offsetTop,
      mid: title.offsetTop + title.offsetHeight / 2,
      bottom: desc ? desc.offsetTop + desc.offsetHeight : title.offsetTop + title.offsetHeight
    };
    step = make(s);
    step(0);
  };
  const tick = now => {
    const dt = Math.min(.05, (now - prev) / 1000);
    prev = now;
    frame = step(dt) ? requestAnimationFrame(tick) : 0;        // 다 가라앉으면 멈춥니다
  };
  const wake = () => {
    if (frame || !step) return;
    prev = performance.now();
    frame = requestAnimationFrame(tick);
  };

  fonts(['400 16px Solmoe', LETTERS], ['500 60px Solmoe', title.textContent]).then(() => {
    build();
    onResize(canvas, build);
    if (still) return;
    follow((x, y) => {
      const box = canvas.getBoundingClientRect();
      s.px = x - box.left;
      s.py = y - box.top;
      s.on = s.py > -40 && s.py < s.h + 40;
      wake();
    }, () => { s.on = false; wake(); });
  });
}

/* 책등: 글자를 세로로 쌓은 책들. 제목은 그 사이에 선, 권하는 한 권입니다. */
function spines(s) {
  const { ctx, w, random } = s, cx = w / 2, F = s.title.size;
  const below = cx - s.title.wide / 2 < 150;                 // 좁은 화면: 제목 옆에 설 자리가 없으면 소개 글 아래에 선반을 놓습니다
  const base = Math.round(below ? Math.min(s.h - 14, s.title.bottom + F * 1.9) : s.title.mid + F * .44);   // 책들이 서는 선반
  const reach = Math.min(cx - 8, 620);
  const books = [];
  for (const side of [-1, 1]) {
    for (let x = below ? 2 + random() * 3 : s.title.wide / 2 + F * .5; x < reach;) {
      const g = Math.round(12 + random() * 8);               // 글자 크기 = 책의 두께
      const n = Math.max(2, Math.round(F * (below ? .5 + random() * .75 : .58 + random()) / g));   // 글자 수 = 책의 키
      const lean = random() < .1 ? (random() < .5 ? -1 : 1) * (.1 + random() * .12) : 0;   // 가끔 기대어 선 책
      const tone = .14 + .32 * random(), letters = Array.from({ length: n }, () => pick(random));
      books.push({ x: cx + side * (x + g / 2), g, lean, letters, alpha: tone * (1 - x / reach) ** (below ? .55 : .75), near: 0 });
      x += g + 2 + random() * 3.5 + (lean ? g * .9 : 0) + (random() < .12 ? 10 + random() * 16 : 0);
    }
  }
  const shelf = ctx.createLinearGradient(cx - reach, 0, cx + reach, 0);
  shelf.addColorStop(0, 'rgba(42,39,36,0)');
  shelf.addColorStop(.5, 'rgba(42,39,36,.2)');
  shelf.addColorStop(1, 'rgba(42,39,36,0)');

  return dt => {
    const k = 1 - Math.exp(-dt * 9), close = s.on && Math.abs(s.py - base + F * .4) < (below ? 110 : 170);
    let moving = false;
    ctx.setTransform(s.d, 0, 0, s.d, 0, 0);
    ctx.clearRect(0, 0, w, s.h);
    ctx.fillStyle = shelf;
    ctx.fillRect(cx - reach, base + 2, reach * 2, 1);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of books) {
      const goal = close ? Math.max(0, 1 - Math.abs(s.px - b.x) / 46) ** 2 : 0;
      if (Math.abs(goal - b.near) > .004) moving = true;
      b.near += (goal - b.near) * k;
      const cos = Math.cos(b.lean) * s.d, sin = Math.sin(b.lean) * s.d;
      ctx.setTransform(cos, sin, -sin, cos, b.x * s.d, (base - b.near * 13) * s.d);   // 뽑혀 올라오는 만큼
      ctx.globalAlpha = Math.min(.9, b.alpha + b.near * .5);
      ctx.font = '400 ' + b.g + 'px Solmoe,serif';
      b.letters.forEach((g, i) => ctx.fillText(g, 0, -(i + .52) * b.g * .97));
    }
    ctx.globalAlpha = 1;
    return moving;
  };
}

/* 결: 이야기가 흐르듯 물결치는 글자 줄. 제목에 가까운 줄일수록 짙습니다. */
function waves(s) {
  const { ctx, w, h, random } = s, cx = w / 2, reach = Math.min(cx - 4, 660);
  const lines = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = side < 0 ? s.title.top - 20 - i * 31 : s.title.bottom + 30 + i * 31;
      if (y < 16 || y > h - 16) continue;
      const g = 15.5 - i * 1.6, gap = g * 1.22;
      lines.push({
        y, g, gap, pace: 1 + i * .22,
        amp: 6 + i * 4.5 + random() * 3, len: 330 + random() * 230, turn: random() * 6.28,
        alpha: .36 - i * .1,
        letters: Array.from({ length: Math.floor(reach * 2 / gap) }, () => pick(random))
      });
    }
  }
  const at = { x: cx, y: h / 2, here: 0 };                   // 마우스를 부드럽게 따라가는 자리
  let flow = 0, speed = 0, last = null;

  return dt => {
    const k = 1 - Math.exp(-dt * 6);
    if (s.on && last !== null) speed += (s.px - last) * .0011;   // 마우스가 움직인 만큼 결이 흘러갑니다
    last = s.on ? s.px : null;
    speed *= Math.exp(-dt * 3.2);
    flow += speed;
    at.x += (s.px - at.x) * k;
    at.y += (s.py - at.y) * k;
    at.here += ((s.on ? 1 : 0) - at.here) * k;

    ctx.setTransform(s.d, 0, 0, s.d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of lines) {
      ctx.font = '400 ' + l.g + 'px Solmoe,serif';
      const wave = 6.283 / l.len, lift = Math.exp(-(((l.y - at.y) / 120) ** 2)) * at.here;
      l.letters.forEach((g, j) => {
        const x = cx - reach + (j + .5) * l.gap;
        const fade = (1 - Math.abs(x - cx) / reach) ** 1.15;
        const swell = lift * Math.exp(-(((x - at.x) / 170) ** 2));          // 마우스 둘레에서 결이 일어납니다
        const amp = l.amp * (1 + 1.7 * swell), angle = x * wave + l.turn + flow * l.pace;
        const tilt = Math.atan(Math.cos(angle) * amp * wave), cos = Math.cos(tilt) * s.d, sin = Math.sin(tilt) * s.d;
        ctx.setTransform(cos, sin, -sin, cos, x * s.d, (l.y + Math.sin(angle) * amp) * s.d);
        ctx.globalAlpha = Math.min(.8, l.alpha * fade * (1 + .9 * swell));
        ctx.fillText(g, 0, 0);
      });
    }
    ctx.globalAlpha = 1;
    return Math.abs(speed) > .0003 || Math.abs((s.on ? 1 : 0) - at.here) > .004
      || (s.on && Math.abs(s.px - at.x) + Math.abs(s.py - at.y) > .3);
  };
}

/* 원고지: 위쪽 줄에는 이미 글이 적혀 있고, 아래는 아직 빈 칸입니다. 마우스가 지나가면 그 칸에 글씨가 써집니다. */
function sheet(s) {
  const { ctx, w, h, random } = s, cx = w / 2;
  const c = Math.round(Math.max(20, Math.min(27, w / 46)));   // 한 칸
  const narrow = w < 560;
  const pitch = c + Math.round(c * .36);                      // 칸 + 줄 사이의 좁은 띠
  const cols = Math.min(42, Math.floor((w - 12) / c)), rows = Math.max(3, Math.min(9, Math.floor((h - 20 + pitch - c) / pitch)));
  const tall = rows * pitch - (pitch - c), heart = (s.title.top + s.title.bottom) / 2;      // 제목을 가운데에 두고 펼칩니다
  const left = Math.round(cx - cols * c / 2), top = Math.round(Math.max(6, Math.min(h - tall - 6, heart - tall / 2)));
  // 제목과 소개 글이 놓인 자리는 비워 둡니다
  const box = { l: cx - s.title.wide / 2 - c * .8, r: cx + s.title.wide / 2 + c * .8, t: s.title.top + s.title.size * .02, b: s.title.bottom + 6 };

  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = left + col * c, y = top + r * pitch, mx = x + c / 2, my = y + c / 2;
      const u = Math.abs(mx - cx) / (cols * c / 2), v = Math.abs(my - top - tall / 2) / (rows * pitch / 2);
      const edge = Math.min(1, 1.3 * (1 - u ** 2)) * Math.min(1, 1.45 * (1 - v ** 2.2));    // 가장자리로 갈수록 옅게
      const out = Math.hypot(Math.max(box.l - mx, 0, mx - box.r), Math.max(box.t - my, 0, my - box.b));
      const show = Math.max(0, edge) * Math.min(1, out / (c * (narrow ? 1.5 : 2.7))) ** 1.3;   // 제목 둘레는 스미듯 비움
      cells.push({ x, y, r, col, show, g: '', ink: 0, age: 9, fixed: false });
    }
  }
  // 이미 적힌 글: 제목 위쪽 줄에, 첫 칸을 들여 쓰고 낱말마다 한 칸씩 띄웁니다
  const written = cells.filter(cell => cell.y + c < box.t - c * .4);
  let word = 0, n = -1, stop = written.length - Math.round(cols * (.35 + random() * .3));
  written.forEach((cell, i) => {
    if (i >= stop) return;
    if (cell.col === 0 && n < 0) { n = 0; word = 2 + Math.floor(random() * 4); return; }     // 문단 첫 칸 들여쓰기
    if (n < 0) n = 0;
    if (word === 0) { word = 2 + Math.floor(random() * 4); return; }                        // 띄어쓰기
    word--;
    cell.g = pick(random);
    cell.fixed = true;
    cell.ink = .5 + random() * .5;
  });

  // 칸의 줄은 한 번만 그려 둡니다
  const grid = document.createElement('canvas');
  grid.width = s.w * s.d;
  grid.height = s.h * s.d;
  const a = grid.getContext('2d');
  a.scale(s.d, s.d);
  a.strokeStyle = INK;
  a.lineWidth = 1;
  for (const cell of cells) {
    if (cell.show < .03) continue;
    a.globalAlpha = (narrow ? .13 : .095) * cell.show;
    a.strokeRect(cell.x + .5, cell.y + .5, c, c);
  }

  const find = (x, y) => {
    const col = Math.floor((x - left) / c), r = Math.floor((y - top) / pitch);
    return col < 0 || col >= cols || r < 0 || r >= rows || y - top - r * pitch > c ? null : cells[r * cols + col];
  };
  const fresh = new Set();
  let last = null, count = 0;

  return dt => {
    // 마우스가 지나온 길을 따라, 빈 칸에 ㄱ ㄴ ㄷ … 차례로 씁니다
    if (s.on) {
      const from = last || { x: s.px, y: s.py }, far = Math.hypot(s.px - from.x, s.py - from.y);
      for (let i = 0, steps = Math.max(1, Math.ceil(far / (c / 2))); i <= steps; i++) {
        const cell = find(from.x + (s.px - from.x) * i / steps, from.y + (s.py - from.y) * i / steps);
        if (!cell || cell.fixed || cell.show < .12) continue;
        if (!fresh.has(cell) || cell.age > 3.4) cell.g = LETTERS[count++ % 14];
        cell.age = 0;
        fresh.add(cell);
      }
      last = { x: s.px, y: s.py };
    } else last = null;

    ctx.setTransform(s.d, 0, 0, s.d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(grid, 0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 ' + Math.round(c * .64) + 'px Solmoe,serif';
    for (const cell of cells) {
      if (!cell.fixed) continue;
      ctx.globalAlpha = .3 * cell.ink * cell.show;
      ctx.fillText(cell.g, cell.x + c / 2, cell.y + c / 2 + 1);
    }
    for (const cell of fresh) {
      cell.age += dt;
      const goal = cell.age < 3.4 ? 1 : 0;                                  // 잠시 머물다 종이에 스밉니다
      cell.ink += (goal - cell.ink) * (1 - Math.exp(-dt * (goal ? 13 : 1.3)));
      if (!goal && cell.ink < .012) { cell.ink = 0; fresh.delete(cell); continue; }
      ctx.globalAlpha = .62 * cell.ink * Math.min(1, cell.show * 1.6);
      ctx.fillText(cell.g, cell.x + c / 2, cell.y + c / 2 + 1);
    }
    ctx.globalAlpha = 1;
    return fresh.size > 0;
  };
}

function lettered() {
  const canvas = $('.art');
  const make = canvas && { spines, waves, sheet }[canvas.dataset.art];
  if (make) stage(canvas, make);
}

/* 온서 소개: 사진 위에서는 마우스가 조명입니다.
   사진을 한 겹 더 올려 밝게 해 두고(.lit), 마우스 자리만 드러냅니다. 자리는 --lx, --ly 로 style.css 에 넘깁니다. */
function lamps() {
  if (still) return;
  for (const frame of $$('.person .frame')) {
    const photo = $('img', frame);
    if (!photo) continue;
    const lit = photo.cloneNode();
    lit.className = 'lit';
    lit.alt = '';
    lit.setAttribute('aria-hidden', 'true');
    frame.append(lit);
    frame.classList.add('lamp');
    const aim = e => {
      const box = frame.getBoundingClientRect();
      frame.style.setProperty('--lx', ((e.clientX - box.left) / box.width * 100).toFixed(1) + '%');
      frame.style.setProperty('--ly', ((e.clientY - box.top) / box.height * 100).toFixed(1) + '%');
    };
    frame.addEventListener('pointermove', aim, { passive: true });
    frame.addEventListener('pointerdown', aim, { passive: true });    // 터치 화면: 누른 자리를 비춥니다
  }
}

/* 터치 화면에는 '마우스를 올린다'가 없으므로, 스크롤하다 화면 가운데 띠를 지나는 것을 올린 것으로 칩니다.
   그 동안 .on 이 붙고, 모양은 style.css 의 .on 규칙이 맡습니다(낙관 · 한 획 · 사진 조명 · 이름 붓글씨 · 책 · 밑줄). */
function touchFocus() {
  if (still || matchMedia('(hover: hover)').matches || !('IntersectionObserver' in window)) return;
  const watch = new IntersectionObserver(
    entries => entries.forEach(e => e.target.classList.toggle('on', e.isIntersecting)),
    { rootMargin: '-36% 0px -36% 0px' }
  );
  $$('.name-glyphs figure, .values li, .person, .book, .feature-book .frame, .episode, .author-index li').forEach(el => watch.observe(el));
}

/* 마우스를 올리면 붓으로 쓰듯 한 글자씩 다시 써집니다(메뉴, 사람 이름, 작가 목록의 이름).
   글자마다 <span class="stroke">로 나누고, 실제 움직임은 style.css(.stroke)가 맡습니다. */
function brushText(selector) {
  if (still) return;
  for (const el of $$(selector)) {
    const text = el.textContent;
    if (!text.trim() || el.children.length) continue;         // 비어 있는 자리(안내 문구)는 그대로 둡니다
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const line = document.createElement('span');   // 링크가 flex라서, 띄어쓰기를 지키려면 한 줄로 묶어야 합니다
    line.setAttribute('aria-hidden', 'true');
    el.append(line);
    let i = 0;
    for (const ch of text) {
      if (!ch.trim()) { line.append(ch); continue; }
      const span = document.createElement('span');
      span.className = 'stroke';
      span.dataset.c = ch;
      span.style.setProperty('--i', i++);
      span.textContent = ch;
      line.append(span);
    }
  }
}

brushText('.menu a, .person h3, .author-index h3');
if (document.body.classList.contains('intro')) {
  intro();
} else {
  footerHills();
  reveal();
  filters();
  moon();
  lamps();
  lettered();
  touchFocus();
}
})();
