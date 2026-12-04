/* ============================================================
   쇼츠 에디터 — 단일 파일 정적 웹앱
   서버 없이 브라우저 안에서만 동작합니다.
   ============================================================ */
'use strict';
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Nanum Gothic",system-ui,-apple-system,sans-serif';
  const FONTS = {
    sans: FONT,
    title: '"Black Han Sans","Gmarket Sans","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif',
    round: '"Cafe24 Ssurround","BMJUA","Nanum Pen Script","Noto Sans KR","Apple SD Gothic Neo",sans-serif',
    serif: '"Nanum Myeongjo","Noto Serif KR","Batang","AppleMyungjo",serif',
    // 앱에 동봉한 웹폰트(fonts/) — 프리셋 A·B·C·D·T1·T2가 실제로 이 패밀리를 그린다
    gmarket: '"Gmarket Sans","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif',
    score: '"S-Core Dream","Gmarket Sans","Noto Sans KR","Malgun Gothic",sans-serif',
    pretendard: '"Pretendard","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif',
    nanumneo: '"NanumSquare Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif'
  };
  // 웹폰트 명세 — 키 = FONTS 키. 파일은 ./fonts/ 에서 @font-face 로 불러온다.
  const WEBFONT = {
    gmarket: { family: 'Gmarket Sans', weights: [700], file: 'fonts/GmarketSansBold.woff2' },
    score: { family: 'S-Core Dream', weights: [700, 800], file: 'fonts/SCDream7-ExtraBold.woff' },
    pretendard: { family: 'Pretendard', weights: [700], file: 'fonts/Pretendard-Bold.woff2' },
    nanumneo: { family: 'NanumSquare Neo', weights: [700], file: 'fonts/NanumSquareNeoBold.woff2' }
  };
  // 화면 글꼴 키 → 실제로 받아야 할 웹폰트 키 (없으면 시스템 폰트만 쓴다)
  const WEBFONT_OF = { title: 'gmarket', gmarket: 'gmarket', score: 'score', pretendard: 'pretendard', nanumneo: 'nanumneo' };
  const DEMO_DURATION = 15;
  // 한국어 자막 모션 라이브러리 (build.py가 index.html에 인라인한다)
  const KM = (typeof window !== 'undefined' && window.KoreanMotion) || null;
  // MP4 작업 파일에 적을 폰트 이름 (ASS는 CSS 글꼴 스택을 모르므로 대표 패밀리만)
  const JOB_FONT = {
    sans: 'Noto Sans CJK KR', title: 'Gmarket Sans', round: 'Cafe24 Ssurround', serif: 'Nanum Myeongjo',
    gmarket: 'Gmarket Sans', score: 'S-Core Dream', pretendard: 'Pretendard', nanumneo: 'NanumSquare Neo'
  };

  /* ---------------- state ---------------- */
  const S = {
    aspect: '9:16',
    quality: '1080',
    filter: { b: 100, c: 100, s: 100, h: 0 },
    preset: '기본',
    flip: false,
    speed: 1,
    zoom: 100,
    offX: 0,
    offY: 0,
    blurBg: false,
    safe: false,
    trimStart: 0,
    trimEnd: DEMO_DURATION,
    // 다중 클립 타임라인 (각 클립: dur, a~b 트림, vol, mute, acw 무음분석, strip 썸네일)
    clips: [],
    selClip: 0,
    font: 'sans',
    ls: 0,
    lh: 1.45,
    // 자간·행간을 직접 고치기 전에는 테마 값(-0.012em / 1.26)을 그대로 쓴다
    lsAuto: true,
    lhAuto: true,
    // 템플릿(§2.3 2축 모델) — keys: id, canvas, stage, title, sub, comment, titleColor, subPos, titleY, commentY
    tpl: {
      id: 'fill', canvas: 'video', stage: 'cover', title: 'plain', sub: 'outline', comment: 'white',
      titleColor: '#ffffff', subPos: 0.70, titleY: 0.10, commentY: 0.455, badge: true
    },
    audio: { vol: 100, fadeIn: 0, fadeOut: 0 },
    bgm: { on: false, vol: 30, name: '' },
    sfx: { id: 'none', at: 'start', vol: 70 },
    // 한 클립 안에서 속도를 점진적으로 바꾼다(시간 적분으로 미리보기·내보내기를 맞춘다)
    speedRamp: { mode: 'none', strength: 45, span: 100 },
    // 음정 유지 ON/OFF + 반음 단위 피치 조절
    pitch: { lock: true, semi: 0 },
    denoise: { on: false, strength: 55 },
    level: { on: false, strength: 55 },
    duck: { on: false, depth: 32 },
    autocut: { on: false, thr: -38, minSil: 0.4, analyzed: false, windows: [], hop: 0.02 },
    // 컷(씬) 분할 — 분할점은 결과(출력) 영상 시간 기준. 컷마다 댓글 카드·코너 라벨을 따로 둔다.
    cut: { pts: [], every: 0, sens: 55, step: 0.3, found: [] },
    cutOv: [],     // 컷이 2개 이상일 때만 쓰는 컷별 오버레이(0번은 S.ov 값의 복사본)
    cutSel: 0,     // 오버레이 탭에서 편집 중인 컷
    ov: {
      title: { on: true, badge: 'HOT', badgeColor: '#ff2d55', title: '이 장면 하나로', hl: '난리 났다', hlColor: '#ffe14d' },
      comment: { on: true, user: 'daily_kpop', hearts: '1.2만', text: '소름 돋았어요 이건 진짜', hl: '소름' },
      corner: { on: true, left: '연예뉴스 | 2026.11.24', right: '@my_shorts' },
      sub: { on: true, style: 'chip-wipe', theme: 'reels-dark', text: '여기서 반전 있습니다', color: '#ffffff' }
    },
    // 네쇼프로젝트 — 네이버 클립·쇼핑 커넥트 4구간 조판 + 코랩 TTS 컷 싱크
    naesho: {
      on: false, preset: 'A', stage: 'full', guide: false,
      font: 'gmarket', bg: 'bar', bgAlpha: 0.70,
      hookOn: true, hook1: '겨울 앞유리 성에', hook2: '삼십 초면 끝',
      subOn: true, sub: '이거 하나면 아침 준비가 빨라져요', subPerClip: {},
      emphasis: '삼십 초', subColor: '#ffffff', hlColor: '#FFD400', subHl: true,
      size: 100, motion: 'punch',
      cta: 'clip', ctaText: '', ctaLast2: false,
      ttsVol: 100
    }
  };

  const PRESETS = {
    '기본': { b: 100, c: 100, s: 100, h: 0 },
    '선명하게': { b: 106, c: 118, s: 124, h: 0 },
    '시네마': { b: 94, c: 114, s: 90, h: -6 },
    '쿨톤': { b: 103, c: 104, s: 106, h: -14 },
    '웜톤': { b: 106, c: 103, s: 112, h: 14 }
  };

  const RAMP_NAME = {
    none: '램프 없음', up: '서서히 빠르게', down: '서서히 느리게',
    highlight: '하이라이트 감속', jump: '점프 가속'
  };

  /* ---------------- 템플릿 19종 (build/templates.json 인라인) ----------------
     19종 = 캔버스 색 × 영상 배치 × 제목 조판 × 자막 모양 × 댓글 카드의 조합이다.
     templates.json 의 16종은 지금 엔진으로 바로 그릴 수 있고, 칸 분할 3종은
     두 영상을 동시에 놓는 컴포지터가 필요해 pending 으로 따로 둔다. */
  const TPL_DOC = (typeof window !== 'undefined' && window.SOCUT_TEMPLATES) || { templates: [], pending: [] };
  const TPL = {};
  const TPL_LIST = (TPL_DOC.templates || []).slice();
  TPL_LIST.forEach(function (t) { TPL[t.id] = t; });
  const TPL_PENDING = (TPL_DOC.pending || []).slice();

  function tplNow() {
    return S.tpl || {};
  }

  function tplById(id) {
    return TPL[id] || null;
  }

  // 템플릿 하나를 적용한다. 글자 내용은 그대로 두고 조판·색·캔버스만 바꾼다.
  function applyTemplate(id, opts) {
    const t = tplById(id);
    if (!t) return false;
    opts = opts || {};
    S.tpl = {
      id: t.id,
      canvas: t.canvas || 'video',
      stage: t.stage || 'cover',
      title: t.title || 'plain',
      sub: t.sub || 'outline',
      comment: t.comment || 'none',
      titleColor: t.titleColor || '#ffffff',
      subPos: t.subPos == null ? 0.70 : t.subPos,
      titleY: t.titleY == null ? 0.10 : t.titleY,
      commentY: t.commentY == null ? 0.455 : t.commentY,
      badge: t.badge !== false
    };
    if (t.hlColor) S.ov.title.hlColor = t.hlColor;
    if (t.subColor) S.ov.sub.color = t.subColor;
    if (t.font) S.font = t.font;
    if (t.motion) S.ov.sub.style = t.motion;
    // 댓글 카드는 템플릿이 포함한 경우에만 켠다(나머지 13종은 카드 없는 조판)
    S.ov.comment.on = (S.tpl.comment !== 'none');
    if (S.tpl.stage !== 'cover') S.blurBg = false;
    if (S.cutOv && S.cutOv.length) {
      // 컷별 카드에도 같은 on/off 를 맞춘다
      S.cutOv.forEach(function (o) {
        if (!o || !o.comment) return;
        o.comment.on = S.ov.comment.on;
        if (t.hlColor) { /* 컷별 제목 색은 그대로 둔다 */ }
      });
    }
    syncUI();
    renderTplUI();
    renderOverlayUI(pxPerSec ? pxPerSec() : 0);
    dirty = true;
    if (!opts.silent) toast('템플릿 적용 · ' + t.name);
    return true;
  }

  // 2축(캔버스·배치·조판·자막·댓글)만 따로 바꿀 때
  function setTplAxis(key, v) {
    if (!S.tpl) S.tpl = {};
    S.tpl.id = 'custom';
    S.tpl[key] = v;
    if (key === 'comment') S.ov.comment.on = (v !== 'none');
    if (key === 'stage' && v !== 'cover') S.blurBg = false;
    if (key === 'sub') {
      // 자막 틀을 바꿈 때 그 틀이 보이도록 기본 색을 맞춰 준다
      if (v === 'lime') S.ov.sub.color = '#c6f432';
      else if (v === 'small') S.ov.sub.color = '#c9ced8';
      else if (v === 'box') S.ov.sub.color = '#e5342b';
      else if (v === 'bright') S.ov.sub.color = '#111111';
      else if (v === 'band' || v === 'outline' || v === 'tilt') {
        if (!S.ov.sub.color || S.ov.sub.color.toLowerCase() === '#111111') S.ov.sub.color = '#ffffff';
      }
    }
    syncUI();
    renderTplUI();
    dirty = true;
  }

  /* ---------------- dom ---------------- */
  const preview = $('#preview');
  const pctx = preview.getContext('2d');
  const btnPlay = $('#btnPlay');
  const timebar = $('#timebar');
  const timeFill = $('#timeFill');
  const timeLabel = $('#timeLabel');
  const speedChip = $('#speedChip');
  const speedFineEl = $('#speedFine');
  const outSpeedFine = $('#outSpeedFine');
  const speedOutHint = $('#speedOutHint');
  const srcInfo = $('#srcInfo');
  const trimStartEl = $('#trimStart');
  const trimEndEl = $('#trimEnd');
  const trimStartLabel = $('#trimStartLabel');
  const trimEndLabel = $('#trimEndLabel');
  const trimDurLabel = $('#trimDurLabel');
  const outTrimStart = $('#outTrimStart');
  const outTrimEnd = $('#outTrimEnd');
  const recBadge = $('#recBadge');
  const btnExport = $('#btnExport');
  const btnCancelExport = $('#btnCancelExport');
  const progressWrap = $('#progressWrap');
  const progressFill = $('#progressFill');
  const progressText = $('#progressText');
  const capNote = $('#capNote');
  const resultCard = $('#resultCard');
  const resultVideo = $('#resultVideo');
  const dlLink = $('#dlLink');
  const resultMeta = $('#resultMeta');
  const toastEl = $('#toast');
  // 컷(씬) 분할 UI
  const cutListEl = $('#cutList');
  const cutNowEl = $('#cutNow');
  const cutCountTag = $('#cutCountTag');
  const cutOverlayCard = $('#cutOverlayCard');
  const cutChips = $('#cutChips');
  const sceneInfoEl = $('#sceneInfo');
  const btnSceneScan = $('#btnSceneScan');

  const FILTER_OK = (function () {
    try {
      const c = document.createElement('canvas').getContext('2d');
      c.filter = 'brightness(120%)';
      return c.filter !== 'none';
    } catch (e) { return false; }
  })();

  /* ---------------- helpers ---------------- */
  function speedLabel(v) {
    // 0.01 단위 값을 그대로 보여 준다: 1.0x / 1.5x / 1.02x / 0.98x
    const n = Math.round((Number(v) || 0) * 100) / 100;
    return (Math.round(n * 100) % 10 === 0 ? n.toFixed(1) : n.toFixed(2)) + 'x';
  }
  function fmtSec1(sec) {
    sec = Math.max(0, sec || 0);
    const m = Math.floor(sec / 60);
    const s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }
  function fmtTime(sec) {
    sec = Math.max(0, sec || 0);
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }
  function getPath(path) {
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  }
  function setPath(path, v) {
    const ks = path.split('.');
    const k = ks.pop();
    const o = ks.reduce((o, k2) => o[k2], S);
    o[k] = v;
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2800);
  }
  function setFont(ctx, size, weight) {
    ctx.font = (weight || 700) + ' ' + Math.max(6, size).toFixed(2) + 'px ' + fontFamily();
  }
  function fontFamily() {
    return FONTS[S.font] || FONTS.sans;
  }
  /* ---------------- 웹폰트 로딩 ----------------
     프리셋 폰트는 ./fonts/ 파일을 document.fonts.load 로 미리 받는다.
     파일이 준비되기 전에는 캔버스를 다시 그리지 않아(마지막 프레임 유지),
     시스템 글꼴로 한 번 그려졌다가 폰트로 바뀌는 깜박임이 생기지 않는다. */
  const wfState = Object.create(null);   // key -> 'loading' | 'ready' | 'fail'
  const wfWait = Object.create(null);
  function wfKeysFor(fontKey) {
    const k = WEBFONT_OF[fontKey];
    return k ? [k] : [];
  }
  function wfNeeded() {
    const keys = wfKeysFor(S.font);
    if (S.naesho && S.naesho.on) {
      wfKeysFor(S.naesho.font).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    }
    return keys;
  }
  function wfReady(keys) {
    return keys.every(function (k) { return wfState[k] === 'ready' || wfState[k] === 'fail'; });
  }
  function wfLoad(keys) {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve([]);
    const jobs = keys.map(function (k) {
      const def = WEBFONT[k];
      if (!def || wfState[k] === 'ready' || wfState[k] === 'fail') return Promise.resolve();
      if (wfWait[k]) return wfWait[k];
      wfState[k] = 'loading';
      wfWait[k] = Promise.all(def.weights.map(function (w) {
        return document.fonts.load(w + ' 64px "' + def.family + '"', '가나다라마바사 아자차카타파하 0123456789 ABC')
          .catch(function () { return null; });
      })).then(function () {
        return document.fonts.ready;
      }).then(function () {
        // 패밀리가 실제로 잡혔는지 확인(파일 404면 check 가 false 로 남는다)
        const ok = document.fonts.check('700 64px "' + def.family + '"', '가나다');
        wfState[k] = ok ? 'ready' : 'fail';
        wfWait[k] = null;
        dirty = true;
        return ok;
      });
      return wfWait[k];
    });
    return Promise.all(jobs);
  }
  function wfInfo() {
    const out = {};
    Object.keys(WEBFONT).forEach(function (k) {
      const def = WEBFONT[k];
      out[k] = {
        family: def.family, file: def.file, weights: def.weights,
        state: wfState[k] || 'idle',
        loaded: !!(document.fonts && document.fonts.check('700 64px "' + def.family + '"', '가나다'))
      };
    });
    return out;
  }
  // 자간(px): 1080 기준 값을 캔버스 폭에 맞춰 줄인다
  function lsPx(W) {
    return (S.ls || 0) * (W / 1080);
  }
  function textWidth(ctx, text, W) {
    const sp = lsPx(W);
    if (!sp) return ctx.measureText(text).width;
    const chars = Array.from(String(text));
    let w = 0;
    for (let i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width;
    return w + sp * Math.max(0, chars.length - 1);
  }
  // textAlign 을 지키면서 글자 단위로 자간을 적용해 그린다(모든 브라우저 공통)
  function paintText(ctx, text, x, y, W, mode) {
    const sp = lsPx(W);
    const fn = mode === 'stroke' ? 'strokeText' : 'fillText';
    text = String(text);
    if (!sp) { ctx[fn](text, x, y); return; }
    const chars = Array.from(text);
    const ws = chars.map(function (c) { return ctx.measureText(c).width; });
    let total = sp * Math.max(0, chars.length - 1);
    for (let i = 0; i < ws.length; i++) total += ws[i];
    let cx = x;
    if (ctx.textAlign === 'center') cx = x - total / 2;
    else if (ctx.textAlign === 'right') cx = x - total;
    const al = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx[fn](chars[i], cx, y);
      cx += ws[i] + sp;
    }
    ctx.textAlign = al;
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function fitSize(ctx, text, base, maxW, weight, min, W) {
    min = min || base * 0.42;
    let fs = base;
    setFont(ctx, fs, weight);
    let guard = 0;
    while (textWidth(ctx, text, W || 1080) > maxW && fs > min && guard++ < 80) {
      fs *= 0.95;
      setFont(ctx, fs, weight);
    }
    return fs;
  }

  /* ---------------- 클립 소스 (다중 클립) ----------------
     타임라인은 클립 배열(S.clips)이다. 클립마다 트림(a,b)·볼륨·무음분석 결과(c.acw)를
     따로 갖고, 지금 클립(S.selClip)의 <video> 가 video 전역으로 잡혀 기존 그리기 코드가
     그대로 돌아간다. 시간 계산은 모두 출력(결과 영상) 시간 기준이다. */
  const demoCanvas = document.createElement('canvas');
  demoCanvas.width = 1280;
  demoCanvas.height = 720;
  const dctx = demoCanvas.getContext('2d');

  let video = null;          // 지금 클립의 <video> (데모 클립이면 null)
  let mode = 'demo';         // 'demo' | 'video'
  let playIdx = 0;           // 지금 재생/편집 중인 클립 번호
  let demoAbs = 0;
  let demoPainted = -1;
  let sourceDur = DEMO_DURATION;
  let playing = false;
  let clipSeq = 0;
  // 자막 스타일을 고르면 한 번 자동으로 모션을 보여 준다(멈춘 화면에서는 정지 상태라 차이를 알기 어렵다)
  const SUB_DEMO_LEN = 1.9;
  let subDemoT0 = 0;
  let dirty = true;
  let lastTs = 0;
  let audioGraph = null;
  let exp = null;
  let resultURL = null;
  let toastTimer = 0;

  function clipAt(i) {
    const n = S.clips.length;
    if (!n) return null;
    return S.clips[clamp(Math.round(Number(i) || 0), 0, n - 1)];
  }
  function activeClip() { return clipAt(playIdx); }
  function isVideoClip(c) { return !!c && c.kind === 'video' && !!c.el; }

  function makeDemoClip() {
    return {
      id: ++clipSeq, kind: 'demo', name: '샘플 데모', el: null, file: null, url: '',
      dur: DEMO_DURATION, a: 0, b: DEMO_DURATION, vol: 100, mute: false,
      acw: [], strip: '', w: 1280, h: 720
    };
  }

  function applyPitchToVideo() {
    const lock = !!S.pitch.lock;
    S.clips.forEach(function (c) {
      if (!c.el) return;
      try { c.el.preservesPitch = lock; } catch (e) { /* noop */ }
      try { c.el.webkitPreservesPitch = lock; } catch (e) { /* noop */ }
      try { c.el.mozPreservesPitch = lock; } catch (e) { /* noop */ }
    });
  }

  // 클립 i 를 '지금 클립'으로 만든다(재생·편집 공통)
  function setActive(i, opts) {
    opts = opts || {};
    const n = S.clips.length;
    if (!n) return;
    i = clamp(Math.round(Number(i) || 0), 0, n - 1);
    if (i === playIdx && !opts.force) {
      S.selClip = i;
      syncTrimState();
      return;
    }
    const prev = S.clips[playIdx];
    const c = S.clips[i];
    if (prev && prev !== c && prev.el) { try { prev.el.pause(); } catch (e) { /* noop */ } }
    playIdx = i;
    S.selClip = i;
    video = c.el || null;
    mode = c.kind;
    sourceDur = c.dur || DEMO_DURATION;
    syncTrimState();
    applyPitchToVideo();
    if (!opts.silent) {
      updateTrimUI();
      renderClipUI();
      renderTimeline();
      nsRenderClips();
    }
    dirty = true;
  }

  function syncTrimState() {
    const c = clipAt(S.selClip);
    if (!c) return;
    S.trimStart = c.a;
    S.trimEnd = c.b;
  }

  function getSource() {
    const c = activeClip();
    if (!c) return null;
    if (c.kind === 'video' && c.el && c.el.videoWidth > 0) {
      return { el: c.el, w: c.el.videoWidth, h: c.el.videoHeight };
    }
    if (c.kind === 'demo') {
      return { el: demoCanvas, w: demoCanvas.width, h: demoCanvas.height };
    }
    return null;
  }
  function srcPos() {
    const c = activeClip();
    if (c && c.kind === 'video' && c.el) return c.el.currentTime || 0;
    return demoAbs;
  }
  function pauseAll() {
    S.clips.forEach(function (c) { if (c.el) { try { c.el.pause(); } catch (e) { /* noop */ } } });
  }
  function seekEl(el, t) {
    return new Promise(function (resolve) {
      if (!el) return resolve();
      let done = false;
      function fin() {
        if (done) return;
        done = true;
        el.removeEventListener('seeked', fin);
        resolve();
      }
      el.addEventListener('seeked', fin);
      try { el.currentTime = t; } catch (e) { fin(); }
      setTimeout(fin, 1500);
    });
  }
  function seekClipSrc(i, p) {
    const c = clipAt(i);
    if (!c) return;
    if (c.kind === 'video' && c.el) {
      try { c.el.currentTime = clamp(p, 0, Math.max(0.01, c.dur)); } catch (e) { /* noop */ }
    } else {
      demoAbs = p;
    }
    dirty = true;
  }

  /* ---------------- 타임라인 시간 계산 ----------------
     클립마다 [남길 구간들]을 만들고, 구간마다 속도(램프)를 적분한 표를 쌓는다.
     표의 누적합이 곧 '결과 영상(출력) 시간'이다. 미리보기·내보내기·컷 분할이 모두
     이 표를 쓰므로 화면과 녹화가 어긋나지 않는다. */
  const RAMP_N = 240;
  let tlCache = { key: '', items: [], cum: [0], total: 0, flat: true };

  function clipKey(c) {
    return c.id + ':' + c.a.toFixed(4) + ':' + c.b.toFixed(4) + ':' + (c.acw ? c.acw.length : 0);
  }

  // 클립 안에서 지울 무음 구간(소스 시간) — 스위치와 무관하게 분석 결과로 계산한다
  function silentRuns(c) {
    const out = [];
    if (!c || !c.acw || !c.acw.length) return out;
    const a = S.autocut;
    const hop = a.hop || 0.02;
    let start = -1;
    for (let i = 0; i < c.acw.length; i++) {
      const silent = c.acw[i] < a.thr;
      if (silent && start < 0) start = i;
      const last = i === c.acw.length - 1;
      if (start >= 0 && (!silent || last)) {
        const end = (silent ? i + 1 : i) * hop;
        const s0 = start * hop;
        // 컷 경계가 너무 딱딱하지 않게 양쪽 0.05초는 남긴다
        if (end - s0 >= a.minSil) {
          const ca = s0 + 0.05;
          const cb = Math.max(ca + 0.05, end - 0.05);
          if (cb - ca >= 0.1) out.push([ca, cb]);
        }
        start = -1;
      }
    }
    return out;
  }

  // 실제로 남겨 둘 구간(소스 시간). 자동 컷이 꺼져 있으면 트림 구간 하나.
  // 지울 구간 목록으로 남길 구간을 계산한다
  function segsFromRuns(c, runs) {
    if (!runs.length) return [[c.a, c.b]];
    const out = [];
    let cur = c.a;
    for (let i = 0; i < runs.length; i++) {
      const a = Math.max(runs[i][0], c.a);
      const b = Math.min(runs[i][1], c.b);
      if (b <= a) continue;
      if (a > cur) out.push([cur, a]);
      cur = Math.max(cur, b);
    }
    if (cur < c.b) out.push([cur, c.b]);
    const keep = out.filter(function (s) { return s[1] - s[0] > 0.12; });
    return keep.length ? keep : [[c.a, c.b]];
  }

  function clipSegs(c) {
    if (!c) return [];
    return segsFromRuns(c, S.autocut.on ? silentRuns(c) : []);
  }

  // u(0~1) 지점의 속도 배율. 강도 k 만큼 기준 배속을 오르내린다.
  function rampMul(u) {
    const m = S.speedRamp.mode;
    if (!m || m === 'none') return 1;
    const k = clamp((S.speedRamp.strength || 0) / 100, 0, 0.85);
    if (k < 0.005) return 1;
    const span = clamp((S.speedRamp.span || 100) / 100, 0.2, 1);
    const uu = clamp((u - (1 - span) / 2) / span, 0, 1);
    if (m === 'up') return 1 - k + 2 * k * uu;
    if (m === 'down') return 1 + k - 2 * k * uu;
    if (m === 'highlight') return 1 - k + 2 * k * Math.abs(2 * uu - 1);
    if (m === 'jump') return 1 + k - 2 * k * Math.abs(2 * uu - 1);
    return 1;
  }

  // u(0~1) 지점의 실제 재생 배속
  function speedAt(u) {
    return Math.max(0.1, S.speed * rampMul(clamp(u, 0, 1)));
  }

  function timeline() {
    const flat = S.speedRamp.mode === 'none' || (rampMul(0) === 1 && rampMul(0.5) === 1 && rampMul(1) === 1);
    const key = [S.speed, S.speedRamp.mode, S.speedRamp.strength, S.speedRamp.span, flat ? 'flat' : 'ramp',
      S.autocut.on ? 1 : 0, S.autocut.thr, S.autocut.minSil,
      S.clips.map(clipKey).join(',')].join('|');
    if (tlCache.key === key) return tlCache;
    const items = [], cum = [0];
    let total = 0;
    const spd = Math.max(0.05, S.speed);
    for (let i = 0; i < S.clips.length; i++) {
      const c = S.clips[i];
      const segs = clipSegs(c);
      const tables = [], cumLocal = [0];
      let d = 0;
      for (let s = 0; s < segs.length; s++) {
        const a = segs[s][0], b = segs[s][1];
        const len = Math.max(0, b - a);
        const t = new Float64Array(RAMP_N + 1);
        if (flat) {
          for (let j = 0; j <= RAMP_N; j++) t[j] = (j / RAMP_N) * len / spd;
        } else {
          let acc = 0;
          for (let j = 0; j < RAMP_N; j++) {
            acc += (len / RAMP_N) / speedAt((j + 0.5) / RAMP_N);
            t[j + 1] = acc;
          }
        }
        tables.push(t);
        d += t[RAMP_N];
        cumLocal.push(d);
      }
      items.push({ c: c, segs: segs, tables: tables, cumLocal: cumLocal, dur: d });
      total += d;
      cum.push(total);
    }
    tlCache = { key: key, items: items, cum: cum, total: total, flat: flat };
    return tlCache;
  }

  function invalidateTimeline() {
    tlCache.key = '__dirty__';
    dirty = true;
  }

  function totalOut() {
    return timeline().total;
  }

  // 표를 u 위치에서 선형 보간
  function rampAt(table, u) {
    const x = clamp(u, 0, 1) * RAMP_N;
    const i = Math.min(RAMP_N - 1, Math.floor(x));
    const f = x - i;
    return table[i] * (1 - f) + table[i + 1] * f;
  }

  // 클립 i 의 p(소스 시간) → 전체 출력 시간
  function outAt(i, p) {
    const T = timeline();
    const n = T.items.length;
    if (!n) return 0;
    i = clamp(i, 0, n - 1);
    const it = T.items[i];
    const base = T.cum[i];
    for (let s = 0; s < it.segs.length; s++) {
      const a = it.segs[s][0], b = it.segs[s][1];
      if (p < a) return base + it.cumLocal[s];
      if (p <= b) {
        const u = clamp((p - a) / Math.max(1e-6, b - a), 0, 1);
        return base + it.cumLocal[s] + rampAt(it.tables[s], u);
      }
    }
    return base + it.dur;
  }

  // 출력 시간 → { 클립 번호, 소스 시간 }
  function srcAtOut(tOut) {
    const T = timeline();
    const n = T.items.length;
    if (!n) return { i: 0, p: 0 };
    let i = 0;
    while (i < n - 1 && tOut >= T.cum[i + 1]) i++;
    const it = T.items[i];
    const local = clamp(tOut - T.cum[i], 0, it.dur);
    let s = 0;
    while (s < it.segs.length - 1 && local >= it.cumLocal[s + 1]) s++;
    const tab = it.tables[s];
    const L = clamp(local - it.cumLocal[s], 0, tab[RAMP_N]);
    let lo = 0, hi = RAMP_N;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (tab[mid] < L) lo = mid; else hi = mid;
    }
    const t0 = tab[lo], t1 = tab[hi];
    const f = t1 > t0 ? (L - t0) / (t1 - t0) : 0;
    const a = it.segs[s][0], b = it.segs[s][1];
    return { i: i, p: a + ((lo + f) / RAMP_N) * (b - a), seg: s };
  }

  function outTime() {
    return outAt(playIdx, srcPos());
  }

  // 출력 시간 → 소스 시간 (한 클립일 때 기존 API 그대로)
  function rampTime(tOut) {
    return srcAtOut(tOut).p;
  }

  function clipIndexAtOut(tOut) {
    return srcAtOut(tOut).i;
  }

  function clipOutStart(i) {
    const T = timeline();
    return T.cum[clamp(i, 0, T.items.length)] || 0;
  }
  function clipOutEnd(i) {
    const T = timeline();
    return T.cum[clamp(i + 1, 0, T.items.length)] || T.total;
  }

  // 지금 클립의 남길 구간(호환용)
  function segments() {
    const c = activeClip();
    return c ? clipSegs(c) : [];
  }

  function keptDuration() {
    let d = 0;
    S.clips.forEach(function (c) {
      const segs = clipSegs(c);
      for (let i = 0; i < segs.length; i++) d += segs[i][1] - segs[i][0];
    });
    return d;
  }

  function cutStats() {
    let kept = 0, count = 0, span = 0;
    S.clips.forEach(function (c) {
      const runs = silentRuns(c);
      const keep = segsFromRuns(c, runs);
      for (let s = 0; s < keep.length; s++) kept += keep[s][1] - keep[s][0];
      span += Math.max(0, c.b - c.a);
      for (let r = 0; r < runs.length; r++) {
        const a = Math.max(runs[r][0], c.a), b = Math.min(runs[r][1], c.b);
        if (b > a + 0.01) count++;
      }
    });
    return { count: count, removed: Math.max(0, span - kept), kept: kept, span: span };
  }

  // 지금 클립의 소스 위치에서의 배속(램프 반영)
  function speedAtSrc(p) {
    const it = timeline().items[playIdx];
    if (!it) return S.speed;
    for (let s = 0; s < it.segs.length; s++) {
      const a = it.segs[s][0], b = it.segs[s][1];
      if (p >= a && p <= b) return speedAt((p - a) / Math.max(1e-6, b - a));
    }
    return S.speed;
  }

  // 비디오 요소 재생 속도를 램프에 맞춘다
  function applyVideoRate() {
    const c = activeClip();
    if (!c || c.kind !== 'video' || !c.el) return;
    const v = clamp(speedAtSrc(srcPos()), 0.0625, 16);
    try {
      if (Math.abs((c.el.playbackRate || 1) - v) > 0.008) c.el.playbackRate = v;
    } catch (e) { /* noop */ }
    applyPitchToVideo();
  }

  // 재생·내보내기 중 무음 구간을 만나면 다음 남길 구간으로 건너뛴다
  function enforceSegments() {
    const c = activeClip();
    if (!c || c.kind !== 'video' || !c.el || !S.autocut.on) return false;
    const segs = clipSegs(c);
    if (!segs.length) return false;
    const t = c.el.currentTime || 0;
    for (let i = 0; i < segs.length; i++) {
      const a = segs[i][0], b = segs[i][1];
      if (t >= a - 0.06 && t <= b + 0.02) return false;
      if (t < a) { try { c.el.currentTime = a; } catch (e) { /* noop */ } return true; }
    }
    try { c.el.currentTime = segs[0][0]; } catch (e) { /* noop */ }
    return true;
  }

  function fadeAlpha(t) {
    const total = totalOut();
    const fi = S.audio.fadeIn, fo = S.audio.fadeOut;
    let a = 0;
    if (fi > 0 && t < fi) a = Math.max(a, 1 - t / fi);
    if (fo > 0 && total > 0 && t > total - fo) a = Math.max(a, (t - (total - fo)) / fo);
    return clamp(a, 0, 1);
  }

  /* ---------------- 컷(씬) 분할 --------------
     분할점은 '결과(출력) 영상' 시간으로 저장한다. 미리보기·내보내기가 같은
     drawScene(t) 를 쓰기 때문에, t 가 속한 컷만 찾으면 화면과 녹화가 같이 맞는다. */
  const CUT_GAP = 0.25;            // 분할점 사이·양 끝과의 최소 간격(초)
  const SCENE_DEFAULT = '영상을 불러온 뒤 ‘장면 전환 감지’를 누르면 화면이 확 바뀌는 지점을 찾아 바로 컷으로 나눕니다.';
  let cutScanning = false;
  let sceneMsg = SCENE_DEFAULT;
  let sceneCls = '';
  let cutUndo = null;

  function cutTotal() {
    return Math.max(0.2, totalOut());
  }

  // 정렬·중복 제거된 분할점(양 끝은 제외)
  function cutPoints() {
    const total = cutTotal();
    const out = [];
    const src = Array.isArray(S.cut.pts) ? S.cut.pts : [];
    for (let i = 0; i < src.length; i++) {
      let p = Number(src[i]);
      if (!isFinite(p)) continue;
      p = Math.round(p * 1000) / 1000;
      if (p < CUT_GAP || p > total - CUT_GAP) continue;
      if (out.length && p - out[out.length - 1] < CUT_GAP) continue;
      out.push(p);
    }
    return out;
  }
  function cutCount() {
    return cutPoints().length + 1;
  }

  // 지금 분할점이 정확히 'n초 간격'인지(칩 표시용)
  function matchedEvery() {
    const pts = cutPoints();
    if (!pts.length) return 0;
    const cand = [1, 2, 3, 4, 5];
    for (let c = 0; c < cand.length; c++) {
      const v = cand[c];
      let ok = true;
      for (let i = 0; i < pts.length; i++) {
        if (Math.abs(pts[i] - v * (i + 1)) > 0.03) { ok = false; break; }
      }
      if (ok) return v;
    }
    return 0;
  }

  // 출력 시간 t 가 몇 번째 컷(0부터)에 속하는지
  function cutIndexAt(t) {
    const pts = cutPoints();
    let i = 0;
    while (i < pts.length && t >= pts[i]) i++;
    return i;
  }

  // 컷 i 의 [시작, 끝] (출력 시간)
  function cutRange(i) {
    const pts = cutPoints();
    const total = cutTotal();
    return [i <= 0 ? 0 : pts[i - 1], i >= pts.length ? total : pts[i]];
  }

  function cloneCutOv(o) {
    return {
      comment: Object.assign({}, (o && o.comment) || S.ov.comment),
      corner: Object.assign({}, (o && o.corner) || S.ov.corner)
    };
  }

  // 컷 개수에 맞춰 컷별 오버레이 배열을 맞춘다(새 컷은 직전 컷 설정을 물려받는다)
  function syncCutOverlays() {
    const n = cutCount();
    if (n < 2) { S.cutOv = []; S.cutSel = 0; return; }
    let arr = Array.isArray(S.cutOv) ? S.cutOv.filter(Boolean) : [];
    while (arr.length < n) arr.push(cloneCutOv(arr.length ? arr[arr.length - 1] : null));
    if (arr.length > n) arr = arr.slice(0, n);
    S.cutOv = arr;
    S.cutSel = clamp(S.cutSel | 0, 0, n - 1);
  }

  // 시간 t 에 그릴 댓글 카드·코너 라벨(컷이 1개면 기존 단일 설정 그대로)
  function cutOverlayAt(t) {
    const i = cutIndexAt(t);
    if (S.cutOv.length >= 2 && S.cutOv[i]) {
      return { cut: i, comment: S.cutOv[i].comment, corner: S.cutOv[i].corner };
    }
    return { cut: 0, comment: S.ov.comment, corner: S.ov.corner };
  }

  // 오버레이 탭에서 고친 값을 지금 선택한 컷에 저장한다
  function saveCutOverlay() {
    if (S.cutOv.length < 2) return;
    const i = clamp(S.cutSel | 0, 0, S.cutOv.length - 1);
    if (!S.cutOv[i]) return;
    S.cutOv[i].comment = Object.assign({}, S.ov.comment);
    S.cutOv[i].corner = Object.assign({}, S.ov.corner);
  }

  function snapshotCuts() {
    return {
      pts: cutPoints().slice(),
      every: S.cut.every,
      sel: S.cutSel,
      ov: JSON.parse(JSON.stringify(Array.isArray(S.cutOv) ? S.cutOv : []))
    };
  }
  function updateCutUndoUI() {
    const b = $('#btnCutUndo');
    if (b) b.disabled = !cutUndo;
  }
  function undoCutSplit() {
    if (!cutUndo) { toast('되돌릴 분할이 없어요'); return false; }
    S.cut.pts = cutUndo.pts.slice();
    S.cut.every = cutUndo.every || 0;
    S.cutSel = cutUndo.sel || 0;
    S.cutOv = JSON.parse(JSON.stringify(cutUndo.ov || []));
    cutUndo = null;
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
    setSceneInfo('분할을 되돌렸어요 · 지금 ' + cutCount() + '컷', 'ok');
    toast('분할을 되돌렸어요');
    return true;
  }

  function addCutPoint(tOut) {
    const total = cutTotal();
    const at = Math.round(clamp(Number(tOut) || 0, 0, total) * 1000) / 1000;
    if (at < CUT_GAP || at > total - CUT_GAP) {
      toast('영상 맨 앞·맨 뒤에는 분할점을 넣을 수 없어요');
      return false;
    }
    const pts = cutPoints();
    for (let i = 0; i < pts.length; i++) {
      if (Math.abs(pts[i] - at) < CUT_GAP) {
        toast('이미 이 위치에 분할점이 있어요 (' + fmtSec1(pts[i]) + ')');
        return false;
      }
    }
    cutUndo = snapshotCuts();
    // 새 분할점이 들어갈 순서 = 나뉘는 컷 번호
    const pos = pts.filter(function (p) { return p < at; }).length;
    pts.splice(pos, 0, at);
    S.cut.pts = pts;
    if (S.cutOv.length >= 2) {
      S.cutOv.splice(pos + 1, 0, cloneCutOv(S.cutOv[pos]));
      if (S.cutSel > pos) S.cutSel++;
    }
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
    return true;
  }

  // pts[i] 분할점 삭제 → 컷 i 와 i+1 이 하나로 합쳐진다
  function removeCutPoint(i) {
    const pts = cutPoints();
    if (i < 0 || i >= pts.length) return;
    cutUndo = snapshotCuts();
    pts.splice(i, 1);
    S.cut.pts = pts;
    if (S.cutOv.length >= 2) {
      S.cutOv.splice(i + 1, 1);
      if (S.cutSel > i) S.cutSel--;
    }
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
  }

  function applyEvenSplit(step) {
    const total = cutTotal();
    const s = Math.max(0.5, Number(step) || 0);
    const pts = [];
    for (let t = s; t < total - CUT_GAP; t += s) pts.push(Math.round(t * 1000) / 1000);
    if (!pts.length) {
      toast('영상이 ' + s + '초보다 짧아 나눌 컷이 없어요');
      return false;
    }
    cutUndo = snapshotCuts();
    S.cut.pts = pts;
    S.cut.every = s;
    S.cut.found = [];
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
    toast(pts.length + 1 + '컷으로 나눴어요 (' + s + '초 간격)');
    return true;
  }

  function resetCuts(silent) {
    S.cut.pts = [];
    S.cut.every = 0;
    S.cut.found = [];
    S.cutOv = [];
    S.cutSel = 0;
    cutUndo = null;
    sceneMsg = SCENE_DEFAULT;
    sceneCls = '';
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
    if (!silent) toast('분할을 모두 지웠어요');
  }

  // 오버레이 탭에서 편집할 컷을 바꾼다(고친 값은 이전 컷에 저장하고 새 컷 값을 불러온다)
  function selectCut(i) {
    const n = cutCount();
    if (n < 2) return;
    saveCutOverlay();
    S.cutSel = clamp(i, 0, n - 1);
    const c = S.cutOv[S.cutSel];
    if (c) {
      S.ov.comment = Object.assign({}, c.comment);
      S.ov.corner = Object.assign({}, c.corner);
    }
    syncUI();
    const r = cutRange(S.cutSel);
    if (!exp) seekOut(r[0] + Math.min(0.2, Math.max(0.02, (r[1] - r[0]) * 0.3)));
    renderCutUI();
    dirty = true;
  }

  function copyCutToAll() {
    if (S.cutOv.length < 2) return;
    saveCutOverlay();
    const i = clamp(S.cutSel | 0, 0, S.cutOv.length - 1);
    const src = S.cutOv[i];
    for (let k = 0; k < S.cutOv.length; k++) if (k !== i) S.cutOv[k] = cloneCutOv(src);
    renderCutUI();
    dirty = true;
    toast('컷 ' + (i + 1) + ' 설정을 모든 컷에 복사했어요');
  }

  /* ---- 장면 전환 자동 감지 (작은 캔버스에 프레임을 샘플링해 밝기 변화를 잰다) ----
     스캔이 끝나면 곧바로 컷으로 나눈다(원클릭). 직전 상태는 ‘분할 되돌리기’로 되살린다. */
  const SCAN_W = 48, SCAN_H = 27;
  const scanCvs = document.createElement('canvas');
  scanCvs.width = SCAN_W;
  scanCvs.height = SCAN_H;
  const scanCtx = scanCvs.getContext('2d', { willReadFrequently: true });

  // 민감도(%) → 밝기 평균 차이 임계값(0~1). 높을수록 작은 변화도 잡는다.
  function sceneThreshold(sens) {
    const s = clamp(Number(sens) || 55, 1, 100) / 100;
    return 0.012 + Math.pow(1 - s, 1.5) * 0.30;
  }

  function grabGray(el) {
    scanCtx.drawImage(el || demoCanvas, 0, 0, SCAN_W, SCAN_H);
    const d = scanCtx.getImageData(0, 0, SCAN_W, SCAN_H).data;
    const g = new Float32Array(SCAN_W * SCAN_H);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    return g;
  }
  function grayDiff(a, b) {
    if (!a || !b || !a.length || a.length !== b.length) return 0;
    let s = 0;
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
    return s / (a.length * 255);
  }

  function setSceneInfo(msg, cls) {
    sceneMsg = msg;
    sceneCls = cls || '';
    if (!sceneInfoEl) return;
    sceneInfoEl.textContent = msg;
    sceneInfoEl.className = 'hint' + (cls ? ' ' + cls : '');
  }

  async function scanScenes() {
    if (cutScanning) return [];
    if (exp) { toast('내보내기 중에는 장면을 감지할 수 없어요'); return []; }
    if (!S.clips.length) { toast('영상을 먼저 불러와 주세요'); return []; }
    const step = clamp(Number(S.cut.step) || 0.3, 0.15, 2);
    const thr = sceneThreshold(S.cut.sens);

    const wasPlaying = playing;
    const backOut = outTime();
    if (wasPlaying) { playing = false; pauseAll(); updatePlayBtn(); }
    cutScanning = true;
    if (btnSceneScan) btnSceneScan.disabled = true;
    const before = snapshotCuts();
    const found = [];
    let readFail = false;
    let scanned = 0, hits = 0;

    try {
      for (let ci = 0; ci < S.clips.length; ci++) {
        const c = S.clips[ci];
        const a = c.a, b = c.b;
        if (b - a < step * 2) continue;
        setActive(ci, { silent: true });
        if (c.kind === 'video' && c.el) await seekEl(c.el, a);
        let prev = null, lastHit = -1e9, n = 0;
        const total = Math.max(1, Math.ceil((b - a) / step));
        for (let t = a; t <= b - 0.02; t += step) {
          if (c.kind === 'video' && c.el) await seekEl(c.el, t);
          else { paintDemo(t); demoPainted = t; }
          let g = null;
          try { g = grabGray(c.kind === 'video' ? c.el : demoCanvas); } catch (e) { readFail = true; break; }
          if (prev) {
            const d = grayDiff(prev, g);
            if (d >= thr && (t - lastHit) >= Math.max(0.5, step * 1.6)) {
              // 두 샘플 사이를 이분 탐색해 전환 지점을 좁힌다(간격/2 의 1/16 수준까지)
              let lo = t - step, hi = t;
              for (let k = 0; k < 4; k++) {
                const mid = (lo + hi) / 2;
                if (c.kind === 'video' && c.el) await seekEl(c.el, mid);
                else { paintDemo(mid); demoPainted = mid; }
                let mg = null;
                try { mg = grabGray(c.kind === 'video' ? c.el : demoCanvas); } catch (e2) { mg = null; }
                if (!mg) break;
                if (grayDiff(prev, mg) >= thr) hi = mid; else lo = mid;
              }
              const at = outAt(ci, hi);
              if (at > CUT_GAP && at < cutTotal() - CUT_GAP) {
                found.push(Math.round(at * 1000) / 1000);
                lastHit = t;
                hits++;
              }
            }
          }
          prev = g;
          n++;
          scanned++;
          if (n % 6 === 0) {
            setSceneInfo('장면을 살피는 중… ' + Math.round((n / total) * 100) + '%'
              + (S.clips.length > 1 ? ' (클립 ' + (ci + 1) + '/' + S.clips.length + ')' : ''));
            await new Promise(function (r) { setTimeout(r, 0); });
          }
        }
        if (readFail) break;
      }
    } catch (e) {
      readFail = true;
    } finally {
      cutScanning = false;
      if (btnSceneScan) btnSceneScan.disabled = false;
      try { seekOut(backOut); } catch (e) { /* noop */ }
      if (mode === 'demo') demoPainted = -1;
      dirty = true;
    }

    if (readFail) {
      S.cut.found = [];
      cutUndo = null;
      setSceneInfo('이 영상은 브라우저가 화면 픽셀을 읽지 못해 장면 전환을 감지할 수 없어요. 같은 기기에서 고른 영상 파일을 다시 불러오거나, ‘일정 간격 자동 분할’을 써 주세요.', 'warn');
      toast('화면 픽셀을 읽을 수 없어 장면 전환을 감지하지 못했어요');
      renderCutUI();
      updateCutUndoUI();
      return [];
    }
    if (!found.length) {
      S.cut.found = [];
      cutUndo = null;
      setSceneInfo('장면 전환이 뚜렷하게 잡히지 않았어요. 민감도를 올리거나 샘플 간격을 좁혀 다시 시도해 보세요.', 'warn');
      toast('장면 전환이 뚜렷하지 않아요. 민감도를 올려 다시 해 보세요');
      renderCutUI();
      updateCutUndoUI();
      return [];
    }
    // 원클릭: 감지 즉시 컷 분할 적용
    S.cut.found = found.slice();
    S.cut.pts = found.slice().sort(function (x, y) { return x - y; });
    S.cut.every = 0;
    cutUndo = before;
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    setSceneInfo('장면 전환 ' + found.length + '곳을 찾았어요 · 바로 ' + cutCount() + '컷으로 나눴습니다. 마음에 안 들면 ‘분할 되돌리기’.', 'ok');
    toast(cutCount() + '컷으로 나눴어요 (장면 전환 ' + found.length + '곳)');
    return found;
  }

  // (호환) 감지해 둔 지점을 지금 적용
  function applyFoundCuts() {
    const found = Array.isArray(S.cut.found) ? S.cut.found : [];
    if (!found.length) { toast('먼저 장면 전환을 감지해 주세요'); return false; }
    const pts = cutPoints().concat(found).sort(function (x, y) { return x - y; });
    cutUndo = snapshotCuts();
    S.cut.pts = pts;
    S.cut.found = [];
    S.cut.every = 0;
    syncCutOverlays();
    renderCutUI();
    updateCutUndoUI();
    dirty = true;
    setSceneInfo('감지한 지점을 적용했어요 · 지금 ' + cutCount() + '컷입니다.', 'ok');
    toast(cutCount() + '컷으로 나눴어요');
    return true;
  }

  /* ---- 컷 UI ---- */
  function updateCutNow() {
    if (!cutNowEl) return;
    const n = cutCount();
    const i = cutIndexAt(outTime());
    cutNowEl.textContent = '현재 재생 위치: 컷 ' + (i + 1) + ' / ' + n
      + (n > 1 ? ' · 결과 영상 ' + fmtSec1(cutRange(i)[0]) + '~' + fmtSec1(cutRange(i)[1]) + '초' : '');
  }

  function renderCutUI() {
    syncCutOverlays();
    const n = cutCount();
    if (cutCountTag) cutCountTag.textContent = n + '컷';
    updateCutNow();

    if (cutListEl) {
      const sel = n > 1 ? S.cutSel : -1;
      let html = '';
      for (let i = 0; i < n; i++) {
        const r = cutRange(i);
        html += '<div class="cut-row' + (i === sel ? ' on' : '') + '" data-cut-row="' + i + '">'
          + '<span class="cut-no">컷 ' + (i + 1) + '</span>'
          + '<span class="cut-time">' + fmtSec1(r[0]) + ' – ' + fmtSec1(r[1]) + '</span>'
          + '<span class="cut-len">' + (r[1] - r[0]).toFixed(1) + '초</span>'
          + (i > 0
            ? '<button type="button" class="cut-del" data-del="' + i + '" aria-label="컷 ' + (i + 1) + ' 시작 분할점 삭제">✕</button>'
            : '<span class="cut-del pad"></span>')
          + '</div>';
      }
      cutListEl.innerHTML = html;
      $$('#cutList .cut-del[data-del]').forEach(function (b) {
        b.addEventListener('click', function (ev) {
          ev.stopPropagation();
          removeCutPoint(Number(b.dataset.del) - 1);
          toast('분할점을 지웠어요 · ' + cutCount() + '컷');
        });
      });
      $$('#cutList .cut-row[data-cut-row]').forEach(function (row) {
        row.addEventListener('click', function () {
          const i = Number(row.dataset.cutRow);
          const r = cutRange(i);
          seekOut(r[0] + 0.01);
          if (cutCount() > 1) selectCut(i);
        });
      });
    }

    $$('#segCutEvery .chip').forEach(function (b) {
      b.classList.toggle('on', Math.abs(matchedEvery() - Number(b.dataset.v)) < 1e-6);
    });

    if (cutOverlayCard) cutOverlayCard.hidden = n < 2;
    if (cutChips) {
      let h = '';
      for (let i = 0; i < n; i++) {
        h += '<button type="button" class="chip' + (i === S.cutSel ? ' on' : '') + '" data-cut="' + i + '">'
          + '컷 ' + (i + 1) + ' · ' + fmtSec1(cutRange(i)[0]) + '</button>';
      }
      cutChips.innerHTML = h;
      $$('#cutChips .chip').forEach(function (b) {
        b.addEventListener('click', function () { selectCut(Number(b.dataset.cut)); });
      });
    }
    $$('[data-cut-target]').forEach(function (el) {
      el.hidden = n < 2;
      el.textContent = '컷 ' + (S.cutSel + 1);
    });
    if (!S.cut.found || !S.cut.found.length) {
      if (sceneInfoEl && !cutScanning) {
        sceneInfoEl.textContent = sceneMsg;
        sceneInfoEl.className = 'hint' + (sceneCls ? ' ' + sceneCls : '');
      }
    }
    if (typeof renderTimeline === 'function') renderTimeline();
    updateCutUndoUI();
  }

  /* ---------------- demo source painter ---------------- */
  function paintDemo(t) {
    const W = demoCanvas.width, H = demoCanvas.height;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, W, H);

    const hue = 214 + Math.sin(t * 0.25) * 16;
    const g = dctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'hsl(' + hue + ',58%,15%)');
    g.addColorStop(0.52, 'hsl(' + (hue + 16) + ',64%,31%)');
    g.addColorStop(1, 'hsl(' + (hue - 24) + ',58%,10%)');
    dctx.fillStyle = g;
    dctx.fillRect(0, 0, W, H);

    // sun glow
    const sx = W * 0.5 + Math.sin(t * 0.42) * W * 0.26;
    const sy = H * 0.42 + Math.cos(t * 0.31) * H * 0.05;
    const rg = dctx.createRadialGradient(sx, sy, 8, sx, sy, W * 0.34);
    rg.addColorStop(0, 'rgba(255,222,164,.92)');
    rg.addColorStop(0.3, 'rgba(255,142,120,.46)');
    rg.addColorStop(1, 'rgba(255,90,140,0)');
    dctx.fillStyle = rg;
    dctx.beginPath(); dctx.arc(sx, sy, W * 0.34, 0, Math.PI * 2); dctx.fill();
    dctx.fillStyle = '#ffeccb';
    dctx.beginPath(); dctx.arc(sx, sy, W * 0.075, 0, Math.PI * 2); dctx.fill();

    // mountain layers
    for (let layer = 0; layer < 2; layer++) {
      const base = H * (0.66 + layer * 0.13);
      const off = (t * (14 + layer * 22)) % (W / 3);
      dctx.fillStyle = layer ? 'rgba(9,14,26,.94)' : 'rgba(22,33,54,.72)';
      dctx.beginPath();
      dctx.moveTo(-W, base + H);
      dctx.lineTo(-W, base);
      for (let i = -1; i <= 7; i++) {
        const x = i * (W / 3) - off;
        dctx.lineTo(x + W / 6, base - H * (0.16 + layer * 0.06));
        dctx.lineTo(x + W / 3, base);
      }
      dctx.lineTo(W * 2, base + H);
      dctx.closePath();
      dctx.fill();
    }

    // floating particles
    for (let i = 0; i < 18; i++) {
      const rnd = (Math.sin(i * 2.73) + 1) / 2;
      const x = ((i * 149 + t * (26 + i * 8)) % (W + 200)) - 100;
      const y = H * 0.92 - ((t * (26 + i * 10) + i * 83) % (H * 1.02));
      dctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.13 * rnd).toFixed(3) + ')';
      dctx.beginPath(); dctx.arc(x, y, 3 + rnd * 9, 0, Math.PI * 2); dctx.fill();
    }

    // labels (오버레이를 가리지 않도록 좌측 상단 구석에 작게)
    dctx.textAlign = 'left';
    dctx.textBaseline = 'middle';
    dctx.fillStyle = 'rgba(255,255,255,.8)';
    dctx.font = '800 ' + (W * 0.030) + 'px ' + FONT;
    dctx.fillText('샘플 데모', W * 0.05, H * 0.075);
    dctx.fillStyle = 'rgba(255,255,255,.45)';
    dctx.font = '600 ' + (W * 0.019) + 'px ' + FONT;
    dctx.fillText('SAMPLE DEMO 1280×720', W * 0.05, H * 0.075 + W * 0.042);

    dctx.textAlign = 'left';
    dctx.fillStyle = 'rgba(255,255,255,.78)';
    dctx.font = '700 ' + (W * 0.023) + 'px ' + FONT;
    dctx.fillText('00:' + String(Math.floor(t)).padStart(2, '0') + '.' + Math.floor((t % 1) * 10), W * 0.05, H * 0.85);

    dctx.fillStyle = 'rgba(255,255,255,.2)';
    dctx.fillRect(W * 0.05, H * 0.895, W * 0.9, 3);
    dctx.fillStyle = '#ff7aa2';
    dctx.fillRect(W * 0.05, H * 0.895, W * 0.9 * clamp(t / DEMO_DURATION, 0, 1), 3);
  }

  /* ---------------- drawing primitives ---------------- */
  function colorFilter() {
    const f = S.filter;
    return 'brightness(' + f.b + '%) contrast(' + f.c + '%) saturate(' + f.s + '%) hue-rotate(' + f.h + 'deg)';
  }

  function drawPlaced(ctx, W, H, src, fit, zoom, offX, offY, flip) {
    drawPlacedRect(ctx, { x: 0, y: 0, w: W, h: H, fit: fit || 'cover' }, src, zoom, offX, offY, flip);
  }

  // 영상 영역(스테이지) 안에 소스를 채워 그린다. offset 은 그 영역 크기 기준 %.
  function drawPlacedRect(ctx, R, src, zoom, offX, offY, flip, fit) {
    const sw = src.w, sh = src.h;
    if (!sw || !sh) return;
    const mode = fit || R.fit || 'cover';
    let scale = mode === 'contain' ? Math.min(R.w / sw, R.h / sh) : Math.max(R.w / sw, R.h / sh);
    scale *= (zoom || 100) / 100;
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = R.x + (R.w - dw) / 2 + ((offX || 0) / 100) * R.w;
    const dy = R.y + (R.h - dh) / 2 + ((offY || 0) / 100) * R.h;
    ctx.save();
    if (flip) {
      ctx.translate(R.x * 2 + R.w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src.el, dx, dy, dw, dh);
    } else {
      ctx.drawImage(src.el, dx, dy, dw, dh);
    }
    ctx.restore();
  }

  /* 영상 배치 5종 — 꽉 참 / 16:9 가로 밴드 / 세로 밴드 / 정사각 / 액자.
     (칸 분할 3종은 2소스 컴포지터가 필요해 이번 1차에서 제외) */
  function stageRectFor(tp, W, H) {
    const st = (tp && tp.stage) || 'cover';
    if (st === 'band') {
      const h = Math.min(H, W * 9 / 16);
      return { x: 0, y: (H - h) / 2, w: W, h: h, fit: 'cover', radius: 0 };
    }
    if (st === 'vband') {
      const w = W * 0.80;
      const h = H * 0.50;
      return { x: (W - w) / 2, y: H * 0.26, w: w, h: h, fit: 'cover', radius: 0 };
    }
    if (st === 'square') {
      const s = Math.min(W * 0.72, H * 0.46);
      return { x: (W - s) / 2, y: H * 0.48 - s / 2, w: s, h: s, fit: 'cover', radius: 0 };
    }
    if (st === 'frame') {
      const w = W * 0.88;
      const h = w * 9 / 16;
      return { x: (W - w) / 2, y: H * 0.225, w: w, h: h, fit: 'cover', radius: W * 0.022 };
    }
    return { x: 0, y: 0, w: W, h: H, fit: 'cover', radius: 0 };
  }

  function stageRect(W, H) {
    if (S.naesho && S.naesho.on) return nsStageRect(W, H);
    return stageRectFor(tplNow(), W, H);
  }

  const bgCaches = new WeakMap();
  function drawBlurBg(ctx, W, H, src) {
    let c = bgCaches.get(ctx);
    if (!c) {
      c = document.createElement('canvas');
      bgCaches.set(ctx, c);
    }
    const cw = Math.max(2, Math.round(W / 2));
    const ch = Math.max(2, Math.round(H / 2));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const cx = c.getContext('2d');
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, cw, ch);
    cx.save();
    if (FILTER_OK) cx.filter = 'blur(' + (cw * 0.045).toFixed(1) + 'px) brightness(0.58) saturate(1.15)';
    drawPlaced(cx, cw, ch, src, 'cover', 118, S.offX * 0.4, S.offY * 0.4, S.flip);
    cx.restore();
    ctx.drawImage(c, 0, 0, W, H);
  }

  function drawPlaceholder(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#121a2b');
    g.addColorStop(1, '#080b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    setFont(ctx, W * 0.05, 800);
    ctx.fillText('영상을 선택해 주세요', W / 2, H * 0.46);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    setFont(ctx, W * 0.028, 600);
    ctx.fillText('또는 샘플 데모로 바로 시작할 수 있어요', W / 2, H * 0.46 + W * 0.07);
  }

  /* ---------------- rich text wrap (comment) ---------------- */
  function wrapRich(ctx, text, maxW, fs, hl, W) {
    setFont(ctx, fs, 500);
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const space = ctx.measureText(' ').width + lsPx(W);
    const lines = [];
    let cur = [];
    let curW = 0;
    const hlNorm = String(hl || '').replace(/\s+/g, '').trim();
    for (const w of words) {
      const ww = textWidth(ctx, w, W);
      const add = (cur.length ? space : 0) + ww;
      if (curW + add > maxW && cur.length) {
        lines.push({ tokens: cur, width: curW });
        cur = [{ text: w, w: ww }];
        curW = ww;
      } else {
        cur.push({ text: w, w: ww });
        curW += add;
      }
    }
    if (cur.length) lines.push({ tokens: cur, width: curW });
    lines.forEach(function (line) {
      line.tokens.forEach(function (tk) {
        const norm = tk.text.replace(/[^\w가-힣]/g, '');
        tk.hl = !!hlNorm && norm.length > 0 && norm.indexOf(hlNorm) !== -1;
      });
    });
    return { lines: lines, space: space };
  }

  /* ---------------- overlay renderers ---------------- */
  function drawBigLine(ctx, text, x, y, color, fs, W) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = fs * 0.15;
    ctx.strokeStyle = 'rgba(0,0,0,.62)';
    paintText(ctx, text, x, y, W, 'stroke');
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = fs * 0.3;
    ctx.shadowOffsetY = fs * 0.06;
    ctx.fillStyle = color;
    paintText(ctx, text, x, y, W, 'fill');
    ctx.restore();
  }

  /* 제목 조판 — plain(밝은 글씨+외곽선) / lime / outline(속 비움) / box(색 박스) / bar(전폭 바) / stack(박스 2줄) / hand(손글씨) */
  function hollowLine(ctx, text, x, y, fs, color, W) {
    const light = tplNow().canvas === 'white';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (light) {
      // 흰 배경에서는 글자 속을 배경색으로 채우고 검정 테두리 → ‘속 빈’ 느낌
      ctx.fillStyle = '#f5f5f6';
      paintText(ctx, text, x, y, W, 'fill');
      ctx.lineWidth = Math.max(2, fs * 0.045);
      ctx.strokeStyle = color;
      paintText(ctx, text, x, y, W, 'stroke');
    } else {
      // 영상 위에서는 이중 테두리(검정 받침 + 흰) — 속은 비워 둔다
      ctx.lineWidth = Math.max(2, fs * 0.10);
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      paintText(ctx, text, x, y, W, 'stroke');
      ctx.lineWidth = Math.max(2, fs * 0.05);
      ctx.strokeStyle = color;
      paintText(ctx, text, x, y, W, 'stroke');
    }
    ctx.restore();
  }

  function boxLine(ctx, text, cy, fs, bg, fg, W) {
    const tw = textWidth(ctx, text, W);
    const padX = fs * 0.34;
    const ph = fs * 1.38;
    const pw = Math.min(W * 0.94, tw + padX * 2);
    ctx.save();
    ctx.fillStyle = bg;
    rr(ctx, (W - pw) / 2, cy - ph / 2, pw, ph, W * 0.012);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg;
    paintText(ctx, text, W / 2, cy + fs * 0.02, W, 'fill');
    ctx.restore();
  }

  function softLine(ctx, text, x, y, color, fs, W) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = fs * 0.42;
    ctx.shadowOffsetY = fs * 0.06;
    ctx.fillStyle = color;
    paintText(ctx, text, x, y, W, 'fill');
    ctx.restore();
  }

  function drawTitle(ctx, W, H) {
    const o = S.ov.title;
    if (!o.on) return;
    const tp = tplNow();
    const style = tp.title || 'plain';
    const light = tp.canvas === 'white';
    const badge = (o.badge || '').trim();
    const t1 = (o.title || '').trim();
    const t2 = (o.hl || '').trim();
    // 박스·바·외곽선 조판은 그 자체가 제목 역할이라 HOT 배지를 얹지 않는다
    const showBadge = !!badge && tp.badge !== false && (style === 'plain' || style === 'hand');
    if (!t1 && !t2 && !showBadge) return;
    const maxW = W * (light ? 0.80 : 0.86);
    const c1 = tp.titleColor || (light ? '#111111' : '#ffffff');
    const c2 = o.hlColor || (light ? '#e5342b' : '#ffd400');
    let y = H * (tp.titleY == null ? 0.10 : tp.titleY);

    if (showBadge) {
      let fs = W * 0.040;
      setFont(ctx, fs, 800);
      let tw = textWidth(ctx, badge, W);
      const pwMax = maxW * 0.92;
      if (tw + W * 0.07 > pwMax) {
        fs *= (pwMax - W * 0.07) / tw;
        setFont(ctx, fs, 800);
        tw = textWidth(ctx, badge, W);
      }
      const ph = Math.max(fs * 1.95, W * 0.05);
      const pw = tw + W * 0.075;
      const x = (W - pw) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = W * 0.02;
      ctx.shadowOffsetY = W * 0.005;
      ctx.fillStyle = o.badgeColor || '#ff2d55';
      rr(ctx, x, y, pw, ph, ph / 2);
      ctx.fill();
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      setFont(ctx, fs, 800);
      paintText(ctx, badge, W / 2, y + ph / 2 + fs * 0.03, W, 'fill');
      y += ph + W * 0.02;
    }

    if (t1) {
      if (style === 'outline') {
        const fs = fitSize(ctx, t1, W * 0.068, maxW, 900, W * 0.034, W);
        setFont(ctx, fs, 900);
        hollowLine(ctx, t1, W / 2, y + fs * 0.62, fs, c1, W);
        y += fs * 1.22;
      } else if (style === 'box' || style === 'stack') {
        const fs = fitSize(ctx, t1, W * 0.060, maxW - W * 0.10, 900, W * 0.032, W);
        setFont(ctx, fs, 900);
        boxLine(ctx, t1, y + fs * 0.75, fs,
          style === 'stack' ? 'rgba(10,10,14,.92)' : '#ffd400',
          style === 'stack' ? '#ffffff' : '#101010', W);
        y += fs * 1.62;
      } else if (style === 'hand') {
        // 손글씨 계열은 또렷한 외곽선 대신 부드러운 그림자 — 폰트가 없어도 다른 결이 난다
        const fs = fitSize(ctx, t1, W * 0.068, maxW, 800, W * 0.032, W);
        setFont(ctx, fs, 700);
        softLine(ctx, t1, W / 2, y + fs * 0.58, c1, fs, W);
        y += fs * 1.22;
      } else {
        const fs = fitSize(ctx, t1, W * 0.068, maxW, 800, W * 0.032, W);
        setFont(ctx, fs, 800);
        drawBigLine(ctx, t1, W / 2, y + fs * 0.55, c1, fs, W);
        y += fs * 1.16;
      }
    }

    if (t2) {
      if (style === 'outline') {
        const fs = fitSize(ctx, t2, W * 0.082, maxW, 900, W * 0.036, W);
        setFont(ctx, fs, 900);
        hollowLine(ctx, t2, W / 2, y + fs * 0.60, fs, c1, W);
      } else if (style === 'bar') {
        const fs = fitSize(ctx, t2, W * 0.066, maxW - W * 0.08, 900, W * 0.034, W);
        const bh = fs * 1.5;
        ctx.save();
        ctx.fillStyle = c2;
        ctx.fillRect(0, y, W, bh);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        setFont(ctx, fs, 900);
        paintText(ctx, t2, W / 2, y + bh / 2 + fs * 0.02, W, 'fill');
        ctx.restore();
      } else if (style === 'box') {
        const fs = fitSize(ctx, t2, W * 0.080, maxW, 900, W * 0.036, W);
        setFont(ctx, fs, 900);
        drawBigLine(ctx, t2, W / 2, y + fs * 0.55, c1, fs, W);
      } else if (style === 'stack') {
        const fs = fitSize(ctx, t2, W * 0.062, maxW - W * 0.10, 900, W * 0.032, W);
        setFont(ctx, fs, 900);
        boxLine(ctx, t2, y + fs * 0.75, fs, c2, '#ffffff', W);
      } else if (style === 'hand') {
        const fs = fitSize(ctx, t2, W * 0.086, maxW, 900, W * 0.036, W);
        setFont(ctx, fs, 800);
        softLine(ctx, t2, W / 2, y + fs * 0.58, c2, fs, W);
      } else {
        const fs = fitSize(ctx, t2, W * 0.086, maxW, 900, W * 0.036, W);
        setFont(ctx, fs, 900);
        drawBigLine(ctx, t2, W / 2, y + fs * 0.55, c2, fs, W);
      }
    }
  }

  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y - s * 0.06, x - s * 0.55, y - s * 0.1, x - s * 0.55, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.55, y + s * 0.66, x - s * 0.16, y + s * 0.86, x, y + s * 1.02);
    ctx.bezierCurveTo(x + s * 0.16, y + s * 0.86, x + s * 0.55, y + s * 0.66, x + s * 0.55, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.1, x, y - s * 0.06, x, y + s * 0.3);
    ctx.closePath();
  }

  /* 댓글 카드 4형 — white(기본) / black(어두운 카드) / compact(작은 카드) / none */
  function drawComment(ctx, W, H, ov) {
    const o = ov || S.ov.comment;
    if (!o.on) return;
    const tp = tplNow();
    const style = tp.comment || 'white';
    if (style === 'none') return;
    const dark = style === 'black';
    const compact = style === 'compact';
    const lightCanvas = tp.canvas === 'white';
    const user = (o.user || '').trim() || '익명';
    const body = (o.text || '').trim();
    if (!body) return;

    const m = W * (compact ? 0.10 : 0.065);
    const cw = W - m * 2;
    const pad = W * (compact ? 0.038 : 0.048);
    const av = compact ? 0 : W * 0.082;
    const fsUser = W * (compact ? 0.029 : 0.035);
    const fsBody = W * (compact ? 0.031 : 0.038);
    const lh = fsBody * (S.lhAuto ? 1.32 : (S.lh || 1.45));
    const wrapped = wrapRich(ctx, body, cw - pad * 2, fsBody, o.hl, W);
    const headerH = compact ? fsUser * 1.35 : av;
    const headerGap = compact ? W * 0.012 : W * 0.026;
    const cardH = pad * 0.9 + headerH + headerGap + wrapped.lines.length * lh + pad * 0.8;
    const y0 = H * (tp.commentY == null ? 0.455 : tp.commentY);
    const x0 = m + pad;

    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.4)';
    ctx.shadowBlur = W * 0.045;
    ctx.shadowOffsetY = W * 0.012;
    ctx.fillStyle = dark ? 'rgba(18,20,26,.94)' : '#ffffff';
    rr(ctx, m, y0, cw, cardH, W * 0.026);
    ctx.fill();
    ctx.restore();
    if (!dark && lightCanvas) {
      ctx.save();
      ctx.strokeStyle = 'rgba(17,17,20,.10)';
      ctx.lineWidth = Math.max(1, W * 0.0022);
      rr(ctx, m, y0, cw, cardH, W * 0.026);
      ctx.stroke();
      ctx.restore();
    }

    const bodyTop = y0 + pad * 0.9 + headerH + headerGap;
    let nameX = x0;

    if (!compact) {
      // avatar
      const avCx = x0 + av / 2;
      const avCy = y0 + pad * 0.9 + av / 2;
      const ag = ctx.createLinearGradient(x0, avCy - av / 2, x0 + av, avCy + av / 2);
      ag.addColorStop(0, '#6a8dff');
      ag.addColorStop(1, '#b25cff');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(avCx, avCy, av / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      setFont(ctx, av * 0.42, 800);
      ctx.fillText(user.slice(0, 1).toUpperCase(), avCx, avCy + av * 0.03);
      nameX = x0 + av + W * 0.026;
    }

    const nameCy = compact ? y0 + pad * 0.9 + headerH / 2 : y0 + pad * 0.9 + av / 2;

    // username
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dark ? '#f5f7fb' : '#0f0f0f';
    setFont(ctx, fsUser, 800);
    paintText(ctx, user, nameX, nameCy - fsUser * 0.05, W, 'fill');

    // hearts
    const hearts = (o.hearts || '').trim();
    if (hearts) {
      ctx.textAlign = 'right';
      setFont(ctx, fsUser * 0.95, 700);
      const hw = textWidth(ctx, hearts, W);
      const rightX = m + cw - pad;
      ctx.fillStyle = dark ? '#aeb6c5' : '#5f6368';
      paintText(ctx, hearts, rightX, nameCy, W, 'fill');
      ctx.fillStyle = '#ff2b4a';
      heartPath(ctx, rightX - hw - W * 0.024, nameCy - fsUser * 0.45, W * 0.030);
      ctx.fill();
    }

    // body lines with highlight
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const space = wrapped.space;
    wrapped.lines.forEach(function (line, li) {
      let x = x0;
      const cy = bodyTop + lh * (li + 0.5);
      line.tokens.forEach(function (tk) {
        if (tk.hl) {
          ctx.fillStyle = dark ? 'rgba(255,214,80,.92)' : '#ffe98a';
          rr(ctx, x - W * 0.007, cy - fsBody * 0.62, tk.w + W * 0.014, fsBody * 1.26, W * 0.008);
          ctx.fill();
        }
        ctx.fillStyle = tk.hl ? '#101010' : (dark ? '#e6eaf2' : '#3c4043');
        setFont(ctx, fsBody, 500);
        paintText(ctx, tk.text, x, cy, W, 'fill');
        x += tk.w + space;
      });
    });
  }

  function drawCorner(ctx, W, H, ov) {
    const o = ov || S.ov.corner;
    if (!o.on) return;
    const light = tplNow().canvas === 'white';
    const left = (o.left || '').trim();
    const right = (o.right || '').trim();
    const fs = W * 0.029;
    const yTop = H * 0.052;

    if (left) {
      setFont(ctx, fs, 700);
      const tw = textWidth(ctx, left, W);
      const h = fs * 1.95;
      const padX = fs * 0.8;
      const x = W * 0.055;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.4)';
      ctx.shadowBlur = W * 0.02;
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      rr(ctx, x, yTop, tw + padX * 2 + fs * 0.9, h, h / 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(x + padX + fs * 0.28, yTop + h / 2, fs * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      setFont(ctx, fs, 700);
      paintText(ctx, left, x + padX + fs * 0.85, yTop + h / 2 + fs * 0.02, W, 'fill');
    }
    if (right) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = light ? 'rgba(255,255,255,.8)' : 'rgba(0,0,0,.9)';
      ctx.shadowBlur = W * 0.024;
      ctx.shadowOffsetY = W * 0.004;
      ctx.fillStyle = light ? 'rgba(20,20,26,.92)' : 'rgba(255,255,255,.96)';
      setFont(ctx, fs, 800);
      paintText(ctx, right, W - W * 0.055, yTop + fs * 0.98, W, 'fill');
      ctx.restore();
    }
  }

  /* ---------------- 하단 자막 — 한국어 모션 라이브러리 연결 ----------------
     기존 5종(없음/외곽선/칩/팝업/타이핑) 대신 motion-library 의 14종 프리셋과
     5개 테마를 그대로 쓴다. 폰트·자간·행간·글자색은 웹앱 설정을 테마에 덮어씌워
     미리보기와 MP4 렌더가 같은 값을 읽게 한다. */
  const SUB_PRESET_ALIAS = {
    outline: 'outline-basic', plain: 'outline-basic', chip: 'chip-wipe',
    popup: 'pop-bounce', typing: 'typewriter'
  };

  function subPresetId() {
    const v = (S.ov.sub && S.ov.sub.style) || 'chip-wipe';
    return SUB_PRESET_ALIAS[v] || v;
  }

  function subTheme() {
    const base = KM ? KM.theme(S.ov.sub.theme || 'reels-dark') : null;
    const t = Object.assign({}, base || {});
    t.colors = Object.assign({}, (base && base.colors) || {}, { text: S.ov.sub.color || '#ffffff' });
    t.font = fontFamily();
    // 자간·행간은 슬라이더를 직접 만지기 전까지 테마 값을 그대로 쓰고(테마 따름),
    // 만진 뒤에는 그 값만 덮어쓴다. 값이 캔바스에서 바로 보이도록 1080 기준 px → em.
    t.letterSpacing = S.lsAuto ? (base && base.letterSpacing != null ? base.letterSpacing : -0.012)
      : (Number(S.ls) || 0) / (0.0575 * 1080);
    t.lineHeight = S.lhAuto ? (base && base.lineHeight != null ? base.lineHeight : 1.26)
      : (Number(S.lh) || 1.45);
    return t;
  }

  // 자막 중심 y = 기본 70%(하단 25% 안전구역 위), 폭 80%(좌우 10% 비우기), 크기 0.074W(≈80px)
  function subLayout(W, H) {
    const centerY = tplNow().subPos == null ? 0.70 : tplNow().subPos;
    return {
      maxW: W * 0.80,
      topY: 0,
      bottomY: H * 2 * centerY,
      anchor: 'center',
      maxLines: 3,
      size: W * 0.074,
      u: Math.min(W, H) / 1080
    };
  }

  // 자막 틀(band·bright·box)에서 텍스트와 바탕을 같이 그릴 때 쓰는 깔끔한 사각형
  function subBlock(ctx, W, text, T, L) {
    if (!KM) return null;
    const measure = KM.makeMeasure(ctx, T.font);
    const lay = KM.layoutCaption(text, {
      measure: measure, maxW: L.maxW, maxLines: L.maxLines,
      size: L.size, lineHeight: T.lineHeight || 1.26
    });
    return { lay: lay, size: lay.size, h: lay.blockH, w: lay.blockW };
  }

  function drawSubtitle(ctx, W, H, t) {
    const o = S.ov.sub;
    if (!o.on || !KM) return;
    const text = (o.text || '').trim();
    let pid = subPresetId();
    if (!text || pid === 'none') return;

    const dur = Math.max(0.4, totalOut() || DEMO_DURATION);
    // 멈춰 있을 때는 등장이 끝난 완성된 모습을 보여 준다(예전과 같은 동작).
    // 스타일을 막 고른 직후에는 그 모션을 한 번 재생해 보여 준다.
    const demo = (!playing && !exp && subDemoT0) ? (performance.now() - subDemoT0) / 1000 : 0;
    const still = dur > 1.4 ? dur - 0.5 : Math.max(0.3, dur * 0.6);
    const tt = (playing || exp) ? clamp(t, 0, dur) : (demo > 0 ? Math.min(demo, dur) : still);

    const style = tplNow().sub || 'outline';
    const T = subTheme();
    let L = subLayout(W, H);
    const baseY = (L.topY + L.bottomY) / 2;
    const cues = [{ start: 0, end: dur, text: text }];
    const draw = function (theme, layout, preset) {
      KM.drawFrame(ctx, {
        cues: cues, t: tt, W: W, H: H,
        preset: preset || pid, theme: theme, layout: layout || L
      });
    };

    // 칩 모션은 자체 바탕을 그리므로 띠·바탕형과 겹진다 → 그때만 기본 외곽선으로 대체
    const chipMode = (KM.preset(pid) || {}).mode === 'chip';
    const plainPid = chipMode ? 'outline-basic' : pid;

    if (style === 'band' || style === 'bright' || style === 'box') {
      const blk = subBlock(ctx, W, text, T, L);
      if (!blk) return;
      const padX = W * 0.030;
      const padY = W * 0.016;
      const bw = Math.min(W * 0.92, blk.w + padX * 2);
      const bh = blk.h + padY * 2;
      ctx.save();
      if (style === 'bright') ctx.fillStyle = 'rgba(252,252,250,.95)';
      else if (style === 'box') ctx.fillStyle = (o.color && o.color.toLowerCase() !== '#ffffff') ? o.color : '#e5342b';
      else ctx.fillStyle = 'rgba(0,0,0,.72)';
      rr(ctx, (W - bw) / 2, baseY - bh / 2, bw, bh, W * 0.014);
      ctx.fill();
      if (style === 'bright') {
        ctx.strokeStyle = 'rgba(17,17,20,.14)';
        ctx.lineWidth = Math.max(1, W * 0.0022);
        ctx.stroke();
      }
      ctx.restore();
      const th = Object.assign({}, T, {
        outlineEm: 0,
        shadowEm: 0,
        colors: Object.assign({}, T.colors, { text: style === 'bright' ? '#111111' : '#ffffff' })
      });
      draw(th, L, plainPid);
      return;
    }

    if (style === 'tilt') {
      ctx.save();
      ctx.translate(W / 2, baseY);
      ctx.rotate(-4 * Math.PI / 180);
      ctx.translate(-W / 2, -baseY);
      draw(T, L, plainPid);
      ctx.restore();
      return;
    }

    if (style === 'small') {
      L = Object.assign({}, L, { size: W * 0.048, maxLines: 2 });
      const th = Object.assign({}, T, { outlineEm: 0.05, colors: Object.assign({}, T.colors, { text: o.color || '#c9ced8' }) });
      draw(th, L, plainPid);
      return;
    }

    if (style === 'lime') {
      const lime = (o.color && o.color.toLowerCase() !== '#ffffff') ? o.color : '#c6f432';
      const th = Object.assign({}, T, { colors: Object.assign({}, T.colors, { text: lime }) });
      draw(th, L, plainPid);
      return;
    }

    draw(T, L, pid);
  }


  function drawSafeZone(ctx, W, H) {
    // 쇼츠·릴스 UI 기준: 좌우 10%·하단 25%를 비우고, 제목은 상단 5% 아래부터
    const sd = (TPL_DOC.defaults && TPL_DOC.defaults.safe) || { side: 0.10, bottom: 0.25 };
    const l = W * sd.side, r = W * sd.side, tp = H * 0.05, bt = H * sd.bottom;
    ctx.save();
    ctx.fillStyle = 'rgba(255,61,110,.09)';
    ctx.fillRect(0, H - bt, W, bt);
    ctx.fillRect(0, 0, l, H);
    ctx.fillRect(W - r, 0, r, H);
    ctx.setLineDash([W * 0.018, W * 0.013]);
    ctx.lineWidth = Math.max(1.5, W * 0.0035);
    ctx.strokeStyle = 'rgba(120,215,255,.95)';
    rr(ctx, l, tp, W - l - r, H - tp - bt, W * 0.03);
    ctx.stroke();
    // 자막 기본 중심(70%)을 얇게 표시 — “이 줄 위에” 기준
    const cy = H * 0.70;
    ctx.setLineDash([W * 0.010, W * 0.010]);
    ctx.strokeStyle = 'rgba(120,215,255,.45)';
    ctx.beginPath();
    ctx.moveTo(l, cy);
    ctx.lineTo(W - r, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(150,225,255,.95)';
    setFont(ctx, Math.max(9, W * 0.024), 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelY = tp - Math.max(10, W * 0.026);
    ctx.fillText('안전 영역 · 좌우 10% / 하단 25%', W / 2, labelY);
    ctx.fillStyle = 'rgba(200,235,255,.9)';
    setFont(ctx, Math.max(8, W * 0.021), 700);
    ctx.fillText('앱 UI에 가려지는 영역', W / 2, H - bt / 2);
    ctx.fillStyle = 'rgba(150,225,255,.8)';
    ctx.textAlign = 'left';
    ctx.fillText('자막 70%', l + W * 0.015, cy - H * 0.022);
    ctx.restore();
  }

  function drawOverlays(ctx, W, H, t) {
    // t 가 속한 컷의 댓글 카드·코너 라벨을 쓴다(컷이 1개면 기존과 완전히 동일)
    const co = cutOverlayAt(t);
    drawCorner(ctx, W, H, co.corner);
    drawTitle(ctx, W, H);
    drawComment(ctx, W, H, co.comment);
    drawSubtitle(ctx, W, H, t);
  }

  function drawScene(ctx, W, H, t, opts) {
    opts = opts || {};
    const src = getSource();
    const tp = tplNow();
    const light = tp.canvas === 'white';
    ctx.save();
    ctx.filter = 'none';
    ctx.fillStyle = light ? '#f5f5f6' : '#06070b';
    ctx.fillRect(0, 0, W, H);
    if (src) {
      const R = stageRect(W, H);
      if (S.naesho && S.naesho.on && R.x > 0) drawBlurBg(ctx, W, H, src);
      const full = R.x === 0 && R.y === 0 && R.w === W && R.h === H && !R.radius;
      // 배경 블러 채우기는 '화면 채우기' 배치에서만 뜻이 있다(가로 원본을 contain 으로)
      const blurFill = !light && S.blurBg && tp.canvas !== 'white' && full;
      if (blurFill) drawBlurBg(ctx, W, H, src);
      ctx.save();
      if (FILTER_OK) ctx.filter = colorFilter();
      // 화면을 꽉 채우지 않는 배치(밴드·정사각·액자)는 영상이 영역 밖으로 넘치지 않게 잘라 낸다
      if (!full) { rr(ctx, R.x, R.y, R.w, R.h, R.radius || 0); ctx.clip(); }
      drawPlacedRect(ctx, R, src, S.zoom, S.offX, S.offY, S.flip, blurFill ? 'contain' : 'cover');
      ctx.restore();
      if (R.radius) {
        // 액자: 둥근 모서리 테두리 + 그림자
        ctx.save();
        ctx.strokeStyle = light ? 'rgba(17,17,20,.14)' : 'rgba(255,255,255,.18)';
        ctx.lineWidth = Math.max(1, W * 0.003);
        rr(ctx, R.x, R.y, R.w, R.h, R.radius);
        ctx.stroke();
        ctx.restore();
      }
      if (tp.stage === 'frame') {
        // 여백 액자 느낌: 영상 위에 얋은 테두리를 한 번 더
        ctx.save();
        ctx.strokeStyle = light ? 'rgba(17,17,20,.22)' : 'rgba(255,255,255,.28)';
        ctx.lineWidth = Math.max(1, W * 0.0035);
        rr(ctx, R.x - W * 0.012, R.y - W * 0.012, R.w + W * 0.024, R.h + W * 0.024, R.radius + W * 0.006);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      drawPlaceholder(ctx, W, H);
    }
    ctx.filter = 'none';
    if (S.naesho && S.naesho.on) nsDraw(ctx, W, H, t);
    else drawOverlays(ctx, W, H, t);
    const fa = fadeAlpha(t);
    if (fa > 0.002) {
      ctx.fillStyle = 'rgba(0,0,0,' + fa.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (opts.guide) drawSafeZone(ctx, W, H);
    ctx.restore();
  }

  /* ---------------- playback loop ---------------- */
  function gotoClip(i, atSrc) {
    const c = clipAt(i);
    if (!c) return;
    const segs = clipSegs(c);
    const p = atSrc == null ? (segs[0] ? segs[0][0] : c.a) : atSrc;
    setActive(i);
    if (c.kind === 'video' && c.el) {
      try { c.el.currentTime = clamp(p, 0, Math.max(0.01, c.dur)); } catch (e) { /* noop */ }
      try { c.el.playbackRate = clamp(speedAtSrc(p), 0.0625, 16); } catch (e) { /* noop */ }
      applyPitchToVideo();
      if (playing) {
        const pr = c.el.play();
        if (pr && pr.catch) pr.catch(function () { /* noop */ });
      }
    } else {
      demoAbs = p;
    }
    dirty = true;
  }

  function tick(ts) {
    // 내보내기 중에는 실제 경과 시간을 그대로 써서 영상 길이가 밀리지 않게 한다
    const raw = lastTs ? (ts - lastTs) / 1000 : 0;
    const dt = Math.min(exp ? 0.5 : 0.12, raw);
    lastTs = ts;

    if (playing) {
      const c = activeClip();
      if (c && c.kind === 'demo') {
        demoAbs += dt * speedAtSrc(demoAbs);
        if (demoAbs >= c.b - 0.001) {
          if (playIdx < S.clips.length - 1) gotoClip(playIdx + 1);
          else if (!exp) demoAbs = c.a + ((demoAbs - c.a) % Math.max(0.2, c.b - c.a));
          else demoAbs = c.b;
        }
      } else if (c && c.kind === 'video' && c.el) {
        enforceSegments();
        applyVideoRate();     // 스피드 램프 → 재생 중에도 속도가 서서히 변한다
        if (c.el.currentTime >= c.b - 0.03 || c.el.ended) {
          if (playIdx < S.clips.length - 1) gotoClip(playIdx + 1);
          else if (!exp) {
            const segs = clipSegs(c);
            try { c.el.currentTime = segs[0] ? segs[0][0] : c.a; } catch (e) { /* noop */ }
          }
        }
      }
      dirty = true;
    }
    updateDuck();
    updateAgc(audioGraph);
    if (!playing && !exp && subDemoT0) {
      if ((performance.now() - subDemoT0) / 1000 < SUB_DEMO_LEN) dirty = true;
      else { subDemoT0 = 0; dirty = true; }
    }
    if (mode === 'demo' && demoAbs !== demoPainted) {
      paintDemo(demoAbs);
      demoPainted = demoAbs;
    }

    if (dirty || playing || exp) {
      const need = wfNeeded();
      if (!exp && !wfReady(need)) {
        // 폰트가 아직 오지 않았으면 시스템 글꼴로 그려 두지 않는다(마지막 프레임 유지).
        // 도착하면 dirty=true 가 되어 정확한 글꼴로 다시 그린다.
        wfLoad(need);
      } else {
        const t = outTime();
        drawScene(pctx, preview.width, preview.height, t, { guide: S.safe });
        if (exp) {
          drawScene(exp.ctx, exp.cvs.width, exp.cvs.height, t, { guide: false });
          updateExportProgress();
        }
        dirty = false;
      }
    }
    updateTransport();
    requestAnimationFrame(tick);
  }

  function updateSpeedHint() {
    if (!speedOutHint) return;
    const out = totalOut();
    const st = cutStats();
    const cut = S.autocut.on && st.count ? ' · 무음 ' + st.count + '곳 ' + st.removed.toFixed(1) + '초 제거' : '';
    const rp = S.speedRamp.mode && S.speedRamp.mode !== 'none' ? ' · 스피드 램프' : '';
    const semi = S.pitch.semi || 0;
    const pitchNote = !S.pitch.lock
      ? ' · 음정도 배속을 따라감'
      : (semi ? ' · 음정 유지 ' + (semi > 0 ? '+' : '') + semi + '반음' : ' · 소리는 음정 유지');
    const clipNote = S.clips.length > 1 ? ' · 클립 ' + S.clips.length + '개' : '';
    speedOutHint.textContent = '이 배속으로 내보내면 ' + fmtSec1(out) + clipNote + cut + rp + pitchNote;
    const rh = $('#rampHint');
    if (rh) {
      if (!S.speedRamp.mode || S.speedRamp.mode === 'none') {
        rh.textContent = '램프를 고르면 한 클립 안에서 속도가 ' + speedLabel(S.speed) + ' 기준으로 서서히 변합니다(미리보기·내보내기 공통).';
      } else {
        const k = clamp((S.speedRamp.strength || 0) / 100, 0, 0.85);
        const lo = speedLabel(Math.max(0.1, S.speed * (1 - k)));
        const hi = speedLabel(S.speed * (1 + k));
        rh.textContent = RAMP_NAME[S.speedRamp.mode] + ' · ' + lo + ' ~ ' + hi + ' · 구간 ' + S.speedRamp.span + '%'
          + ' · 내보낼 길이 ' + fmtSec1(out);
      }
    }
  }

  function updateTransport() {
    const total = Math.max(0.001, totalOut());
    const pos = clamp(outTime(), 0, total);
    timeLabel.textContent = fmtTime(pos) + ' / ' + fmtTime(total);
    timeFill.style.width = (pos / total * 100).toFixed(2) + '%';
    speedChip.textContent = speedLabel(S.speed);
    updateCutNow();
    updatePlayhead();
  }

  function updatePlayBtn() {
    btnPlay.textContent = playing ? '⏸' : '▶';
    btnPlay.setAttribute('aria-label', playing ? '일시정지' : '재생');
  }

  async function setPlaying(v) {
    if (v && exp) return;
    const c = activeClip();
    if (v) {
      if (!c) return;
      const g = ensureAudioGraph();
      playing = true;
      updatePlayBtn();
      if (g) startPreviewAudio(g);
      if (c.kind === 'video' && c.el) {
        try {
          await c.el.play();
        } catch (e) {
          playing = false;
          stopPreviewAudio();
          updatePlayBtn();
          toast('재생할 수 없어요. 영상을 다시 선택해 주세요.');
        }
      }
    } else {
      playing = false;
      pauseAll();
      stopPreviewAudio();
      updatePlayBtn();
    }
    dirty = true;
  }

  function startPreviewAudio(g) {
    applyAudioLevels();
    const t0 = g.ctx.currentTime + 0.05;
    const off = outTime();
    scheduleFades(t0, off);
    startBgm(t0);
    scheduleSfx(t0, off, g.sfxNodes);
    nsScheduleTts(g, t0, off);
  }

  function stopPreviewAudio() {
    nsStopTts();
    stopBgm();
    stopSfx();
    if (audioGraph) {
      try {
        audioGraph.master.gain.cancelScheduledValues(audioGraph.ctx.currentTime);
        audioGraph.master.gain.value = 1;
      } catch (e) { /* noop */ }
    }
  }

  // 출력(결과 영상) 시간으로 이동 — 클립이 바뀌면 그 클립으로 넘어간다
  function seekOut(tOut) {
    const T = timeline();
    if (!T.items.length) return;
    const at = srcAtOut(clamp(tOut, 0, T.total));
    if (at.i !== playIdx) gotoClip(at.i, at.p);
    else seekClipSrc(playIdx, at.p);
    if (playing && audioGraph) nsScheduleTts(audioGraph, audioGraph.ctx.currentTime + 0.04, clamp(tOut, 0, T.total));
    dirty = true;
  }

  /* ---------------- audio graph (preview + export) ---------------- */
  let bgmBuffer = null;
  const noiseCache = new WeakMap();

  // 반음 피치 시프터 + 오토 레벨링(AGC)을 AudioWorklet 하나로 처리한다.
  // 피치: 두 개의 읽기 헤드를 교차 페이드하는 그래뉼러 방식(원음 길이 유지).
  // AGC: 블록 RMS 를 따라가는 게인 라이딩 — 작은 소리는 올리고 큰 소리는 내린다.
  const WORKLET_SRC = [
    'class ShortsPitch extends AudioWorkletProcessor {',
    '  static get parameterDescriptors() {',
    "    return [{ name: 'ratio', defaultValue: 1, minValue: 0.25, maxValue: 4, automationRate: 'k-rate' }];",
    '  }',
    '  constructor() {',
    '    super();',
    '    this.N = 16384; this.G = 4096;',
    '    this.bL = new Float32Array(this.N); this.bR = new Float32Array(this.N);',
    '    this.w = 0; this.phi = 0;',
    '  }',
    '  process(inputs, outputs, params) {',
    '    const inp = inputs[0], out = outputs[0];',
    '    const L = inp.length ? inp[0] : null;',
    '    const R = inp.length > 1 ? inp[1] : L;',
    '    const oL = out[0];',
    '    const oR = out.length > 1 ? out[1] : null;',
    '    const ratio = params.ratio[0], N = this.N, G = this.G, inc = ratio - 1;',
    '    const n = oL.length;',
    '    for (let i = 0; i < n; i++) {',
    '      this.bL[this.w] = L ? L[i] : 0;',
    '      this.bR[this.w] = R ? R[i] : 0;',
    '      let aL = 0, aR = 0;',
    '      for (let h = 0; h < 2; h++) {',
    '        let ph = this.phi + h * (G / 2);',
    '        ph -= Math.floor(ph / G) * G;',
    '        const rp = (this.w - G + ph + N) % N;',
    '        const i0 = Math.floor(rp), i1 = (i0 + 1) % N, fr = rp - i0;',
    '        const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * ph / G);',
    '        aL += (this.bL[i0] * (1 - fr) + this.bL[i1] * fr) * win;',
    '        aR += (this.bR[i0] * (1 - fr) + this.bR[i1] * fr) * win;',
    '      }',
    '      oL[i] = aL; if (oR) oR[i] = aR;',
    '      this.w = (this.w + 1) % N;',
    '      this.phi += inc;',
    '      this.phi -= Math.floor(this.phi / G) * G;',
    '    }',
    '    return true;',
    '  }',
    '}',
    'class ShortsAgc extends AudioWorkletProcessor {',
    '  static get parameterDescriptors() {',
    "    return [{ name: 'amount', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },",
    "            { name: 'target', defaultValue: 0.06, minValue: 0.01, maxValue: 0.3, automationRate: 'k-rate' }];",
    '  }',
    '  constructor() { super(); this.env = 0; this.g = 1; }',
    '  process(inputs, outputs, params) {',
    '    const inp = inputs[0], out = outputs[0];',
    '    if (!inp.length) return true;',
    '    const amount = params.amount[0], target = params.target[0];',
    '    const n = inp[0].length, sr = sampleRate;',
    '    let s = 0;',
    '    for (let i = 0; i < n; i++) s += inp[0][i] * inp[0][i];',
    '    const rms = Math.sqrt(s / n);',
    '    const att = 1 - Math.exp(-n / (0.015 * sr));',
    '    const rel = 1 - Math.exp(-n / (0.22 * sr));',
    '    this.env += (rms - this.env) * (rms > this.env ? att : rel);',
    '    let want = this.env > 1e-4 ? target / this.env : 1;',
    '    want = Math.max(0.3, Math.min(3.4, want));',
    '    this.g += (want - this.g) * (1 - Math.exp(-n / (0.02 * sr)));',
    '    const gain = 1 + (this.g - 1) * amount;',
    '    for (let ch = 0; ch < out.length; ch++) {',
    '      const o = out[ch], src = inp[Math.min(ch, inp.length - 1)];',
    '      for (let i = 0; i < n; i++) o[i] = src[i] * gain;',
    '    }',
    '    return true;',
    '  }',
    '}',
    "registerProcessor('shorts-pitch', ShortsPitch);",
    "registerProcessor('shorts-agc', ShortsAgc);"
  ].join('\n');
  let workletURL = null;

  function ensureWorklet(g) {
    if (!g || g.workletReady || g.workletTried) return;
    g.workletTried = true;
    const ac = g.ctx;
    if (!ac.audioWorklet) { g.workletFail = 'AudioWorklet 없음'; return; }
    try {
      if (!workletURL) workletURL = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
      ac.audioWorklet.addModule(workletURL).then(function () {
        g.workletReady = true;
        wireVoice(g);          // 워클릿이 준비되면 사슬을 다시 잇는다
      }).catch(function (e) {
        g.workletFail = (e && e.message) || String(e);
        console.warn('audio worklet load failed (fallback):', g.workletFail);
        wireVoice(g);                    // 예비 경로(ScriptProcessor · 게인 라이딩)로 다시 잇는다
      });
    } catch (e) {
      g.workletFail = String(e);
      wireVoice(g);
    }
  }

  // 노이즈 제거 필터 + 음량 정리(컴프레서/메이크업/리미터) 사슬
  function fxChain(ctx, o) {
    const head = ctx.createGain();
    let cur = head;
    const nodes = { input: head, denoise: null, level: null };
    const dn = (o && o.denoise) || {};
    if (dn.on) {
      const s = clamp((dn.strength == null ? 55 : dn.strength) / 100, 0, 1);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass';
      hp.frequency.value = 70 + 50 * s; hp.Q.value = 0.707;       // 저역 흔들림·험
      const hum = ctx.createBiquadFilter(); hum.type = 'notch';
      hum.frequency.value = 60; hum.Q.value = 6 + 14 * s;          // 60Hz 전원 험
      const hs = ctx.createBiquadFilter(); hs.type = 'highshelf';
      hs.frequency.value = 6800; hs.gain.value = -9 * s;           // 치찰음·히스
      cur.connect(hp); hp.connect(hum); hum.connect(hs); cur = hs;
      nodes.denoise = { hp: hp, hum: hum, hs: hs };
    }
    const lv = (o && o.level) || {};
    if (lv.on) {
      const s = clamp((lv.strength == null ? 55 : lv.strength) / 100, 0, 1);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14 - 10 * s;
      comp.knee.value = 12;
      comp.ratio.value = 2 + 6 * s;
      comp.attack.value = 0.006;
      comp.release.value = 0.22;
      const makeup = ctx.createGain();
      makeup.gain.value = 1;                                       // AGC가 음량을 올리고 내린다
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20;
      lim.attack.value = 0.002; lim.release.value = 0.1;
      cur.connect(comp); comp.connect(makeup); makeup.connect(lim); cur = lim;
      nodes.level = { comp: comp, makeup: makeup, lim: lim };
    }
    const out = ctx.createGain();
    cur.connect(out);
    nodes.output = out;
    return nodes;
  }

  // src → (피치) → (AGC) → 필터/컴프 → 원본 볼륨 → 분석기 → 마스터
  // 워클릿을 못 쓰는 환경(file:// 로 직접 열기 등)에서는 ScriptProcessor 피치 시프터와
  // 메인 스레드 게인 라이딩으로 같은 기능을 대신한다.
  function wireVoice(g) {
    if (!g) return;
    const off = [g.src, g.pitch, g.pitchSP, g.agc, g.fxTail, g.agcAnalyser];
    for (let i = 0; i < off.length; i++) { try { if (off[i]) off[i].disconnect(); } catch (e) { /* noop */ } }
    try { if (g.origGain) g.origGain.disconnect(0); } catch (e) { /* noop */ }
    try { if (g.analyser) g.analyser.disconnect(0); } catch (e) { /* noop */ }
    g.origGain.connect(g.analyser);
    g.analyser.connect(g.master);

    if (g.workletReady) {
      if (!g.pitch) { try { g.pitch = new AudioWorkletNode(g.ctx, 'shorts-pitch'); } catch (e) { g.pitch = null; } }
      if (!g.agc) { try { g.agc = new AudioWorkletNode(g.ctx, 'shorts-agc'); } catch (e) { g.agc = null; } }
    } else if (g.workletFail && !g.pitchSP) {
      g.pitchSP = makeScriptPitch(g);          // 워클릿 실패 → 예비 시프터
    }
    const usePitch = Math.abs(S.pitch.semi || 0) > 0.001;
    const pitchNode = g.workletReady ? g.pitch : (g.pitchSP || null);
    const useAgc = !!g.agc && !!S.level.on && g.workletReady;
    const fx = fxChain(g.ctx, { denoise: S.denoise, level: S.level });
    const seq = [];
    if (g.src) seq.push(g.src);
    if (usePitch && pitchNode) seq.push(pitchNode);
    if (useAgc) seq.push(g.agc);
    seq.push(g.agcAnalyser);
    seq.push(g.agcGain);
    seq.push(fx.input);
    for (let i = 0; i < seq.length - 1; i++) seq[i].connect(seq[i + 1]);
    fx.output.connect(g.origGain);
    g.fxTail = fx.output;
    g.pitchRatio = Math.pow(2, (S.pitch.semi || 0) / 12);
    if (g.pitch) { try { g.pitch.parameters.get('ratio').setValueAtTime(g.pitchRatio, g.ctx.currentTime); } catch (e) { /* noop */ } }
    if (g.agcGain) { try { g.agcGain.gain.setTargetAtTime(1, g.ctx.currentTime, 0.02); } catch (e) { /* noop */ } }
    if (g.agc) {
      try {
        g.agc.parameters.get('amount').setValueAtTime(clamp((S.level.strength || 0) / 100, 0, 1), g.ctx.currentTime);
        g.agc.parameters.get('target').setValueAtTime(0.06, g.ctx.currentTime);
      } catch (e) { /* noop */ }
    }
    g.chain = { pitch: usePitch && !!pitchNode, agc: useAgc, denoise: !!S.denoise.on, level: !!S.level.on, pitchFallback: !g.workletReady && !!g.pitchSP };
  }

  // 워클릿을 못 쓸 때 쓰는 예비 피치 시프터(같은 그래뉼러 알고리즘)
  function makeScriptPitch(g) {
    const ac = g.ctx;
    let sp;
    try { sp = ac.createScriptProcessor(4096, 2, 2); } catch (e) { try { sp = ac.createScriptProcessor(4096, 1, 1); } catch (e2) { return null; } }
    const N = 16384, G = 4096;
    const bL = new Float32Array(N), bR = new Float32Array(N);
    let w = 0, phi = 0;
    sp.onaudioprocess = function (ev) {
      const ib = ev.inputBuffer, ob = ev.outputBuffer;
      const inL = ib.getChannelData(0);
      const inR = ib.numberOfChannels > 1 ? ib.getChannelData(1) : inL;
      const oL = ob.getChannelData(0);
      const oR = ob.numberOfChannels > 1 ? ob.getChannelData(1) : null;
      const inc = (g.pitchRatio || 1) - 1;
      for (let i = 0; i < oL.length; i++) {
        bL[w] = inL[i]; bR[w] = inR[i];
        let aL = 0, aR = 0;
        for (let h = 0; h < 2; h++) {
          let ph = phi + h * (G / 2);
          ph -= Math.floor(ph / G) * G;
          const rp = (w - G + ph + N) % N;
          const i0 = Math.floor(rp), i1 = (i0 + 1) % N, fr = rp - i0;
          const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * ph / G);
          aL += (bL[i0] * (1 - fr) + bL[i1] * fr) * win;
          aR += (bR[i0] * (1 - fr) + bR[i1] * fr) * win;
        }
        oL[i] = aL;
        if (oR) oR[i] = aR;
        w = (w + 1) % N;
        phi += inc;
        phi -= Math.floor(phi / G) * G;
      }
    };
    return sp;
  }

  function applyPitchToVideo() {
    const lock = !!S.pitch.lock;
    try { video.preservesPitch = lock; } catch (e) { /* noop */ }
    try { video.webkitPreservesPitch = lock; } catch (e) { /* noop */ }
    try { video.mozPreservesPitch = lock; } catch (e) { /* noop */ }
  }

  function ensureAudioGraph() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioGraph) {
      try {
        const actx = new AC();
        const srcBus = actx.createGain();          // 클립 소리를 모으는 버스
        const origGain = actx.createGain();
        const bgmGain = actx.createGain();
        const duckGain = actx.createGain();
        const sfxGain = actx.createGain();
        const ttsGain = actx.createGain();         // 네쇼 코랩 TTS 음성 버스
        const master = actx.createGain();
        const mon = actx.createGain();
        const analyser = actx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.5;
        const agcAnalyser = actx.createAnalyser();
        agcAnalyser.fftSize = 512;
        const agcGain = actx.createGain();
        agcGain.gain.value = 1;
        agcAnalyser.connect(agcGain);
        const dest = actx.createMediaStreamDestination();
        srcBus.connect(origGain);
        origGain.connect(analyser);
        analyser.connect(master);
        bgmGain.connect(duckGain);
        duckGain.connect(master);
        sfxGain.connect(master);
        ttsGain.connect(master);
        master.connect(mon);
        mon.connect(actx.destination);
        master.connect(dest);
        audioGraph = {
          ctx: actx, src: srcBus, mediaSrc: {}, origGain: origGain, bgmGain: bgmGain, duckGain: duckGain,
          sfxGain: sfxGain, ttsGain: ttsGain, master: master, mon: mon, dest: dest, analyser: analyser,
          agcAnalyser: agcAnalyser, agcGain: agcGain, agcEnv: 0, agcBuf: null,
          pitch: null, pitchSP: null, pitchRatio: 1, agc: null, fxTail: null,
          workletReady: false, workletTried: false,
          bgmSrc: null, sfxNodes: [], duckEnv: 0, duckTarget: 1, duckBuf: null
        };
      } catch (e) {
        console.warn('audio graph unavailable:', e);
        return null;
      }
    }
    const g = audioGraph;
    // 클립마다 미디어 소스 + 클립 볼륨 게인을 한 번만 만든다
    for (let i = 0; i < S.clips.length; i++) {
      const c = S.clips[i];
      if (c.kind !== 'video' || !c.el || g.mediaSrc[c.id]) continue;
      try {
        const node = g.ctx.createMediaElementSource(c.el);
        const gain = g.ctx.createGain();
        node.connect(gain);
        gain.connect(g.src);
        g.mediaSrc[c.id] = { node: node, gain: gain };
      } catch (e) { /* 이미 연결됨 */ }
    }
    ensureWorklet(g);
    wireVoice(g);
    if (g.ctx.state === 'suspended') g.ctx.resume().catch(function () {});
    applyAudioLevels();
    applyPitchToVideo();
    return g;
  }

  // 클립별 볼륨·음소거를 오디오 그래프에 반영한다
  function applyClipAudio() {
    const g = audioGraph;
    if (!g || !g.mediaSrc) return;
    S.clips.forEach(function (c) {
      const m = g.mediaSrc[c.id];
      if (!m || !m.gain) return;
      const v = c.mute ? 0 : clamp((c.vol == null ? 100 : c.vol) / 100, 0, 1.5);
      try { m.gain.gain.setTargetAtTime(v, g.ctx.currentTime, 0.01); } catch (e) { m.gain.gain.value = v; }
    });
  }

  function applyAudioLevels() {
    if (!audioGraph) return;
    const g = audioGraph;
    g.origGain.gain.value = clamp(S.audio.vol / 100, 0, 1.5);
    g.bgmGain.gain.value = S.bgm.on ? clamp(S.bgm.vol / 100, 0, 1) * 0.9 : 0;
    g.sfxGain.gain.value = clamp(S.sfx.vol / 100, 0, 1) * 0.9;
    if (g.ttsGain) g.ttsGain.gain.value = clamp((S.naesho && S.naesho.ttsVol != null ? S.naesho.ttsVol : 100) / 100, 0, 1.3);
    if (!S.duck.on) {
      try { g.duckGain.gain.cancelScheduledValues(g.ctx.currentTime); } catch (e) { /* noop */ }
      g.duckGain.gain.value = 1;
      g.duckTarget = 1;
    }
    if (!S.level.on && g.agcGain) {
      try { g.agcGain.gain.cancelScheduledValues(g.ctx.currentTime); } catch (e) { /* noop */ }
      g.agcGain.gain.value = 1;
      g.agcEnv = 0;
    }
    applyClipAudio();
  }

  // 워클릿 AGC 를 못 쓸 때: 분석기 RMS 로 게인을 메인 스레드에서 라이딩한다
  function updateAgc(g) {
    if (!g || !g.agcGain) return;
    const canWorklet = g.workletReady && !!g.agc;
    if (!S.level.on || canWorklet) {
      if (Math.abs(g.agcGain.gain.value - 1) > 0.001) {
        try { g.agcGain.gain.setTargetAtTime(1, g.ctx.currentTime, 0.05); } catch (e) { /* noop */ }
      }
      g.agcEnv = 0;
      return;
    }
    if (!(playing || exp)) return;
    if (!g.agcBuf) g.agcBuf = new Float32Array(g.agcAnalyser.fftSize);
    try { g.agcAnalyser.getFloatTimeDomainData(g.agcBuf); } catch (e) { return; }
    let sum = 0;
    for (let i = 0; i < g.agcBuf.length; i++) sum += g.agcBuf[i] * g.agcBuf[i];
    const rms = Math.sqrt(sum / g.agcBuf.length);
    g.agcEnv += (rms - g.agcEnv) * (rms > g.agcEnv ? 0.5 : 0.06);   // 빠른 어택 · 느린 릴리스
    let want = g.agcEnv > 1e-4 ? 0.06 / g.agcEnv : 1;
    want = clamp(want, 0.3, 3.4);
    const amt = clamp((S.level.strength || 0) / 100, 0, 1);
    const target = 1 + (want - 1) * amt;
    g.agcTarget = target;
    try { g.agcGain.gain.setTargetAtTime(target, g.ctx.currentTime, 0.03); } catch (e) { /* noop */ }
  }

  // 말소리 엔벨로프를 보고 BGM 게인을 실시간으로 낮춘다(미리보기·내보내기 공통)
  function updateDuck() {
    const g = audioGraph;
    if (!g || !g.analyser) return;
    if (!S.duck.on) {
      if (g.duckGain.gain.value !== 1) { try { g.duckGain.gain.setTargetAtTime(1, g.ctx.currentTime, 0.12); } catch (e) { /* noop */ } }
      g.duckTarget = 1;
      return;
    }
    if (!(playing || exp)) return;
    if (!g.duckBuf) g.duckBuf = new Float32Array(g.analyser.fftSize);
    try { g.analyser.getFloatTimeDomainData(g.duckBuf); } catch (e) { return; }
    let sum = 0;
    for (let i = 0; i < g.duckBuf.length; i++) sum += g.duckBuf[i] * g.duckBuf[i];
    const rms = Math.sqrt(sum / g.duckBuf.length);
    const active = rms > 0.012;                       // 약 -38 dBFS 이상이면 말하는 중
    const depth = clamp((S.duck.depth || 30) / 100, 0.05, 0.9);
    const target = active ? (1 - depth) : 1;
    g.duckEnv = rms;
    g.duckTarget = target;
    try { g.duckGain.gain.setTargetAtTime(target, g.ctx.currentTime, active ? 0.05 : 0.28); } catch (e) { /* noop */ }
  }

  /* ---------------- 오프라인 오디오 검증 (같은 사슬을 OfflineAudioContext에서 돌린다) ----------------
     미리보기·내보내기가 쓰는 fxChain/wireVoice 와 같은 노드 구성을 쓴다.
     테스트는 여기서 나온 수치로 노이즈 제거·음량 편차 감소를 확인한다. */
  function seededNoise(i) {
    // 결정적인 잡음(테스트 재현용): LCG
    let s = (i * 1103515245 + 12345) & 0x7fffffff;
    return ((s / 0x7fffffff) * 2 - 1);
  }

  function bandMag(x, sr, f, from, to) {
    const a0 = Math.max(0, Math.floor(from * sr));
    const a1 = Math.min(x.length, Math.floor(to * sr));
    let re = 0, im = 0;
    for (let i = a0; i < a1; i++) {
      const a = 2 * Math.PI * f * (i - a0) / sr;
      re += x[i] * Math.cos(a); im -= x[i] * Math.sin(a);
    }
    return 2 * Math.hypot(re, im) / Math.max(1, a1 - a0);
  }

  function rmsOf(x, from, to) {
    const a0 = Math.max(0, Math.floor(from)), a1 = Math.min(x.length, Math.floor(to));
    let s = 0;
    for (let i = a0; i < a1; i++) s += x[i] * x[i];
    return Math.sqrt(s / Math.max(1, a1 - a0));
  }

  function winRms(x, sr, n) {
    const out = [];
    const step = x.length / n;
    for (let k = 0; k < n; k++) out.push(Math.round(rmsOf(x, k * step, (k + 1) * step) * 10000) / 10000);
    return out;
  }

  function audioMetrics(x, sr) {
    return {
      rms: Math.round(rmsOf(x, 0, x.length) * 10000) / 10000,
      bands: {
        f60: Math.round(bandMag(x, sr, 60, 0, Math.min(x.length / sr, 1.6)) * 10000) / 10000,
        f120: Math.round(bandMag(x, sr, 120, 0, Math.min(x.length / sr, 1.6)) * 10000) / 10000,
        f440: Math.round(bandMag(x, sr, 440, 0, Math.min(x.length / sr, 1.6)) * 10000) / 10000,
        f3500: Math.round(bandMag(x, sr, 3500, 0, Math.min(x.length / sr, 1.6)) * 10000) / 10000
      },
      windows: winRms(x, sr, 8)
    };
  }

  async function audioProbe(opts) {
    opts = opts || {};
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) throw new Error('OfflineAudioContext 없음');
    const sr = 48000, dur = opts.dur || 2.4;
    const ac = new OAC(1, Math.round(sr * dur), sr);
    const buf = ac.createBuffer(1, ac.length, sr);
    const d = buf.getChannelData(0);
    const kind = opts.signal || 'hum';
    const freq = opts.freq || 440;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      if (kind === 'hum') {
        d[i] = 0.35 * Math.sin(2 * Math.PI * freq * t) + 0.18 * Math.sin(2 * Math.PI * 60 * t) + 0.02 * seededNoise(i);
      } else if (kind === 'level') {
        const amp = t < dur / 2 ? 0.02 : 0.55;
        d[i] = amp * Math.sin(2 * Math.PI * freq * t);
      } else if (kind === 'tone') {
        d[i] = 0.35 * Math.sin(2 * Math.PI * freq * t);
      } else {
        d[i] = 0;
      }
    }
    const dn = opts.denoise || S.denoise;
    const lv = opts.level || S.level;
    const fx = fxChain(ac, { denoise: dn, level: lv });
    const src = ac.createBufferSource();
    src.buffer = buf;
    if (lv && lv.on && opts.agc !== false && ac.audioWorklet) {
      try {
        if (!workletURL) workletURL = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
        await ac.audioWorklet.addModule(workletURL);
        const agc = new AudioWorkletNode(ac, 'shorts-agc');
        agc.parameters.get('amount').value = clamp((lv.strength || 0) / 100, 0, 1);
        agc.parameters.get('target').value = 0.06;
        src.connect(agc); agc.connect(fx.input);
      } catch (e) {
        src.connect(fx.input);
      }
    } else {
      src.connect(fx.input);
    }
    fx.output.connect(ac.destination);
    src.start();
    const out = await ac.startRendering();
    const y = out.getChannelData(0);
    return { sr: sr, before: audioMetrics(d, sr), after: audioMetrics(y, sr) };
  }

  function noiseBuffer(ac, sec) {
    let m = noiseCache.get(ac);
    if (!m) { m = {}; noiseCache.set(ac, m); }
    const key = 'n' + sec;
    if (!m[key]) {
      const b = ac.createBuffer(1, Math.max(1, Math.ceil(ac.sampleRate * sec)), ac.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      m[key] = b;
    }
    return m[key];
  }

  // 효과음은 오실레이터·노이즈로 그 자리에서 합성한다(외부 파일 없음)
  function playSfx(ac, out, id, when, vol) {
    if (!id || id === 'none') return [];
    const nodes = [];
    const bus = ac.createGain();
    bus.gain.value = clamp(vol, 0, 1.5);
    bus.connect(out);
    const t = Math.max(when, ac.currentTime);

    if (id === 'pop') {
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(880, t);
      o.frequency.exponentialRampToValueAtTime(360, t + 0.09);
      const e = ac.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(1, t + 0.006);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(e); e.connect(bus); o.start(t); o.stop(t + 0.15); nodes.push(o);
    } else if (id === 'ding') {
      [1318.5, 1975.5].forEach(function (f, i) {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const e = ac.createGain();
        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(0.6 / (i + 1), t + 0.01);
        e.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
        o.connect(e); e.connect(bus); o.start(t); o.stop(t + 0.8); nodes.push(o);
      });
    } else if (id === 'whoosh') {
      const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac, 0.5);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(320, t);
      bp.frequency.exponentialRampToValueAtTime(3400, t + 0.26);
      bp.frequency.exponentialRampToValueAtTime(700, t + 0.42);
      const e = ac.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(0.95, t + 0.09);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
      s.connect(bp); bp.connect(e); e.connect(bus); s.start(t); s.stop(t + 0.46); nodes.push(s);
    } else if (id === 'shutter') {
      [0, 0.075].forEach(function (d) {
        const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac, 0.12);
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        const e = ac.createGain();
        e.gain.setValueAtTime(0.0001, t + d);
        e.gain.linearRampToValueAtTime(0.85, t + d + 0.003);
        e.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.055);
        s.connect(hp); hp.connect(e); e.connect(bus);
        s.start(t + d); s.stop(t + d + 0.07); nodes.push(s);
      });
    } else if (id === 'punch') {
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      const e = ac.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(1, t + 0.008);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(e); e.connect(bus); o.start(t); o.stop(t + 0.24); nodes.push(o);
      const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac, 0.12);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      const e2 = ac.createGain();
      e2.gain.setValueAtTime(0.55, t);
      e2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      s.connect(lp); lp.connect(e2); e2.connect(bus); s.start(t); s.stop(t + 0.11); nodes.push(s);
    }
    return nodes;
  }

  // 효과음이 들어갈 지점(출력 시간 기준) — 클립마다 남긴 구간 시작
  function sfxTimes() {
    if (!S.sfx.id || S.sfx.id === 'none') return [];
    if (S.sfx.at === 'sub') return [0.25];
    const T = timeline();
    const out = [];
    for (let i = 0; i < T.items.length; i++) {
      const it = T.items[i];
      for (let s = 0; s < it.segs.length; s++) out.push(T.cum[i] + it.cumLocal[s]);
    }
    return out;
  }

  function scheduleSfx(t0, outOffset, nodes) {
    if (!audioGraph) return;
    const times = sfxTimes();
    for (let i = 0; i < times.length; i++) {
      const d = times[i] - outOffset;
      if (d < -0.02) continue;
      const made = playSfx(audioGraph.ctx, audioGraph.sfxGain, S.sfx.id, t0 + Math.max(0, d), S.sfx.vol / 100);
      for (let j = 0; j < made.length; j++) nodes.push(made[j]);
    }
  }

  function startBgm(when) {
    if (!audioGraph || !bgmBuffer || !S.bgm.on) return;
    stopBgm();
    try {
      const s = audioGraph.ctx.createBufferSource();
      s.buffer = bgmBuffer;
      s.loop = true;
      s.connect(audioGraph.bgmGain);
      s.start(when);
      audioGraph.bgmSrc = s;
    } catch (e) { /* noop */ }
  }
  function stopBgm() {
    if (!audioGraph || !audioGraph.bgmSrc) return;
    try { audioGraph.bgmSrc.stop(); } catch (e) { /* noop */ }
    try { audioGraph.bgmSrc.disconnect(); } catch (e) { /* noop */ }
    audioGraph.bgmSrc = null;
  }
  function stopSfx() {
    if (!audioGraph) return;
    audioGraph.sfxNodes.forEach(function (n) { try { n.stop(0); } catch (e) { /* noop */ } });
    audioGraph.sfxNodes = [];
  }

  // 페이드: 출력 시간(초) 기준으로 마스터 게인을 예약한다
  function scheduleFades(t0, outStart) {
    if (!audioGraph) return;
    const g = audioGraph.master.gain;
    const fi = S.audio.fadeIn, fo = S.audio.fadeOut;
    const left = Math.max(0.01, totalOut() - outStart);
    try { g.cancelScheduledValues(t0); } catch (e) { /* noop */ }
    g.setValueAtTime(1, t0);
    if (fi > 0 && outStart < fi) {
      g.setValueAtTime(clamp(outStart / fi, 0.0001, 1), t0);
      g.linearRampToValueAtTime(1, t0 + (fi - outStart));
    }
    if (fo > 0) {
      const foStart = Math.max(0, left - fo);
      g.setValueAtTime(1, t0 + foStart);
      g.linearRampToValueAtTime(0.0001, t0 + left);
    }
  }

  /* ---------------- source loading (클립 추가·교체) ---------------- */
  function updateSrcInfo(text) {
    srcInfo.textContent = text;
  }

  function updateTrimUI() {
    const c = activeClip();
    if (!c) return;
    const dur = Math.max(0.4, c.dur || DEMO_DURATION);
    trimStartEl.step = '0.05';
    trimEndEl.step = '0.05';
    trimStartEl.min = '0';
    trimEndEl.min = '0';
    trimStartEl.max = dur.toFixed(2);
    trimEndEl.max = dur.toFixed(2);
    trimStartEl.value = c.a.toFixed(2);
    trimEndEl.value = c.b.toFixed(2);
    trimStartLabel.textContent = fmtTime(c.a);
    trimEndLabel.textContent = fmtTime(c.b);
    trimDurLabel.textContent = fmtTime(Math.max(0, c.b - c.a));
    outTrimStart.textContent = fmtTime(c.a);
    outTrimEnd.textContent = fmtTime(c.b);
    const tag = $('#trimClipTag');
    if (tag) tag.textContent = '클립 ' + (S.selClip + 1);
    syncTrimState();
    updateSpeedHint();
  }

  function applyTrimToSource() {
    const c = activeClip();
    if (!c) return;
    const p = srcPos();
    if (p < c.a || p > c.b) seekClipSrc(playIdx, c.a);
    dirty = true;
  }

  function looksVideo(file) {
    if (!file) return false;
    return /^video\//.test(file.type || '') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name || '');
  }

  function clearClips() {
    pauseAll();
    S.clips.forEach(function (c) {
      if (c.el) {
        c.el.removeAttribute('src');
        try { c.el.load(); } catch (e) { /* noop */ }
        try { c.el.remove(); } catch (e) { /* noop */ }
      }
      if (c.url) { try { URL.revokeObjectURL(c.url); } catch (e) { /* noop */ } }
    });
    if (audioGraph && audioGraph.mediaSrc) {
      Object.keys(audioGraph.mediaSrc).forEach(function (k) {
        const m = audioGraph.mediaSrc[k];
        try { m.node.disconnect(); m.gain.disconnect(); } catch (e) { /* noop */ }
      });
      audioGraph.mediaSrc = {};
    }
    S.clips = [];
    S.selClip = 0;
    playIdx = 0;
    video = null;
    mode = 'demo';
    sourceDur = DEMO_DURATION;
    invalidateTimeline();
  }

  function makeVideoEl(c) {
    const el = document.createElement('video');
    el.playsInline = true;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.preload = 'auto';
    el.loop = false;
    el.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    el.src = c.url;
    el.addEventListener('seeked', function () { dirty = true; });
    el.addEventListener('loadeddata', function () {
      c.w = el.videoWidth || c.w;
      c.h = el.videoHeight || c.h;
      dirty = true;
    });
    el.addEventListener('error', function () {
      toast('이 영상 형식은 브라우저가 읽지 못해요: ' + c.name);
    });
    document.body.appendChild(el);
    try { el.load(); } catch (e) { /* noop */ }
    return el;
  }

  function loadClipMeta(c) {
    const el = c.el;
    return new Promise(function (resolve) {
      if (!el) return resolve();
      if (el.readyState >= 1 && isFinite(el.duration) && el.duration > 0) return resolve();
      let done = false;
      const fin = function () {
        if (done) return;
        done = true;
        el.removeEventListener('loadedmetadata', fin);
        el.removeEventListener('error', fin);
        resolve();
      };
      el.addEventListener('loadedmetadata', fin);
      el.addEventListener('error', fin);
      setTimeout(fin, 9000);
    }).then(function () {
      if (!el) return;
      let d = el.duration;
      if (!isFinite(d) || !d) {
        // MediaRecorder로 만든 webm 등은 길이가 Infinity/NaN → 끝까지 탐색해 길이를 확정
        return new Promise(function (resolve) {
          let done = false;
          const fin = function () {
            if (done) return;
            done = true;
            el.removeEventListener('durationchange', onDur);
            resolve();
          };
          const onDur = function () { const v = el.duration; if (isFinite(v) && v > 0) fin(); };
          el.addEventListener('durationchange', onDur);
          try { el.currentTime = 1e7; } catch (e) { fin(); }
          setTimeout(fin, 3000);
        });
      }
    }).then(function () {
      if (!el) return;
      let d = el.duration;
      if (!isFinite(d) || !d) d = DEMO_DURATION;
      c.dur = Math.max(0.4, d);
      c.a = 0;
      c.b = c.dur;
      c.w = el.videoWidth || c.w || 0;
      c.h = el.videoHeight || c.h || 0;
      try { el.currentTime = 0; } catch (e) { /* noop */ }
    });
  }

  async function makeStrip(c) {
    if (!c) return;
    const isV = c.kind === 'video' && c.el;
    if (isV && c.el.readyState < 2) {
      await new Promise(function (res) {
        let done = false;
        const fin = function () {
          if (done) return;
          done = true;
          if (c.el) c.el.removeEventListener('loadeddata', fin);
          res();
        };
        c.el.addEventListener('loadeddata', fin);
        setTimeout(fin, 2500);
      });
    }
    const sw = isV ? (c.el.videoWidth || c.w || 1280) : 1280;
    const sh = isV ? (c.el.videoHeight || c.h || 720) : 720;
    const th = 96;
    const tw = Math.max(18, Math.round(th * sw / Math.max(1, sh)));
    const n = 7;
    const cv = document.createElement('canvas');
    cv.width = tw * n;
    cv.height = th;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const back = isV ? (c.el.currentTime || 0) : 0;
    let strip = '';
    for (let pass = 0; pass < 2 && !strip; pass++) {
      try {
        for (let i = 0; i < n; i++) {
          const t = c.a + (c.b - c.a) * ((i + 0.5) / n);
          if (isV) {
            await seekEl(c.el, t);
            try { cx.drawImage(c.el, i * tw, 0, tw, th); } catch (e) { /* noop */ }
          } else {
            paintDemo(t);
            demoPainted = t;
            try { cx.drawImage(demoCanvas, i * tw, 0, tw, th); } catch (e) { /* noop */ }
          }
        }
        // 거의 새까맣게 나오면(첫 프레임이 아직 디코드되지 않음) 조금 기다렸다 다시
        const d = cx.getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0, cnt = 0;
        for (let i = 0; i < d.length; i += 397 * 4) { sum += d[i] + d[i + 1] + d[i + 2]; cnt++; }
        const mean = cnt ? sum / (cnt * 3) : 0;
        strip = cv.toDataURL('image/jpeg', 0.62);
        if (isV && mean < 6 && pass === 0) {
          strip = '';
          await new Promise(function (r) { setTimeout(r, 450); });
        }
      } catch (e) {
        strip = '';
        break;
      }
    }
    c.strip = strip || '';
    if (isV) { try { c.el.currentTime = back; } catch (e) { /* noop */ } }
    else demoPainted = -1;
    renderTimeline();
  }

  function afterClipsChanged() {
    syncTrimState();
    updateTrimUI();
    renderClipUI();
    renderTimeline();
    updateSpeedHint();
    updateAutoInfo();
    updateSrcInfo(sourceSummary());
    nsRenderClips();
    dirty = true;
  }

  function sourceSummary() {
    const n = S.clips.length;
    if (!n) return '영상 없음 · 클립을 추가해 주세요';
    if (n > 1) {
      return '클립 ' + n + '개 · 전체 ' + fmtTime(totalOut()) + ' · ' + S.clips.map(function (c) { return fmtTime(c.b - c.a); }).join('+');
    }
    const c = S.clips[0];
    if (c.kind === 'demo') return '샘플 데모 영상 · 0:15 · 1280×720';
    return c.name + ' · ' + fmtTime(c.dur) + (c.w ? ' · ' + c.w + '×' + c.h : '');
  }

  async function addFiles(files, opts) {
    opts = opts || {};
    if (exp) { toast('내보내기 중에는 영상을 바꿀 수 없어요'); return; }
    const list = Array.from(files || []).filter(looksVideo);
    if (!list.length) { toast('영상 파일을 선택해 주세요'); return; }
    const replace = !!opts.replace;
    if (replace || (S.clips.length === 1 && S.clips[0].kind === 'demo')) clearClips();
    if (replace) resetCuts(true);
    S.autocut.analyzed = false;
    S.autocut.windows = [];
    updateSrcInfo(list.length > 1 ? list.length + '개 영상 불러오는 중…' : list[0].name + ' 불러오는 중…');
    toast(list.length > 1 ? list.length + '개 영상을 불러오고 있어요…' : '영상을 불러오고 있어요…');
    const firstNew = S.clips.length;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const url = URL.createObjectURL(file);
      const c = {
        id: ++clipSeq, kind: 'video', name: file.name, file: file, url: url, el: null,
        dur: DEMO_DURATION, a: 0, b: DEMO_DURATION, vol: 100, mute: false,
        acw: [], strip: '', w: 0, h: 0
      };
      c.el = makeVideoEl(c);
      S.clips.push(c);
      await loadClipMeta(c);
      if (S.clips.length === 1) { playIdx = 0; }
    }
    invalidateTimeline();
    setActive(clamp(firstNew, 0, S.clips.length - 1), { force: true });
    afterClipsChanged();
    if (audioGraph) { ensureAudioGraph(); applyClipAudio(); }
    updatePlayBtn();
    // 썸네일 필름스트립은 뒤에서 천천히 채운다
    (async function () {
      for (let i = 0; i < S.clips.length; i++) {
        if (!S.clips[i].strip) await makeStrip(S.clips[i]);
      }
      renderTimeline();
    })();
  }

  function loadFile(file) {
    addFiles([file], { replace: true });
  }

  function loadDemo() {
    if (exp) { toast('내보내기 중에는 바꿀 수 없어요'); return; }
    clearClips();
    S.clips.push(makeDemoClip());
    S.autocut.windows = [];
    S.autocut.analyzed = false;
    resetCuts(true);
    demoAbs = 0;
    demoPainted = -1;
    setActive(0, { force: true });
    afterClipsChanged();
    updateSrcInfo('샘플 데모 영상 · 0:15 · 1280×720');
    updatePlayBtn();
    dirty = true;
    toast('샘플 데모를 불러왔어요. ▶ 를 눌러 보세요');
    setTimeout(function () { if (!S.clips[0] || !S.clips[0].strip) makeStrip(S.clips[0]); }, 60);
  }


  /* ---------------- export ---------------- */
  function supportsExport() {
    return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  }
  function pickMime(hasAudio) {
    if (!window.MediaRecorder) return '';
    // 폰 업로드에 좋은 MP4(H.264/AAC)를 먼저 시도한다. H.264 녹화를 못 하는
    // 브라우저에서 'video/mp4' 만 고르면 VP9/Opus 가 MP4 통에 들어가
    // 인스타·클립이 못 읽는 파일이 되므로, 코덱을 콕 집어 확인하고 안 되면 WebM.
    const list = hasAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
         'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a',
         'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1.4D401E', 'video/mp4;codecs=avc1',
         'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (let i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* noop */ }
    }
    return '';
  }
  function mimeExt(m) {
    m = String(m || '');
    if (m.indexOf('mp4') >= 0) return 'mp4';
    if (m.indexOf('webm') >= 0) return 'webm';
    return 'webm';
  }
  function stamp() {
    const d = new Date();
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  async function startExport() {
    if (exp) return;
    if (!supportsExport()) {
      showCap('이 브라우저는 영상 녹화(MediaRecorder)를 지원하지 않아요. Chrome 또는 삼성 인터넷 최신 버전에서 열어 주세요.');
      toast('이 브라우저는 영상 저장을 지원하지 않아요');
      return;
    }
    const waiting = S.clips.some(function (c) { return c.kind === 'video' && !(c.el && c.el.videoWidth); });
    if (waiting) { toast('영상을 아직 불러오는 중이에요. 잠시 후 다시 시도해 주세요.'); return; }
    if (keptDuration() < 0.4 || totalOut() < 0.4) {
      toast('내보낼 길이가 0.4초도 안 돼요. 구간이나 무음 기준을 확인해 주세요'); return;
    }
    // 내보내기 전에 프리셋 폰트를 확실히 받아 둔다(첫 프레임부터 대체 글꼴이 굳지 않게)
    await wfLoad(wfNeeded());

    const portrait = S.aspect === '9:16';
    const hd = S.quality === '1080';
    const cvs = document.createElement('canvas');
    cvs.width = portrait ? (hd ? 1080 : 720) : (hd ? 1920 : 1280);
    cvs.height = portrait ? (hd ? 1920 : 1280) : (hd ? 1080 : 720);
    const ectx = cvs.getContext('2d', { alpha: false });

    let stream;
    try {
      stream = cvs.captureStream(30);
    } catch (e) {
      showCap('캔버스 녹화를 시작할 수 없어요: ' + (e && e.message ? e.message : e));
      return;
    }

    let graph = null;
    let hasAudio = false;
    let note = '';
    const wantsAudio = S.clips.some(function (c) { return c.kind === 'video'; }) || S.bgm.on || (S.sfx.id && S.sfx.id !== 'none')
      || Object.keys(naeshoTTS).some(function (k) { return !!naeshoTTS[k].buffer; });
    if (wantsAudio) {
      try {
        graph = ensureAudioGraph();
        if (graph) {
          await graph.ctx.resume();
          graph.mon.gain.value = 0;
          applyAudioLevels();
          graph.dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
          hasAudio = true;
        }
      } catch (e) {
        hasAudio = false;
        graph = null;
        note = '오디오를 잡지 못해 무음으로 저장했습니다.';
      }
    } else {
      note = '샘플 데모에는 소리가 없어요.';
    }

    const mime = pickMime(hasAudio);
    const opts = { videoBitsPerSecond: hd ? 9000000 : 4500000 };
    if (mime) opts.mimeType = mime;
    if (hasAudio) opts.audioBitsPerSecond = 128000;

    let recorder;
    try {
      recorder = new MediaRecorder(stream, opts);
    } catch (e) {
      try {
        recorder = new MediaRecorder(stream);
      } catch (e2) {
        showCap('녹화기를 시작할 수 없어요: ' + (e2 && e2.message ? e2.message : e2));
        if (graph) try { graph.mon.gain.value = 1; } catch (e3) { /* noop */ }
        return;
      }
    }

    // 첫 클립의 첫 프레임으로 이동
    playing = false;
    pauseAll();
    const first = timeline().items[0];
    gotoClip(0, first && first.segs.length ? first.segs[0][0] : 0);
    if (mode === 'video' && video) {
      try { video.playbackRate = clamp(speedAtSrc(srcPos()), 0.0625, 16); } catch (e) { /* noop */ }
      applyPitchToVideo();
    }

    const E = {
      cvs: cvs,
      ctx: ectx,
      recorder: recorder,
      chunks: [],
      duration: totalOut(),
      startedAt: performance.now(),
      cancelled: false,
      stream: stream,
      graph: graph,
      hasAudio: hasAudio,
      mime: recorder.mimeType || mime || 'video/webm',
      note: note
    };
    exp = E;

    recorder.ondataavailable = function (ev) {
      if (ev.data && ev.data.size) E.chunks.push(ev.data);
    };
    recorder.onstop = function () { finalizeExport(E); };
    recorder.onerror = function (ev) {
      showCap('녹화 중 오류가 났어요: ' + ((ev.error && ev.error.message) || '알 수 없는 오류'));
      endExport(true);
    };

    btnExport.hidden = true;
    btnCancelExport.hidden = false;
    progressWrap.hidden = false;
    progressFill.style.width = '0%';
    progressText.textContent = '녹화 시작…';
    recBadge.hidden = false;
    resultCard.hidden = true;

    // 녹화 시작 전에 첫 프레임을 미리 그려 두어 시작 구간이 비지 않게 한다
    drawScene(E.ctx, E.cvs.width, E.cvs.height, 0, { guide: false });
    await new Promise(function (r) { setTimeout(r, hd ? 350 : 200); });

    try {
      E.recorder.start(200);
    } catch (e) {
      showCap('녹화를 시작할 수 없어요: ' + (e && e.message ? e.message : e));
      exp = null;
      resetExportUI();
      return;
    }

    if (graph) {
      const t0 = graph.ctx.currentTime + 0.06;
      scheduleFades(t0, 0);
      startBgm(t0);
      scheduleSfx(t0, 0, graph.sfxNodes);
      nsScheduleTts(graph, t0, 0);
    }

    playing = true;
    const c0 = activeClip();
    if (c0 && c0.kind === 'video' && c0.el) {
      try { await c0.el.play(); } catch (e) { /* noop */ }
    }
    updatePlayBtn();
    dirty = true;
    progressText.textContent = '녹화 중…';
  }

  function updateExportProgress() {
    if (!exp) return;
    const E = exp;
    // 벽시계 시간을 기준으로 소스 위치를 보정한다.
    // (무음 건너뛰기가 한 프레임 늦거나, 기계가 바빠 재생이 밀리면 녹화 길이가 늘어난다)
    if (E.duration > 0.2 && !E.holdStart) {
      const wall = (performance.now() - E.startedAt) / 1000;
      const want = Math.min(E.duration, wall);
      const at = srcAtOut(want);
      const c = activeClip();
      if (at.i !== playIdx) {
        gotoClip(at.i, at.p);
      } else if (c && c.el && playing) {
        const segs = clipSegs(c);
        const cur = c.el.currentTime || 0;
        const inSeg = segs.some(function (sg) { return cur >= sg[0] - 0.06 && cur <= sg[1] + 0.02; });
        // 지울 구간(무음)에 들어가 있으면 벽시계에 맞는 위치로 당긴다.
        // 남는 구간 안에서는 손대지 않아 소리가 끊기지 않는다.
        if (!inSeg) {
          try { c.el.currentTime = at.p; } catch (e) { /* noop */ }
        }
      }
    }
    const t = outTime();
    // 기계가 바빠 프레임이 밀려도 녹화 길이가 늘어나지 않도록 벽시계로 한 번 더 막는다
    const wall = (performance.now() - E.startedAt) / 1000;
    if (!E.holdStart && E.duration > 0.2 && wall > E.duration + 0.45) {
      E.holdStart = performance.now();
      playing = false;
      pauseAll();
      dirty = true;
    }
    const p = clamp(t / E.duration, 0, 1);
    progressFill.style.width = (p * 100).toFixed(1) + '%';
    progressText.textContent = '녹화 중… ' + Math.round(p * 100) + '% · 남은 ' + fmtTime(Math.max(0, E.duration - t));
    if (t >= E.duration - 0.02 || E.holdStart) {
      if (!E.holdStart) {
        // 마지막 프레임을 잠시 붙잡아 인코더가 꼬리를 flush 하도록 한다
        E.holdStart = performance.now();
        playing = false;
        pauseAll();
        dirty = true;
      } else if (performance.now() - E.holdStart >= 180) {
        endExport(false);
      }
    }
  }

  function endExport(cancelled) {
    if (!exp) return;
    const E = exp;
    E.cancelled = !!cancelled;
    exp = null;
    playing = false;
    pauseAll();
    if (E.graph) { try { E.graph.mon.gain.value = 1; } catch (e) { /* noop */ } }
    nsStopTts();
    stopBgm();
    stopSfx();
    try {
      E.recorder.stop();
    } catch (e) {
      finalizeExport(E);
      return;
    }
    resetExportUI();
  }

  function resetExportUI() {
    btnExport.hidden = false;
    btnCancelExport.hidden = true;
    recBadge.hidden = true;
    updatePlayBtn();
  }

  function finalizeExport(E) {
    // 캔버스 영상 트랙만 정리한다. 오디오는 재사용하는 공용 트랙이라 stop 하면
    // 다음 내보내기부터 소리가 사라진다.
    try { E.stream.getVideoTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* noop */ }
    progressWrap.hidden = true;
    resetExportUI();

    if (E.cancelled) {
      progressText.textContent = '내보내기를 취소했어요';
      return;
    }
    if (!E.chunks.length) {
      showCap('녹화된 데이터가 없어요. 화면을 켜 둔 채 다시 시도해 주세요.');
      return;
    }
    const blob = new Blob(E.chunks, { type: E.mime });
    if (!blob.size) {
      showCap('빈 파일이 만들어졌어요. 다른 브라우저(Chrome)에서 다시 시도해 주세요.');
      return;
    }
    if (resultURL) URL.revokeObjectURL(resultURL);
    resultURL = URL.createObjectURL(blob);
    const ext = mimeExt(E.mime);
    const name = 'shorts-' + E.cvs.width + 'x' + E.cvs.height + '-' + stamp() + '.' + ext;
    dlLink.href = resultURL;
    dlLink.download = name;
    resultVideo.src = resultURL;
    resultMeta.textContent = (blob.size / 1048576).toFixed(1) + 'MB · ' + fmtTime(E.duration) +
      ' · ' + E.cvs.width + '×' + E.cvs.height + ' · ' + ext.toUpperCase() + (E.hasAudio ? '' : ' · 무음');
    resultCard.hidden = false;

    const a = document.createElement('a');
    a.href = resultURL;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();

    toast('영상이 저장됐어요 (.' + ext + ')');
    if (E.note) showCap(E.note + ' 파일은 아래에서 다시 저장할 수 있어요.');
  }

  function showCap(msg) {
    capNote.innerHTML = '';
    capNote.textContent = msg;
    capNote.className = 'hint warn';
  }

  /* ---------------- MP4 작업 JSON (motion-library/render_mp4.py --job) ---------------- */
  function jobOutputSize() {
    const q = S.quality === '720' ? 720 : 1080;
    return S.aspect === '9:16' ? q + 'x' + (q === 720 ? 1280 : 1920) : (q === 720 ? 1280 : 1920) + 'x' + q;
  }

  function buildJob() {
    const dur = Math.round(Math.max(0.4, totalOut() || DEMO_DURATION) * 100) / 100;
    const pid = subPresetId();
    const theme = S.ov.sub.theme || 'reels-dark';
    const tp = tplNow();
    const baseTheme = (KM && KM.theme(theme)) || {};
    const lsEm = S.lsAuto ? (baseTheme.letterSpacing == null ? -0.012 : baseTheme.letterSpacing)
      : Math.round(((S.ls || 0) / (0.0575 * 1080)) * 10000) / 10000;
    const lhNow = S.lhAuto ? (baseTheme.lineHeight == null ? 1.26 : baseTheme.lineHeight) : (Number(S.lh) || 1.45);
    const subPos = tp.subPos == null ? 0.70 : tp.subPos;
    const tplInfo = TPL[tp.id] || null;
    return {
      schema: 'korean-motion-library/job@1',
      generator: 'shorts-editor-webapp',
      created: new Date().toISOString(),
      video: 'shorts-source.mp4',
      preset: pid,
      theme: theme,
      cues: [{ start: 0, end: dur, text: (S.ov.sub.text || '').trim(), preset: pid }],
      out: 'shorts-out.mp4',
      engine: 'both',
      fps: 30,
      size: jobOutputSize(),
      crf: 18,
      scrim: false,
      // 미리보기와 같은 위치·폭·줄수·글자크기 (1080x1920 기준 비율)
      layout: { centerY: Math.round(subPos * 1000) / 1000, maxWidth: 0.80, maxLines: 3, sizeRatio: 0.074 },
      // 웹앱에서 고른 폰트/자간/행간/글자색을 그대로 넘긴다
      theme_overrides: {
        font: JOB_FONT[S.font] || JOB_FONT.sans,
        sizeRatio: 0.074,
        lineHeight: lhNow,
        letterSpacing: lsEm,
        colors: { text: S.ov.sub.color || '#ffffff' }
      },
      // 1탄 템플릿(캔버스·배치·조판) — PC 스킬이 같은 값을 읽어 ASS·합성에 맞춘다
      template: {
        id: tp.id,
        name: tplInfo ? tplInfo.name : '사용자 조합',
        canvas: tp.canvas, stage: tp.stage, title: tp.title, sub: tp.sub, comment: tp.comment,
        title_color: tp.titleColor,
        hl_color: S.ov.title.hlColor,
        sub_color: S.ov.sub.color,
        sub_pos: Math.round(subPos * 1000) / 1000,
        title_y: tp.titleY, comment_y: tp.commentY,
        safe: { side: 0.10, bottom: 0.25 },
        note: 'canvas·stage 는 영상 배치, title 은 제목 조판, sub 는 자막 틀(band/bright/box/tilt). ASS 경로는 박스·띠까지만 반영되고 액자·정사각은 웹앱 캔버스 경로에서 나옵니다.'
      },
      webapp: {
        trim: [S.trimStart, S.trimEnd],
        clips: S.clips.map(function (c, i) {
          return {
            index: i, name: c.name, kind: c.kind,
            trim: [Math.round(c.a * 100) / 100, Math.round(c.b * 100) / 100],
            vol: c.vol, mute: !!c.mute, out: Math.round((clipOutEnd(i) - clipOutStart(i)) * 100) / 100
          };
        }),
        total_out: Math.round(totalOut() * 100) / 100,
        speed: S.speed,
        autocut: !!S.autocut.on,
        cut_count: cutCount(),
        cut_points: cutPoints(),
        font: S.font,
        letterSpacingPx: S.lsAuto ? null : S.ls,
        lineHeight: lhNow,
        ls_auto: !!S.lsAuto,
        lh_auto: !!S.lhAuto,
        template: tp.id,
        blur_bg: !!S.blurBg,
        safe_guide: !!S.safe,
        note: '자막 시간은 자르기·배속이 적용된 결과 영상 기준입니다. video 값을 실제 파일 이름으로 고친 뒤 실행하세요.'
      },
      // 결과 영상의 소리에 적용된 처리(PC 스킬의 FFmpeg 레시피와 맞물리는 값)
      audio_fx: {
        speed_ramp: {
          mode: S.speedRamp.mode,
          name: RAMP_NAME[S.speedRamp.mode] || '램프 없음',
          strength: S.speedRamp.mode === 'none' ? 0 : S.speedRamp.strength / 100,
          span: S.speedRamp.span / 100,
          speed_min: Number((S.speed * (1 - (S.speedRamp.mode === 'none' ? 0 : S.speedRamp.strength / 100))).toFixed(3)),
          speed_max: Number((S.speed * (1 + (S.speedRamp.mode === 'none' ? 0 : S.speedRamp.strength / 100))).toFixed(3)),
          out_duration: Math.round(totalOut() * 100) / 100
        },
        pitch: { lock: !!S.pitch.lock, semitones: S.pitch.semi || 0 },
        denoise: { on: !!S.denoise.on, strength: S.denoise.strength / 100, chain: 'highpass+notch60+highshelf' },
        level: { on: !!S.level.on, strength: S.level.strength / 100, chain: 'agc+compressor+limiter' },
        duck: { on: !!S.duck.on, depth: S.duck.depth / 100 },
        ffmpeg_hint: 'speed_ramp 는 references/ffmpeg-recipes.md 22번, pitch 는 23번, denoise/loudness 는 24번 레시피' 
      },
      help: 'python3 render_mp4.py --job shorts-job.json — 영상 경로는 video 값, 결과 파일은 out 값입니다.'
    };
  }

  function downloadJob() {
    const job = buildJob();
    const blob = new Blob([JSON.stringify(job, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shorts-job.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('shorts-job.json 을 저장했어요');
    const note = $('#jobNote');
    if (note) {
      note.innerHTML = '';
      note.textContent = '저장됨 · 자막 ' + (job.preset === 'none' ? '없음' : job.preset) + ' · 테마 ' + job.theme +
        ' · ' + job.size + ' · ' + job.cues[0].end.toFixed(2) + '초';
    }
  }

  function setCapabilityNote() {
    if (!supportsExport()) {
      capNote.className = 'hint warn';
      capNote.textContent = '이 브라우저는 영상 저장(MediaRecorder)을 지원하지 않아요. Chrome 또는 삼성 인터넷 최신 버전에서 열어 주세요.';
      return;
    }
    capNote.className = 'hint';
    capNote.textContent = '이 브라우저는 영상 저장을 지원해요. ' + S.aspect + ' · ' + S.quality + 'p ('
      + (S.aspect === '9:16' ? (S.quality === '1080' ? '1080×1920' : '720×1280') : (S.quality === '1080' ? '1920×1080' : '1280×720'))
      + ') 로 저장됩니다.';
  }

  /* ---------------- 타임라인 UI (3트랙) ----------------
     1) 필름스트립(클립 썸네일 + 컷 마커 + ＋)
     2) 오디오 파형(BGM 또는 원음)
     3) 댓글·자막 구간 바
     재생선은 출력 시간 위치에 서고, 스크롤이 따라간다. */
  const tlScrollEl = $('#tlScroll');
  const tlContentEl = $('#tlContent');
  const tlRulerEl = $('#tlRuler');
  const tlFilmEl = $('#tlFilm');
  const tlWaveEl = $('#tlWave');
  const tlWaveLabel = $('#tlWaveLabel');
  const tlOvEl = $('#tlOv');
  const tlPlayheadEl = $('#tlPlayhead');
  const tlAddEl = $('#tlAdd');

  let PX_PER_SEC = 36;
  function readScale() {
    try {
      const n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tl-scale'));
      if (n > 4) PX_PER_SEC = n;
    } catch (e) { /* noop */ }
  }
  function pxPerSec() { return PX_PER_SEC; }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function shortName(n) {
    n = String(n || '');
    return n.length > 22 ? n.slice(0, 20) + '…' : n;
  }

  function renderTimeline() {
    if (!tlContentEl || !tlScrollEl || !S.clips.length) return;
    const T = timeline();
    const scale = pxPerSec();
    const total = Math.max(0.2, T.total);
    const need = total * scale + 52;
    const view = tlScrollEl.clientWidth || 320;
    tlContentEl.style.width = Math.max(need, view) + 'px';
    renderRulerUI(total, scale);
    renderFilmUI(T, scale);
    renderWaveUI(T, scale);
    renderOverlayUI(scale);
    renderCutMarksUI(scale);
    updatePlayhead(true);
  }

  function renderRulerUI(total, scale) {
    if (!tlRulerEl) return;
    const stepLabel = total > 90 ? 10 : (total > 40 ? 5 : (scale >= 60 ? 1 : 5));
    let h = '';
    for (let s = 0; s <= total + 0.001; s += 1) {
      const x = s * scale;
      h += '<i class="ruler-tick" style="left:' + x.toFixed(1) + 'px"></i>';
      if (Math.round(s) % stepLabel === 0) {
        h += '<span class="ruler-label" style="left:' + x.toFixed(1) + 'px">' + fmtTime(s) + '</span>';
      }
    }
    tlRulerEl.innerHTML = h;
  }

  function renderFilmUI(T, scale) {
    if (!tlFilmEl || !tlAddEl) return;
    Array.from(tlFilmEl.querySelectorAll('.tl-clip')).forEach(function (e) { e.remove(); });
    let html = '';
    for (let i = 0; i < T.items.length; i++) {
      const it = T.items[i];
      const c = it.c;
      const w = Math.max(16, it.dur * scale);
      const bg = c.strip ? "background-image:url('" + c.strip + "');" : '';
      html += '<div class="tl-clip' + (i === S.selClip ? ' on' : '') + (c.strip ? '' : ' empty') + '"'
        + ' data-clip="' + i + '" role="listitem" aria-label="클립 ' + (i + 1) + ' ' + escHtml(c.name) + '"'
        + ' style="width:' + w.toFixed(1) + 'px;' + bg + '">'
        + '<button type="button" class="tl-mute' + (c.mute ? ' off' : '') + '" data-mute="' + i + '"'
        + ' aria-label="클립 ' + (i + 1) + ' 소리 ' + (c.mute ? '켜기' : '끄기') + '">' + (c.mute ? '🔇' : '🔊') + '</button>'
        + '<span class="tl-clip-num">' + (i + 1) + '</span>'
        + '<span class="tl-clip-name">' + escHtml(shortName(c.name)) + '</span>'
        + '</div>';
    }
    tlAddEl.insertAdjacentHTML('beforebegin', html);
  }

  // 파형 값(0~1) — BGM이 있으면 BGM, 원음 분석이 있으면 그 값, 둘 다 없으면 잔잔한 표시
  function wavePeaks(w) {
    const out = new Float32Array(w);
    if (S.bgm.on && bgmBuffer) {
      const d = bgmBuffer.getChannelData(0);
      const n = d.length || 1;
      for (let i = 0; i < w; i++) {
        const s0 = Math.floor(i * n / w);
        const s1 = Math.max(s0 + 1, Math.min(n, Math.floor((i + 1) * n / w)));
        let m = 0;
        for (let j = s0; j < s1; j += 2) {
          const v = Math.abs(d[j]);
          if (v > m) m = v;
        }
        out[i] = clamp(m * 1.9, 0.03, 1);
      }
      return out;
    }
    const c = activeClip();
    if (c && c.acw && c.acw.length) {
      const n = c.acw.length;
      for (let i = 0; i < w; i++) {
        const k = Math.min(n - 1, Math.floor(i / w * n));
        out[i] = clamp((c.acw[k] + 62) / 62, 0.04, 1);
      }
      return out;
    }
    for (let i = 0; i < w; i++) {
      const v = 0.30 + 0.20 * Math.sin(i * 0.19) * Math.sin(i * 0.043) + 0.10 * Math.sin(i * 0.63);
      out[i] = clamp(v, 0.08, 1);
    }
    return out;
  }

  function renderWaveUI(T, scale) {
    if (!tlWaveEl) return;
    const w = Math.max(40, Math.round(Math.max(0.2, T.total) * scale));
    const h = 34;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    tlWaveEl.style.width = w + 'px';
    tlWaveEl.width = Math.round(w * dpr);
    tlWaveEl.height = Math.round(h * dpr);
    const cx = tlWaveEl.getContext('2d');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, w, h);
    const peaks = wavePeaks(w);
    cx.fillStyle = '#3fd6f5';
    const mid = h / 2;
    for (let x = 0; x < w; x++) {
      const a = peaks[Math.min(peaks.length - 1, Math.floor(x / w * peaks.length))] || 0;
      const bh = Math.max(1.2, a * (h - 6));
      cx.fillRect(x, mid - bh / 2, 1, bh);
    }
    if (tlWaveLabel) {
      tlWaveLabel.textContent = (S.bgm.on && bgmBuffer && S.bgm.name)
        ? ('♪ ' + shortName(S.bgm.name))
        : (activeClip() && activeClip().acw && activeClip().acw.length ? '원음 (분석됨)' : '원음');
    }
  }

  function overlayBarText(i) {
    const co = (S.cutOv && S.cutOv[i]) || null;
    const ct = co && co.comment ? co.comment.text : S.ov.comment.text;
    const st = S.ov.sub ? S.ov.sub.text : '';
    return String(ct || st || ('컷 ' + (i + 1)));
  }

  function renderOverlayUI(scale) {
    if (!tlOvEl) return;
    const n = cutCount();
    const total = cutTotal();
    let h = '';
    for (let i = 0; i < n; i++) {
      const r = cutRange(i);
      const x = r[0] * scale;
      const w = Math.max(8, (r[1] - r[0]) * scale - 2);
      const txt = overlayBarText(i);
      h += '<div class="ov-bar' + (i % 2 ? ' alt' : '') + '" data-cut="' + i + '" role="listitem"'
        + ' title="' + escHtml(txt) + '" style="left:' + x.toFixed(1) + 'px;width:' + w.toFixed(1) + 'px">'
        + (w > 52 ? escHtml(txt) : '') + '</div>';
    }
    tlOvEl.innerHTML = h;
  }

  function renderCutMarksUI(scale) {
    Array.from(tlContentEl.querySelectorAll('.cut-mark')).forEach(function (e) { e.remove(); });
    const pts = cutPoints();
    for (let i = 0; i < pts.length; i++) {
      const d = document.createElement('i');
      d.className = 'cut-mark';
      d.style.left = (pts[i] * scale).toFixed(1) + 'px';
      tlContentEl.appendChild(d);
    }
  }

  let lastHeadX = -1;
  function updatePlayhead(autoScroll) {
    if (!tlPlayheadEl || !tlScrollEl) return;
    const scale = pxPerSec();
    const x = clamp(outTime(), 0, Math.max(0.2, totalOut())) * scale;
    if (Math.abs(x - lastHeadX) > 0.25) {
      lastHeadX = x;
      tlPlayheadEl.style.left = x.toFixed(1) + 'px';
    }
    const cw = tlScrollEl.clientWidth;
    if (!cw) return;
    const left = tlScrollEl.scrollLeft;
    const outside = (x < left + cw * 0.06) || (x > left + cw * 0.94);
    if (autoScroll || playing || outside) {
      const max = Math.max(0, tlScrollEl.scrollWidth - cw);
      const want = clamp(x - cw / 2, 0, max);
      if (Math.abs(want - left) > 2) tlScrollEl.scrollLeft = want;
    }
  }

  function toggleClipMute(i) {
    const c = clipAt(i);
    if (!c) return;
    c.mute = !c.mute;
    if (audioGraph) applyClipAudio();
    renderTimeline();
    renderClipUI();
    toast('클립 ' + (i + 1) + (c.mute ? ' 소리를 껐어요' : ' 소리를 켰어요'));
  }

  /* ---------------- 템플릿 갤러리 UI ----------------
     19종 카드(16 적용 + 3 준비 중) + 5축 세그먼트(캔버스·배치·제목·자막·댓글).
     카드 미리보기는 실제 영상 대신 부품만 그린 작은 캔버스다(가벼움). */
  let tplBuilt = false;

  function thumbBar(ctx, x, y, w, h, color, stroke) {
    rr(ctx, x, y, w, h, Math.min(h / 2, w * 0.06));
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, h * 0.16); ctx.stroke(); }
    else { ctx.fillStyle = color; ctx.fill(); }
  }

  function drawTplThumb(cv, t) {
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = t.canvas === 'white' ? '#f5f5f6' : (t.canvas === 'black' ? '#07080d' : '#101319');
    ctx.fillRect(0, 0, W, H);
    const white = t.canvas === 'white';
    const R = stageRectFor(t, W, H);
    const g = ctx.createLinearGradient(0, R.y, 0, R.y + R.h);
    g.addColorStop(0, '#8494b8');
    g.addColorStop(1, '#2a3150');
    ctx.save();
    if (R.radius) { rr(ctx, R.x, R.y, R.w, R.h, R.radius); ctx.clip(); }
    ctx.fillStyle = g;
    ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.arc(R.x + R.w * 0.5, R.y + R.h * 0.42, Math.min(R.w, R.h) * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (t.stage === 'frame') {
      ctx.strokeStyle = white ? 'rgba(17,17,20,.35)' : 'rgba(255,255,255,.5)';
      ctx.lineWidth = Math.max(1, W * 0.012);
      rr(ctx, R.x - W * 0.02, R.y - W * 0.02, R.w + W * 0.04, R.h + W * 0.04, R.radius + W * 0.01);
      ctx.stroke();
    }

    const c1 = t.titleColor || (white ? '#111111' : '#ffffff');
    const c2 = t.hlColor || '#ffd400';
    const style = t.title || 'plain';
    const maxW = W * 0.76;
    let y = H * (t.titleY == null ? 0.10 : t.titleY);
    const bh = H * 0.035;
    const line1 = function (color, stroke) {
      const w = maxW * 0.62;
      thumbBar(ctx, (W - w) / 2, y, w, bh, color, stroke);
      y += bh * 1.7;
    };
    if (style === 'box' || style === 'stack') {
      const bg = style === 'stack' ? '#15161c' : '#ffd400';
      const fg = style === 'stack' ? '#ffffff' : '#101010';
      thumbBar(ctx, W * 0.14, y - bh * 0.2, W * 0.72, bh * 1.5, bg);
      thumbBar(ctx, W * 0.24, y + bh * 0.2, W * 0.52, bh * 0.95, fg);
      y += bh * 2.2;
      if (style === 'stack') {
        thumbBar(ctx, W * 0.18, y, W * 0.64, bh * 1.5, c2);
      } else {
        const w = maxW * 0.7;
        thumbBar(ctx, (W - w) / 2, y + bh * 0.2, w, bh, c1);
      }
    } else if (style === 'bar') {
      line1(c1, null);
      ctx.fillStyle = c2;
      ctx.fillRect(0, y, W, bh * 1.6);
      thumbBar(ctx, W * 0.22, y + bh * 0.45, W * 0.56, bh * 0.7, '#ffffff');
    } else if (style === 'outline') {
      line1(null, c1);
      const w = maxW * 0.72;
      thumbBar(ctx, (W - w) / 2, y, w, bh, null, c1);
    } else {
      line1(c1, null);
      const w = maxW * 0.76;
      thumbBar(ctx, (W - w) / 2, y, w, bh * 1.15, c2);
    }

    // 자막 틀
    const sy = H * (t.subPos == null ? 0.70 : t.subPos);
    const sw = W * 0.56, sh = H * 0.045;
    const sub = t.sub || 'outline';
    if (sub === 'band' || sub === 'bright' || sub === 'box') {
      const bg = sub === 'bright' ? '#ffffff' : (sub === 'box' ? (t.subColor || '#e5342b') : 'rgba(0,0,0,.8)');
      const fg = sub === 'bright' ? '#111111' : '#ffffff';
      thumbBar(ctx, (W - sw) / 2 - W * 0.03, sy - sh / 2 - H * 0.008, sw + W * 0.06, sh + H * 0.016, bg);
      thumbBar(ctx, (W - sw) / 2, sy - sh * 0.22, sw, sh * 0.46, fg);
    } else if (sub === 'tilt') {
      ctx.save();
      ctx.translate(W / 2, sy);
      ctx.rotate(-4 * Math.PI / 180);
      thumbBar(ctx, -sw / 2, -sh * 0.26, sw, sh * 0.52, t.subColor || '#ffffff');
      ctx.restore();
    } else if (sub === 'small') {
      thumbBar(ctx, (W - W * 0.36) / 2, sy - sh * 0.16, W * 0.36, sh * 0.32, t.subColor || '#c9ced8');
    } else {
      const col = sub === 'lime' ? (t.subColor || '#c6f432') : (t.subColor || '#ffffff');
      thumbBar(ctx, (W - sw) / 2, sy - sh * 0.24, sw, sh * 0.48, col);
    }

    // 댓글 카드
    if (t.comment && t.comment !== 'none') {
      const cy = H * (t.commentY == null ? 0.455 : t.commentY);
      const cw = W * (t.comment === 'compact' ? 0.7 : 0.82);
      const ch = t.comment === 'compact' ? H * 0.05 : H * 0.085;
      thumbBar(ctx, (W - cw) / 2, cy, cw, ch, t.comment === 'black' ? '#1b1e26' : '#ffffff');
      thumbBar(ctx, (W - cw) / 2 + W * 0.04, cy + ch * 0.22, cw * 0.42, ch * 0.2, t.comment === 'black' ? '#8e97aa' : '#4a4f57');
      thumbBar(ctx, (W - cw) / 2 + W * 0.04, cy + ch * 0.58, cw * 0.62, ch * 0.16, t.comment === 'black' ? '#5c6579' : '#9aa0a6');
    }
  }

  function buildTplGallery() {
    const grid = $('#tplGrid');
    if (!grid) return;
    grid.innerHTML = '';
    TPL_LIST.forEach(function (t) {
      const b = document.createElement('button');
      b.className = 'tpl-card';
      b.type = 'button';
      b.dataset.tpl = t.id;
      b.title = t.name + ' — ' + (t.desc || '');
      b.setAttribute('aria-label', '템플릿 ' + t.name);
      const cv = document.createElement('canvas');
      cv.className = 'tpl-thumb';
      cv.width = 90;
      cv.height = 160;
      cv.setAttribute('aria-hidden', 'true');
      b.appendChild(cv);
      const nm = document.createElement('span');
      nm.className = 'tpl-name';
      nm.textContent = t.name;
      b.appendChild(nm);
      grid.appendChild(b);
      drawTplThumb(cv, t);
    });
    const pend = $('#tplPending');
    if (pend) {
      pend.innerHTML = '';
      const h = document.createElement('p');
      h.className = 'hint';
      h.textContent = '준비 중 ' + TPL_PENDING.length + '종 — 두 영상을 한 화면에 놓는 분할 컴포지터가 필요해 다음 차수로 미뤘습니다.';
      pend.appendChild(h);
      const row = document.createElement('div');
      row.className = 'tpl-pending-row';
      TPL_PENDING.forEach(function (t) {
        const b = document.createElement('button');
        b.className = 'tpl-card soon';
        b.type = 'button';
        b.disabled = true;
        b.dataset.pending = t.id;
        b.title = t.reason || '준비 중';
        const nm = document.createElement('span');
        nm.className = 'tpl-name';
        nm.textContent = t.name;
        const badge = document.createElement('span');
        badge.className = 'tpl-soon';
        badge.textContent = '준비 중';
        b.appendChild(nm);
        b.appendChild(badge);
        row.appendChild(b);
      });
      pend.appendChild(row);
    }
    tplBuilt = true;
  }

  function renderTplUI() {
    if (!tplBuilt) buildTplGallery();
    const tp = tplNow();
    const info = TPL[tp.id] || null;
    const now = info ? info.name : '사용자 조합';
    const nowEl = $('#tplNow');
    if (nowEl) nowEl.textContent = '지금 적용 · ' + now + (info && info.desc ? ' — ' + info.desc : '');
    const tag = $('#tplTag');
    if (tag) tag.textContent = now;
    const btn = $('#btnTpl');
    if (btn) btn.setAttribute('aria-label', '템플릿 16종 열기 · 지금 ' + now);
    $$('#tplGrid .tpl-card').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tpl === tp.id);
    });
    $$('#tplQuick [data-tpl]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tpl === tp.id);
    });
    const axes = { segTplCanvas: 'canvas', segTplStage: 'stage', segTplTitle: 'title', segTplSub: 'sub', segTplComment: 'comment' };
    Object.keys(axes).forEach(function (id) {
      const key = axes[id];
      $$('#' + id + ' button').forEach(function (b) {
        b.classList.toggle('on', b.dataset.v === tp[key]);
      });
    });
  }

  function openTpl(v) {
    const m = $('#tplModal');
    if (!m) return;
    if (v) {
      renderTplUI();
      const ax = $('#tplAxes');
      if (ax) ax.open = false;
    }
    m.hidden = !v;
  }

  function openTab(name) {
    $$('#tabs .tab').forEach(function (b) {
      const on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.panel').forEach(function (p) { p.classList.toggle('on', p.id === 'panel-' + name); });
    if (name === 'export') setCapabilityNote();
    if (name === 'audio') renderClipVolUI();
    // 편집 영역은 자기 안에서 스크롤된다 — 탭을 바꾸면 그 탭의 처음부터 보여 준다
    const lay = $('.layout');
    if (lay) lay.scrollTo({ top: 0, behavior: 'smooth' });
  }

  let scrubbing = false;
  let scrubMoved = 0;
  let scrubStartX = 0;

  function tlTimeAt(clientX) {
    if (!tlContentEl) return 0;
    const rect = tlContentEl.getBoundingClientRect();
    return clamp((clientX - rect.left) / pxPerSec(), 0, Math.max(0.2, totalOut()));
  }

  function bindTimeline() {
    if (!tlScrollEl) return;
    tlScrollEl.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      const tgt = e.target;
      const muteBtn = tgt.closest ? tgt.closest('.tl-mute') : null;
      const addBtn = tgt.closest ? tgt.closest('.tl-add') : null;
      const ovBar = tgt.closest ? tgt.closest('.ov-bar') : null;
      if (muteBtn) {
        e.preventDefault();
        e.stopPropagation();
        toggleClipMute(Number(muteBtn.dataset.mute));
        return;
      }
      if (addBtn) return;
      if (ovBar) {
        e.preventDefault();
        openTab('overlay');
        const i = Number(ovBar.dataset.cut);
        if (cutCount() > 1) selectCut(i);
        return;
      }
      if (exp || cutScanning) return;
      scrubbing = true;
      scrubMoved = 0;
      scrubStartX = e.clientX;
      try { tlScrollEl.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      if (playing) setPlaying(false);
      seekOut(tlTimeAt(e.clientX));
      updatePlayhead(true);
      e.preventDefault();
    });
    tlScrollEl.addEventListener('pointermove', function (e) {
      if (!scrubbing) return;
      scrubMoved += Math.abs(e.clientX - scrubStartX);
      scrubStartX = e.clientX;
      seekOut(tlTimeAt(e.clientX));
      updatePlayhead(true);
      e.preventDefault();
    });
    const stopScrub = function () { scrubbing = false; };
    tlScrollEl.addEventListener('pointerup', stopScrub);
    tlScrollEl.addEventListener('pointercancel', stopScrub);

    const waveTrack = $('#tlWaveTrack');
    if (waveTrack) {
      waveTrack.addEventListener('click', function () {
        if (scrubMoved > 6) return;
        openTab('audio');
      });
      waveTrack.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openTab('audio'); }
      });
    }
  }

  /* ---------------- ui sync ---------------- */
  function updateOutputs() {
    $$('input[type=range][data-bind]').forEach(function (el) {
      const out = document.querySelector('output[data-out="' + el.dataset.bind + '"]');
      if (out) out.textContent = el.value + (out.dataset.unit || '');
    });
  }

  function syncSegs() {
    $$('#segSpeed button').forEach(function (b) { b.classList.toggle('on', Math.abs(Number(b.dataset.speed) - S.speed) < 1e-4); });
    $$('#microSpeed button').forEach(function (b) { b.classList.toggle('on', Math.abs(Number(b.dataset.speed) - S.speed) < 1e-4); });
    if (speedFineEl) speedFineEl.value = String(S.speed);
    if (outSpeedFine) outSpeedFine.textContent = speedLabel(S.speed);
    $$('#segFont button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.font); });
    $$('#segFadeIn button').forEach(function (b) { b.classList.toggle('on', Math.abs(Number(b.dataset.v) - S.audio.fadeIn) < 1e-6); });
    $$('#segFadeOut button').forEach(function (b) { b.classList.toggle('on', Math.abs(Number(b.dataset.v) - S.audio.fadeOut) < 1e-6); });
    $$('#segSfx button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.sfx.id); });
    $$('#segSfxAt button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.sfx.at); });
    const oLs = $('#outLs');
    if (oLs) oLs.textContent = S.lsAuto ? '테마 따름' : (S.ls > 0 ? '+' : '') + Math.round(S.ls) + 'px';
    const oLh = $('#outLh');
    if (oLh) oLh.textContent = S.lhAuto ? '테마 따름' : Number(S.lh).toFixed(2);
    const lsAutoEl = $('#lsAuto');
    if (lsAutoEl) lsAutoEl.checked = !!S.lsAuto;
    const lhAutoEl = $('#lhAuto');
    if (lhAutoEl) lhAutoEl.checked = !!S.lhAuto;
    $$('#segAspect button').forEach(function (b) { b.classList.toggle('on', b.dataset.aspect === S.aspect); });
    $$('#segRamp .chip').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.speedRamp.mode); });
    const oRs = $('#outRampStrength');
    if (oRs) oRs.textContent = S.speedRamp.strength + '%';
    const oRp = $('#outRampSpan');
    if (oRp) oRp.textContent = S.speedRamp.span + '%';
    const oPs = $('#outPitchSemi');
    if (oPs) oPs.textContent = ((S.pitch.semi || 0) > 0 ? '+' : '') + (S.pitch.semi || 0) + ' st';
    const oDn = $('#outDnStrength');
    if (oDn) oDn.textContent = S.denoise.strength + '%';
    const oLv = $('#outLvStrength');
    if (oLv) oLv.textContent = S.level.strength + '%';
    const oDk = $('#outDuckDepth');
    if (oDk) oDk.textContent = S.duck.depth + '%';
    $$('#segQuality button').forEach(function (b) { b.classList.toggle('on', b.dataset.q === S.quality); });
    $$('#segSubStyle button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.ov.sub.style); });
    $$('#segSubTheme button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.ov.sub.theme); });
    $$('#presets .chip').forEach(function (b) { b.classList.toggle('on', b.dataset.preset === S.preset); });
    $('#btnSafe').classList.toggle('primary', S.safe);
    $('#btnSafe').classList.toggle('ghost', !S.safe);
  }

  function syncUI() {
    $$('[data-bind]').forEach(function (el) {
      const v = getPath(el.dataset.bind);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (v != null) el.value = v;
    });
    updateOutputs();
    updateTrimUI();
    syncSegs();
  }

  function applyAspect() {
    const portrait = S.aspect === '9:16';
    preview.width = portrait ? 720 : 1280;
    preview.height = portrait ? 1280 : 720;
    document.body.classList.toggle('wide', !portrait);
    setCapabilityNote();
    dirty = true;
  }

  function setSpeed(v) {
    // 0.01 단위 그대로 보관한다(1.02x = 1.02). 반올림은 0.01 자리까지만.
    const n = clamp(Math.round((Number(v) || 1) * 100) / 100, 0.5, 2);
    S.speed = n;
    const c = activeClip();
    if (c && c.kind === 'video' && c.el) {
      try { c.el.playbackRate = clamp(speedAtSrc(srcPos()), 0.0625, 16); } catch (e) { /* noop */ }
    }
    invalidateTimeline();
    syncSegs();
    speedChip.textContent = speedLabel(n);
    updateSpeedHint();
    renderTimeline();
    dirty = true;
  }

  /* ---------------- 무음 분석 / BGM ---------------- */
  function updateAutoInfo() {
    const el = $('#acInfo');
    if (!el) return;
    const a = S.autocut;
    const has = S.clips.some(function (c) { return c.acw && c.acw.length; });
    if (!has) {
      el.textContent = S.clips.some(function (c) { return c.kind === 'video'; })
        ? '영상을 불러왔어요. ‘무음 분석’을 누르면 말이 없는 구간을 찾습니다.'
        : '영상을 선택한 뒤 무음 분석을 눌러 주세요. (샘플 데모에는 소리가 없어요)';
      el.className = 'hint';
      updateSpeedHint();
      return;
    }
    const st = cutStats();
    el.textContent = (a.on ? '자동 컷 켜짐 · ' : '분석 완료(켜면 적용) · ')
      + '무음 ' + st.count + '곳 · ' + st.removed.toFixed(2) + '초 제거 → 남는 길이 '
      + fmtSec1(st.kept) + ' (원본 ' + fmtSec1(st.span) + ')';
    el.className = 'hint' + (a.on ? ' ok' : '');
    updateSpeedHint();
  }

  // 모든 클립의 소리를 한 번에 분석해 클립별 무음 구간(c.acw)을 채운다
  function analyzeSilence() {
    const a = S.autocut;
    const targets = S.clips.filter(function (c) { return c.kind === 'video' && c.file; });
    if (!targets.length) {
      toast(S.clips.some(function (c) { return c.kind === 'video'; })
        ? '영상 소리를 아직 읽을 수 없어요. 잠시 후 다시 시도해 주세요'
        : '영상을 선택한 뒤 무음 분석을 눌러 주세요 (샘플 데모에는 소리가 없어요)');
      return Promise.resolve();
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { toast('이 브라우저는 무음 분석을 지원하지 않아요'); return Promise.resolve(); }
    toast('소리를 분석하는 중이에요… (클립 ' + targets.length + '개)');
    const ac = new AC();
    const hop = 0.02;
    return (async function () {
      let ok = 0;
      for (let i = 0; i < targets.length; i++) {
        const c = targets[i];
        try {
          const buf = await c.file.arrayBuffer();
          const ab = await ac.decodeAudioData(buf);
          const data = ab.getChannelData(0);
          const n = Math.max(1, Math.floor(hop * ab.sampleRate));
          const w = [];
          for (let k = 0; k + n <= data.length; k += n) {
            let sum = 0;
            for (let j = 0; j < n; j++) sum += data[k + j] * data[k + j];
            w.push(20 * Math.log10(Math.sqrt(sum / n) + 1e-8));
          }
          c.acw = w;
          ok++;
        } catch (e) {
          c.acw = [];
        }
      }
      a.analyzed = ok > 0;
      const cur = activeClip();
      a.windows = (cur && cur.acw) ? cur.acw : [];
      invalidateTimeline();
      updateAutoInfo();
      renderTimeline();
      dirty = true;
      try { ac.close(); } catch (e) { /* noop */ }
      const st = cutStats();
      if (ok) toast('무음 ' + st.count + '곳을 찾았어요 (' + st.removed.toFixed(1) + '초)');
      else toast('이 영상의 소리를 읽지 못했어요 (무음 트랙이거나 지원 밖 형식)');
      return ok;
    })();
  }

  function loadBgmFile(file) {
    if (!file) return;
    const g = ensureAudioGraph();
    if (!g) { toast('이 브라우저는 배경음악을 지원하지 않아요'); return; }
    file.arrayBuffer().then(function (buf) {
      return g.ctx.decodeAudioData(buf);
    }).then(function (ab) {
      bgmBuffer = ab;
      S.bgm.name = file.name;
      S.bgm.on = true;
      const box = $('input[data-bind="bgm.on"]');
      if (box) box.checked = true;
      const el = $('#bgmName');
      if (el) el.textContent = file.name + ' · ' + fmtSec1(ab.duration);
      applyAudioLevels();
      renderTimeline();
      toast('배경음악을 불러왔어요 (' + fmtSec1(ab.duration) + ')');
    }).catch(function () {
      toast('이 오디오 파일은 읽지 못했어요 (mp3·m4a·wav·ogg)');
    });
  }

  /* ---------------- 클립 목록 UI ---------------- */
  function renderClipUI() {
    const list = $('#clipList');
    const tag = $('#clipCountTag');
    if (tag) tag.textContent = S.clips.length + '개';
    if (!list) return;
    if (!S.clips.length) { list.innerHTML = '<p class="hint">클립이 없습니다. 영상을 추가해 주세요.</p>'; return; }
    let h = '';
    S.clips.forEach(function (c, i) {
      h += '<div class="clip-row' + (i === S.selClip ? ' on' : '') + '" data-ci="' + i + '">'
        + '<span class="num">' + (i + 1) + '</span>'
        + '<span class="nm">' + escHtml(c.name) + '</span>'
        + '<span class="du">' + fmtSec1(c.b - c.a) + '</span>'
        + '<button type="button" data-act="up" data-ci="' + i + '" aria-label="클립 ' + (i + 1) + ' 위로"' + (i === 0 ? ' disabled' : '') + '>↑</button>'
        + '<button type="button" data-act="down" data-ci="' + i + '" aria-label="클립 ' + (i + 1) + ' 아래로"' + (i === S.clips.length - 1 ? ' disabled' : '') + '>↓</button>'
        + '<button type="button" data-act="del" data-ci="' + i + '" class="del" aria-label="클립 ' + (i + 1) + ' 삭제">✕</button>'
        + '</div>';
    });
    list.innerHTML = h;
    renderClipVolUI();
  }

  function renderClipVolUI() {
    const box = $('#clipVolList');
    const tag = $('#clipAudioTag');
    if (tag) tag.textContent = S.clips.length + '개';
    if (!box) return;
    if (!S.clips.length) { box.innerHTML = '<p class="hint">클립이 없습니다.</p>'; return; }
    let h = '';
    S.clips.forEach(function (c, i) {
      const v = c.vol == null ? 100 : c.vol;
      h += '<div class="vol-row' + (i === S.selClip ? ' on' : '') + '">'
        + '<span class="nm">' + (i + 1) + '. ' + escHtml(shortName(c.name)) + '</span>'
        + '<input type="range" min="0" max="150" step="1" value="' + v + '" data-vol="' + i + '" aria-label="클립 ' + (i + 1) + ' 소리 크기">'
        + '<span class="out">' + (c.mute ? 'OFF' : v + '%') + '</span>'
        + '</div>';
    });
    box.innerHTML = h;
  }

  function selectClip(i) {
    setActive(i, { force: true });
    seekOut(clipOutStart(clamp(i, 0, S.clips.length - 1)) + 0.001);
    updateTrimUI();
    renderClipUI();
    renderTimeline();
    dirty = true;
  }

  function moveClip(i, dir) {
    const j = i + dir;
    if (i < 0 || i >= S.clips.length || j < 0 || j >= S.clips.length) return;
    const a = S.clips[i];
    S.clips[i] = S.clips[j];
    S.clips[j] = a;
    invalidateTimeline();
    playIdx = j;
    S.selClip = j;
    syncTrimState();
    afterClipsChanged();
    renderCutUI();
    toast('클립 순서를 바꿨어요');
  }

  function reverseClips() {
    if (S.clips.length < 2) { toast('클립이 2개 이상일 때 쓸 수 있어요'); return; }
    S.clips.reverse();
    invalidateTimeline();
    playIdx = 0;
    S.selClip = 0;
    syncTrimState();
    afterClipsChanged();
    renderCutUI();
    toast('클립 순서를 뒤집었어요');
  }

  function removeClip(i) {
    if (S.clips.length <= 1) {
      toast('클립이 하나뿐이에요. 다른 영상을 넣거나 샘플 데모로 바꿔 주세요');
      return;
    }
    const c = S.clips[i];
    if (!c) return;
    pauseAll();
    if (audioGraph && audioGraph.mediaSrc[c.id]) {
      const m = audioGraph.mediaSrc[c.id];
      try { m.node.disconnect(); m.gain.disconnect(); } catch (e) { /* noop */ }
      delete audioGraph.mediaSrc[c.id];
    }
    if (c.el) {
      c.el.removeAttribute('src');
      try { c.el.load(); } catch (e) { /* noop */ }
      try { c.el.remove(); } catch (e) { /* noop */ }
    }
    if (c.url) { try { URL.revokeObjectURL(c.url); } catch (e) { /* noop */ } }
    S.clips.splice(i, 1);
    invalidateTimeline();
    setActive(clamp(i, 0, S.clips.length - 1), { force: true });
    afterClipsChanged();
    renderCutUI();
    toast('클립을 지웠어요 · ' + S.clips.length + '개');
  }

  /* ---------------- bindings ---------------- */
  /* ============================================================
     네쇼프로젝트 (Naesho) — 4구간 레이아웃 · 코랩 TTS 컷 싱크 ·
     batch_tasks 생성기. 스마트폰 세로 화면에서도 한 손으로 쓰도록
     모든 조작은 큰 버튼/세그먼트로만 둔다.
     ============================================================ */
  const NS_PRESETS = {
    A: {
      name: 'A 만능 기본형', font: 'gmarket', bg: 'bar', bgAlpha: 0.70, hl: '#FFD400', motion: 'punch', cta: 'clip',
      note: 'A · G마켓 산스 Bold · 흰 글씨 + 70% 검정 바 · 고시인성 노랑 #FFD400 강조. 채널 첫 세팅, 리빙+뷰티 겸용.'
    },
    B: {
      name: 'B 강력 문제해결형', font: 'score', bg: 'bar', bgAlpha: 0.70, hl: '#FFD400', motion: 'punch', cta: 'clip',
      note: 'B · 에스코어 드림 7~8 · 70% 검정 바 + 결과 고시인성 노랑 / 경고 빨강. 주방·욕실·청소 비포/애프터.'
    },
    C: {
      name: 'C 뷰티·감성형', font: 'pretendard', bg: 'outline', bgAlpha: 0, hl: '#FFF380', motion: 'rise', cta: 'dm',
      note: 'C · 프리텐다드 Bold · 배경 없이 외곽선+그림자 · 연노랑·핑크·민트. 괄사·스킨케어·헤어.'
    },
    D: {
      name: 'D 큐레이션형', font: 'gmarket', bg: 'bar', bgAlpha: 0.70, hl: '#FFD400', motion: 'pop', cta: 'clip',
      note: 'D · G마켓 산스 Bold · 70% 검정 바 · 숫자·혜택 단어 고시인성 노랑. 수납·신박템 저장 유도.'
    },
    T1: {
      name: 'T1 여행 감성', font: 'pretendard', bg: 'soft', bgAlpha: 0.45, hl: '#FFF380', motion: 'none', cta: 'none',
      note: 'T1 · 프리텐다드 Bold · 45% 얇은 검정 판(모서리 15%) · 흰색/연노랑 · 모션 없음. 호캉스·휴양지·카페.'
    },
    T2: {
      name: 'T2 여행 가성비', font: 'gmarket', bg: 'soft', bgAlpha: 0.45, hl: '#FF9500', motion: 'none', cta: 'none',
      note: 'T2 · G마켓 산스 Bold · T1과 같은 판 · 주황/형광 노랑 강조. 액티비티·특가·패스.'
    }
  };
  const NS_MOTIONS = [['none', '없음'], ['punch', '펀치'], ['pop', '팝'], ['rise', '라이즈'], ['colorfill', '컬러필']];
  const NS_FONT_LABEL = { gmarket: 'G마켓 산스', score: '에스코어 드림', pretendard: '프리텐다드', nanumneo: '나눔스퀘어 네오' };
  // 강조색 — 맨 앞이 기본값. #FFD400은 밝은 실내·야외 배경에서도 살아남는 고시인성 노랑(피드백 반영).
  const NS_HL = ['#FFD400', '#FFF000', '#FF3B30', '#FFF380', '#00E5FF', '#FF9500', '#FFFFFF'];
  const NS_SUB_BASE = 0.052;   // 하단 자막 기본 크기(H 대비) — 기존 0.040의 1.3배
  // 고정 성우 4종 — 배속은 2026-12-03 사용자 확정값(beauty 0.92 / living 1.02 / jian 1.02 / haeun 0.95)
  const NS_VOICES = {
    beauty: { label: '뷰티', cat: '뷰티', speed: 0.92, desc: '쇼핑 · 뷰티·스킨케어·메이크업' },
    living: { label: '리빙', cat: '리빙', speed: 1.02, desc: '쇼핑 · 리빙·주방·생활용품·가전' },
    jian: { label: '여행감성', cat: '여행숙소', speed: 1.02, desc: '여행 · 감성 숙소·풀빌라·호캉스' },
    haeun: { label: '여행특가', cat: '여행특가', speed: 0.95, desc: '여행 · 특가 항공·투어패스·여행용품' }
  };
  const NS_COLAB = 'https://colab.research.google.com/drive/1e3tLSL_EFsAtVDjvPJ7zcTg36_blS2PB';
  const naeshoTTS = Object.create(null);   // clip.id -> { name, dur, buffer }
  let nsTtsNodes = [];
  let nsTtsScheduled = 0;
  let nsBatchCode = '';
  let nsVoice = 'living';

  function nsNow() { return S.naesho; }
  function nsPresetDef(id) { return NS_PRESETS[id] || NS_PRESETS.A; }
  function nsFontStack() { const n = nsNow(); return FONTS[(n && n.font) || 'sans'] || FONTS.sans; }
  function nsEmph() {
    const n = nsNow();
    return String((n && n.emphasis) || '').split(/[,·\/]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function nsSubForClip(c) {
    const n = nsNow();
    const per = c && n.subPerClip ? n.subPerClip[c.id] : '';
    return (per && String(per).trim()) ? String(per) : String(n.sub || '');
  }
  function nsActiveSub(t) { return nsSubForClip(clipAt(clipIndexAtOut(t))); }

  /* ---------- 텍스트 측정·그리기 (강조어 색 분리) ---------- */
  function nsSetFont(ctx, fs, weight) {
    ctx.font = (weight || 900) + ' ' + Math.max(6, fs).toFixed(2) + 'px ' + nsFontStack();
  }
  function nsMeasure(ctx, text, fs, weight) {
    ctx.save();
    nsSetFont(ctx, fs, weight);
    const w = ctx.measureText(String(text)).width;
    ctx.restore();
    return w;
  }
  function nsFit(ctx, text, base, maxW, weight, min) {
    let fs = base, guard = 0;
    const floor = min || base * 0.42;
    while (fs > floor && nsMeasure(ctx, text, fs, weight) > maxW && guard++ < 90) fs *= 0.965;
    fs = Math.max(floor, fs);
    // 최소 크기에서도 폭을 넘으면(20자 이상 긴 줄) 마지막으로 폭에 정확히 맞춘다.
    // 9:16 화면 좌우 안전영역(W*0.80)을 절대 넘기지 않게 하는 하드 가드.
    const w = nsMeasure(ctx, text, fs, weight);
    if (w > maxW && w > 0) fs = Math.max(6, fs * (maxW / w) * 0.995);
    return fs;
  }
  // 강조어가 걸린 글자 위치를 표시한다(한 문장에 여러 번 나와도 모두)
  function nsMarkMap(text, emps) {
    const chars = Array.from(String(text));
    const mark = new Array(chars.length).fill(false);
    if (!emps || !emps.length) return mark;
    emps.forEach(function (e) {
      const key = Array.from(String(e));
      if (!key.length) return;
      for (let i = 0; i + key.length <= chars.length; i++) {
        let hit = true;
        for (let j = 0; j < key.length; j++) {
          if (chars[i + j].toLowerCase() !== key[j].toLowerCase()) { hit = false; break; }
        }
        if (hit) for (let j = 0; j < key.length; j++) mark[i + j] = true;
      }
    });
    return mark;
  }
  // 글자 단위로 그려 강조어만 색을 바꾼다. cx 기준 정렬, cy 는 세로 중심.
  function nsPaintText(ctx, text, cx, cy, fs, o) {
    o = o || {};
    const weight = o.weight || 900;
    const color = o.color || '#ffffff';
    const hl = o.hl || null;
    const mark = nsMarkMap(text, o.emph || []);
    const chars = Array.from(String(text));
    ctx.save();
    nsSetFont(ctx, fs, weight);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    let total = 0;
    widths.forEach(function (w) { total += w; });
    let x = o.align === 'left' ? cx : cx - total / 2;
    if (o.stroke) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.strokeColor || 'rgba(0,0,0,.9)';
      ctx.lineWidth = o.strokeWidth || fs * 0.16;
    }
    if (o.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = fs * 0.22;
      ctx.shadowOffsetY = fs * 0.06;
    }
    let i = 0;
    while (i < chars.length) {
      const m = mark[i];
      let j = i, s = '';
      while (j < chars.length && mark[j] === m) { s += chars[j]; j++; }
      let w = 0;
      for (let k = i; k < j; k++) w += widths[k];
      if (o.stroke) {
        ctx.strokeStyle = o.strokeColor || 'rgba(0,0,0,.9)';
        ctx.strokeText(s, x, cy);
      }
      ctx.fillStyle = (m && hl) ? hl : color;
      ctx.fillText(s, x, cy);
      x += w;
      i = j;
    }
    ctx.restore();
    return total;
  }

  /* ---------- 프리셋 · 레이아웃 ---------- */
  function nsApplyPreset(id, silent) {
    const p = NS_PRESETS[id];
    if (!p) return false;
    const n = nsNow();
    n.preset = id;
    n.on = true;
    n.font = p.font;
    n.bg = p.bg;
    n.bgAlpha = p.bgAlpha;
    n.hl = p.hl;
    n.hlColor = p.hl;
    n.motion = p.motion;
    n.cta = p.cta;
    n.subColor = '#ffffff';
    if (id === 'T1' || id === 'T2') n.stage = 'full';
    wfLoad(wfKeysFor(n.font));   // 프리셋 폰트 파일을 미리 받아 두고, 도착 후 그린다
    syncUI();
    nsRenderAll();
    dirty = true;
    if (!silent) toast('네쇼 프리셋 · ' + p.name);
    return true;
  }

  // 네쇼 폰트 직접 고르기 — 파일을 먼저 받고(캔버스는 그동안 마지막 프레임 유지) 도착하면 그린다
  function nsPickFont(key) {
    if (!WEBFONT[key]) return;
    nsNow().font = key;
    syncUI();
    nsRenderAll();
    wfLoad([key]);
    dirty = true;
    toast('네쇼 폰트 · ' + (NS_FONT_LABEL[key] || key));
  }

  // 네쇼 4구간: 상단 훅 15~22% · 중앙 시연 25~65% · 하단 자막 68~75% · 최하단 76~100%
  function nsStageRect(W, H) {
    const n = nsNow();
    const st = (n && n.stage) || 'full';
    if (st === 'band') return { x: W * 0.03, y: H * 0.25, w: W * 0.94, h: H * 0.40, fit: 'cover', radius: W * 0.028 };
    if (st === 'frame') {
      const w = W * 0.92, h = w * 0.62;
      return { x: (W - w) / 2, y: H * 0.45 - h / 2, w: w, h: h, fit: 'cover', radius: W * 0.03 };
    }
    return { x: 0, y: 0, w: W, h: H, fit: 'cover', radius: 0 };
  }

  function nsBoxedLine(ctx, text, cx, cy, fs, o) {
    o = o || {};
    const n = nsNow();
    const padX = fs * 0.40, boxH = fs * 1.52;
    const w = nsMeasure(ctx, text, fs, o.weight || 900);
    if (n.bg === 'bar' || n.bg === 'soft' || n.bg === 'box') {
      // 배경 박스 기본 불투명도 70% — 밝은 야외 배경(유리 반사)에서도 글자가 살아나게
      const alpha = n.bgAlpha == null ? (n.bg === 'soft' ? 0.45 : 0.70) : n.bgAlpha;
      const rad = n.bg === 'soft' ? boxH * 0.15 : boxH * 0.10;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,' + Number(alpha).toFixed(2) + ')';
      rr(ctx, cx - w / 2 - padX, cy - boxH / 2, w + padX * 2, boxH, rad);
      ctx.fill();
      ctx.restore();
    }
    return nsPaintText(ctx, text, cx, cy, fs, {
      weight: o.weight || 900,
      color: o.color || '#ffffff',
      hl: o.hl || n.hlColor,
      emph: o.emph || nsEmthSafe(),
      stroke: n.bg === 'outline',
      strokeColor: 'rgba(0,0,0,.88)',
      strokeWidth: fs * 0.16,
      shadow: n.bg === 'outline'
    });
  }
  function nsEmthSafe() { try { return nsEmph(); } catch (e) { return []; } }

  function nsDrawHook(ctx, W, H) {
    const n = nsNow();
    if (!n.hookOn) return;
    const lines = [n.hook1, n.hook2].map(function (s) { return String(s || '').trim(); }).filter(Boolean);
    if (!lines.length) return;
    const maxW = W * 0.86;
    const base = H * 0.0335 * (Number(n.size || 100) / 100);
    const ys = lines.length >= 2 ? [0.156, 0.202] : [0.178];
    for (let i = 0; i < Math.min(2, lines.length); i++) {
      const fs = nsFit(ctx, lines[i], base, maxW, 900, base * 0.55);
      nsBoxedLine(ctx, lines[i], W / 2, H * ys[i], fs, { weight: 900 });
    }
  }

  function nsSubLocal(t) {
    const i = clipIndexAtOut(t);
    return Math.max(0, t - clipOutStart(i));
  }

  function nsDrawSub(ctx, W, H, t) {
    const n = nsNow();
    if (!n.subOn) return;
    const text = nsActiveSub(t).trim();
    if (!text) return;
    const boxMaxW = W * 0.86;
    // 하단 자막 기본 크기 — 피드백 반영으로 기존(H*0.040)의 1.3배. 굵은 폰트(900) 고정.
    const base = H * NS_SUB_BASE * (Number(n.size || 100) / 100);
    // 박스 좌우 패딩(0.8×fs)까지 더해도 화면 폭 86%를 넘지 않게 글자 폭을 두 번에 나눠 맞춘다.
    let fs = nsFit(ctx, text, base, boxMaxW, 900, base * 0.55);
    fs = nsFit(ctx, text, base, Math.max(W * 0.42, boxMaxW - fs * 0.80), 900, base * 0.55);
    const cx = W / 2;
    // 안전영역: 박스 아래끝이 76%(클립 UI·쇼핑태그 자리)를 넘지 않게 위로 올린다.
    const boxH = fs * 1.52;
    let cy = Math.min(H * 0.715, H * 0.756 - boxH / 2);
    cy = Math.max(H * 0.685, cy);
    // 모션은 재생·내보내기 중에만 움직인다. 멈춰 있을 때는 자리 잡힌 모습으로 보여 준다.
    const local = (playing || exp) ? nsSubLocal(t) : 9;
    const m = n.motion || 'none';
    let scale = 1, dy = 0, alpha = 1, fill = 1;
    if (m === 'punch' && local < 0.24) {
      const u = Math.min(1, local / 0.24);
      scale = 1 + 0.14 * (1 - (1 - Math.pow(1 - u, 3)));
    } else if (m === 'pop' && local < 0.40) {
      const u = Math.min(1, local / 0.40);
      scale = 0.70 + 0.30 * (1 - Math.pow(1 - Math.min(1, u / 0.6), 3));
      if (u > 0.6) scale = 1 + 0.06 * Math.sin(((u - 0.6) / 0.4) * Math.PI);
    } else if (m === 'rise' && local < 0.34) {
      const u = Math.min(1, local / 0.34);
      const e = 1 - Math.pow(1 - u, 3);
      dy = (1 - e) * H * 0.045;
      alpha = 0.15 + 0.85 * e;
    } else if (m === 'colorfill') {
      fill = Math.min(1, local / 0.75);
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (scale !== 1) {
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    }
    ctx.translate(0, dy);
    // 하단 자막에서도 핵심 단어만 강조색(기본 #FFD400)으로 — 끄고 싶으면 '하단 키워드 강조' 스위치
    nsBoxedLine(ctx, text, cx, cy, fs, {
      weight: 900, color: n.subColor || '#ffffff',
      emph: n.subHl === false ? [] : nsEmph()
    });
    if (m === 'colorfill' && fill > 0.001) {
      // 왼쪽부터 강조색으로 덧칠한다(자막의 핵심어가 차오르는 느낌)
      const w = nsMeasure(ctx, text, fs, 900);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - w / 2 - fs, cy - fs, (w + fs * 2) * fill, fs * 2);
      ctx.clip();
      ctx.fillStyle = n.hlColor || '#FFF000';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      nsSetFont(ctx, fs, 900);
      ctx.fillText(text, cx, cy);
      ctx.restore();
    }
    ctx.restore();
  }

  function nsDrawCta(ctx, W, H, t) {
    const n = nsNow();
    const kind = n.cta || 'none';
    if (kind === 'none') return;
    if (n.ctaLast2) {
      const total = Math.max(0.1, totalOut());
      if (t < total - 2) return;
    }
    const custom = String(n.ctaText || '').trim();
    const text = custom || (kind === 'dm' ? '💬 프로필 DM 주문' : '👇 아래 클립에서 확인');
    const fs = nsFit(ctx, text, H * 0.030, W * 0.78, 800, H * 0.02);
    const w = nsMeasure(ctx, text, fs, 800);
    const padX = fs * 0.62, h = fs * 2.05;
    const cx = W / 2, cy = H * 0.865;
    ctx.save();
    ctx.fillStyle = kind === 'dm' ? 'rgba(255,61,110,.94)' : 'rgba(255,240,0,.95)';
    rr(ctx, cx - w / 2 - padX, cy - h / 2, w + padX * 2, h, h / 2);
    ctx.fill();
    ctx.fillStyle = kind === 'dm' ? '#ffffff' : '#111111';
    nsSetFont(ctx, fs, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }

  function nsDrawGuide(ctx, W, H) {
    const bands = [
      [0.15, 0.22, '상단 훅 2줄'],
      [0.25, 0.65, '중앙 시연'],
      [0.68, 0.75, '하단 자막'],
      [0.76, 1.00, '클립 UI·CTA 회피']
    ];
    ctx.save();
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.setLineDash([W * 0.02, W * 0.014]);
    bands.forEach(function (b, i) {
      const y0 = H * b[0], y1 = H * b[1];
      ctx.fillStyle = i === 3 ? 'rgba(255,61,110,.10)' : 'rgba(0,229,255,.08)';
      ctx.fillRect(0, y0, W, y1 - y0);
      ctx.strokeStyle = 'rgba(0,229,255,.85)';
      ctx.strokeRect(0, y0, W, y1 - y0);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(190,244,255,.95)';
      nsSetFont(ctx, Math.max(9, W * 0.022), 800);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(b[2] + ' ' + Math.round(b[0] * 100) + '~' + Math.round(b[1] * 100) + '%', W * 0.02, y0 + H * 0.006);
      ctx.setLineDash([W * 0.02, W * 0.014]);
    });
    ctx.restore();
  }

  function nsDraw(ctx, W, H, t) {
    nsDrawHook(ctx, W, H);
    nsDrawSub(ctx, W, H, t);
    nsDrawCta(ctx, W, H, t);
    if (nsNow().guide) nsDrawGuide(ctx, W, H);
  }

  /* ---------- 코랩 TTS: 파일 → 길이 읽기 → 컷 길이 자동 맞춤 ---------- */
  async function nsProbeAudio(file) {
    return new Promise(function (resolve) {
      let url = '';
      try { url = URL.createObjectURL(file); } catch (e) { return resolve(0); }
      const a = document.createElement('audio');
      a.preload = 'metadata';
      let done = false;
      const fin = function (v) {
        if (done) return;
        done = true;
        try { URL.revokeObjectURL(url); } catch (e) { /* noop */ }
        resolve(v || 0);
      };
      a.addEventListener('loadedmetadata', function () { fin(isFinite(a.duration) ? a.duration : 0); });
      a.addEventListener('error', function () { fin(0); });
      setTimeout(function () { fin(isFinite(a.duration) ? a.duration : 0); }, 6000);
      a.src = url;
    });
  }

  async function nsAttachTts(clipId, file) {
    if (!file) return;
    const g = ensureAudioGraph();
    let buffer = null;
    if (g) {
      try { await g.ctx.resume(); } catch (e) { /* noop */ }
      try {
        const ab = await file.arrayBuffer();
        buffer = await new Promise(function (res, rej) {
          try { g.ctx.decodeAudioData(ab.slice(0), res, rej); } catch (e) { rej(e); }
        });
      } catch (e) { buffer = null; }
    }
    let dur = buffer ? buffer.duration : 0;
    if (!dur) dur = await nsProbeAudio(file);
    if (!dur) {
      toast('이 음성 파일을 읽지 못했어요. 코랩에서 받은 WAV/MP3인지 확인해 주세요.');
      return;
    }
    naeshoTTS[clipId] = { name: file.name, dur: dur, buffer: buffer };
    nsFitClipToAudio(clipId, true);
    nsRenderClips();
    dirty = true;
    const c = S.clips.find(function (x) { return x.id === clipId; });
    const out = c ? Math.max(0, c.b - c.a) / Math.max(0.25, S.speed) : dur;
    if (out + 0.06 < dur) toast('음성 ' + fmtSec1(dur) + ' · 영상이 짧아 뒤 ' + fmtSec1(dur - out) + '이 잘려요');
    else toast('음성 ' + fmtSec1(dur) + ' · 컷 길이를 음성에 맞췄어요');
    if (!buffer) toast('길이만 읽었어요 · 이 브라우저에서는 내보낼 때 소리가 빠집니다');
  }

  function nsFitClipToAudio(clipId, silent) {
    const t = naeshoTTS[clipId];
    const c = S.clips.find(function (x) { return x.id === clipId; });
    if (!t || !c) return;
    const spd = Math.max(0.25, S.speed || 1);
    const want = t.dur * spd;             // 출력(실시간) 길이가 음성 길이와 같아지도록
    let end = c.a + want;
    const srcDur = (isFinite(c.dur) && c.dur > 0) ? c.dur : 0;
    if (srcDur) end = Math.min(end, srcDur);
    end = Math.max(c.a + 0.4, end);
    if (srcDur) end = Math.min(end, srcDur);
    c.b = end;
    invalidateTimeline();
    syncTrimState();
    updateTrimUI();
    renderTimeline();
    updateSpeedHint();
    updateAutoInfo();
    updateSrcInfo(sourceSummary());
    dirty = true;
    if (!silent) toast('컷 길이를 음성에 맞췄어요 · ' + fmtSec1(Math.max(0, c.b - c.a) / spd));
  }

  function nsStopTts() {
    nsTtsNodes.forEach(function (n) {
      try { n.onended = null; n.stop(); } catch (e) { /* noop */ }
      try { n.disconnect(); } catch (e) { /* noop */ }
    });
    nsTtsNodes = [];
  }

  // 재생·내보내기 시작 시각(t0, 오디오 시계)과 출력 위치(outOffset)에 맞춰 컷별 음성을 건다.
  function nsScheduleTts(g, t0, outOffset) {
    nsStopTts();
    if (!g || !g.ttsGain) return 0;
    const T = timeline();
    let count = 0;
    S.clips.forEach(function (c, i) {
      const tts = naeshoTTS[c.id];
      if (!tts || !tts.buffer) return;
      const start = T.cum[i] || 0;
      const end = (i + 1 < T.cum.length) ? T.cum[i + 1] : T.total;
      if (end <= outOffset + 0.01) return;
      let when = 0, offset = 0;
      if (start >= outOffset) { when = t0 + (start - outOffset); offset = 0; }
      else { when = t0; offset = Math.max(0, outOffset - start); }
      if (offset >= tts.dur - 0.03) return;
      const room = Math.max(0.02, Math.min(tts.dur - offset, end - Math.max(start, outOffset)));
      try {
        const src = g.ctx.createBufferSource();
        src.buffer = tts.buffer;
        src.connect(g.ttsGain);
        src.start(when, offset, room);
        src.onended = function () {
          const k = nsTtsNodes.indexOf(src);
          if (k >= 0) nsTtsNodes.splice(k, 1);
        };
        nsTtsNodes.push(src);
        nsTtsScheduled++;
        count++;
      } catch (e) { /* noop */ }
    });
    return count;
  }
  function nsTtsDebug() { return { live: nsTtsNodes.length, total: nsTtsScheduled }; }

  /* ---------- 패널 그리기 ---------- */
  function nsRenderClips() {
    const box = $('#nsClipList');
    if (!box) return;
    const T = timeline();
    if (!S.clips.length) {
      box.innerHTML = '<p class="hint">영상을 먼저 불러오면 컷마다 음성을 붙일 수 있어요.</p>';
      return;
    }
    box.innerHTML = '';
    S.clips.forEach(function (c, i) {
      const tts = naeshoTTS[c.id];
      const outSec = T.items[i] ? T.items[i].dur : Math.max(0, c.b - c.a);
      const row = document.createElement('div');
      row.className = 'ns-clip' + (i === S.selClip ? ' on' : '');
      row.dataset.clip = String(c.id);
      const name = escHtml(c.name || ('클립 ' + (i + 1)));
      const sub = escHtml(nsSubForClip(c));
      const ttsState = tts
        ? '<div class="ns-file-state' + (tts.dur - outSec > 0.06 ? ' warn' : '') + '">🎙 ' + escHtml(tts.name) + ' · ' + fmtSec1(tts.dur)
          + (tts.dur - outSec > 0.06 ? ' · 영상보다 ' + fmtSec1(tts.dur - outSec) + ' 김' : ' · 컷과 일치') + '</div>'
        : '<div class="ns-file-state" style="color:#8b98b0">🎙 음성 없음</div>';
      row.innerHTML =
        '<div class="ns-clip-head">' +
          '<button class="ns-clip-no" data-act="sel" aria-label="' + (i + 1) + '번 컷 편집">' + (i + 1) + '</button>' +
          '<div class="ns-clip-meta"><b>' + name + '</b><span>컷 ' + fmtSec1(outSec) + ' · 음성 ' + (tts ? fmtSec1(tts.dur) : '—') + '</span></div>' +
          (tts ? '<button class="mini-btn" data-act="clear" aria-label="음성 지우기">✕</button>' : '') +
        '</div>' +
        '<input class="ns-clip-sub" type="text" data-act="sub" maxlength="60" placeholder="이 컷 자막 (비우면 공통 자막)" value="' + sub + '">' +
        '<div class="btn-row">' +
          '<label class="btn ghost sm file-btn">🎙 음성 붙이기<input type="file" accept="audio/*,.wav,.mp3,.m4a" data-act="tts"></label>' +
          '<button class="btn ghost sm" data-act="fit"' + (tts ? '' : ' disabled') + '>음성 길이에 맞추기</button>' +
        '</div>' + ttsState;
      box.appendChild(row);
    });
  }

  function nsRenderAll() {
    const n = nsNow();
    $$('#nsPresets [data-ns-preset]').forEach(function (b) { b.classList.toggle('on', b.dataset.nsPreset === n.preset); });
    const note = $('#nsPresetNote');
    if (note) note.textContent = nsPresetDef(n.preset).note;
    $$('#nsMotion [data-v]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === n.motion); });
    $$('#nsCta [data-v]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === (n.cta || 'none')); });
    $$('#nsStage [data-v]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === (n.stage || 'full')); });
    $$('#nsFontSeg [data-v]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === (n.font || 'sans')); });
    const fontTag = $('#nsFontTag');
    if (fontTag) fontTag.textContent = NS_FONT_LABEL[n.font] || '기본 고딕';
    $$('#nsHl [data-v]').forEach(function (b) { b.classList.toggle('on', String(b.dataset.v).toLowerCase() === String(n.hlColor || '').toLowerCase()); });
    $$('#nsVoice [data-v]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === nsVoice); });
    const badge = $('#nsStateTag');
    if (badge) { badge.textContent = n.on ? '켜짐' : '꺼짐'; badge.className = 'ns-tag' + (n.on ? ' on' : ''); }
    const body = $('#nsBody');
    if (body) body.classList.toggle('ns-off', !n.on);
    nsRenderClips();
  }

  /* ---------- 숫자·영문 한글 음차 (코랩 Ming-3.0-tts 규칙) ---------- */
  const NS_SINO = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  function nsKorInt(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    if (!n) return '영';
    const U = ['', '십', '백', '천'];
    const BIG = ['', '만', '억', '조'];
    let out = '', group = 0;
    while (n > 0 && group < BIG.length) {
      const part = n % 10000;
      if (part) {
        let s = '', p = part;
        for (let i = 3; i >= 0; i--) {
          const pw = Math.pow(10, i);
          const d = Math.floor(p / pw);
          p = p % pw;
          if (d) s += (d === 1 && i > 0 ? '' : NS_SINO[d]) + U[i];
        }
        out = s + BIG[group] + out;
      }
      n = Math.floor(n / 10000);
      group++;
    }
    return out;
  }
  function nsKorNum(str) {
    const parts = String(str).split('.');
    let out = nsKorInt(parts[0]);
    if (parts[1]) {
      out += '점';
      Array.from(parts[1]).forEach(function (d) { out += NS_SINO[Number(d)] || d; });
    }
    return out;
  }
  function nsHangulize(text) {
    let s = String(text || '');
    s = s.replace(/1\s*\+\s*1/g, '원플러스원');
    s = s.replace(/(\d+)\s*만\s*원/g, function (m, n) { return ' ' + nsKorInt(n) + '만 원'; });
    s = s.replace(/(\d+)\s*천\s*원/g, function (m, n) { return ' ' + nsKorInt(n) + '천 원'; });
    s = s.replace(/(\d+(?:\.\d+)?)\s*%/g, function (m, n) { return ' ' + nsKorNum(n) + ' 퍼센트'; });
    const units = [
      [/(\d+(?:\.\d+)?)\s*(?:ml|mL|ML)\b/g, ' 미리'],
      [/(\d+(?:\.\d+)?)\s*(?:kg|KG)\b/g, ' 킬로그램'],
      [/(\d+(?:\.\d+)?)\s*(?:cm|CM)\b/g, ' 센티미터'],
      [/(\d+(?:\.\d+)?)\s*(?:mm|MM)\b/g, ' 밀리미터'],
      [/(\d+(?:\.\d+)?)\s*(?:g|G)\b/g, ' 그램'],
      [/(\d+(?:\.\d+)?)\s*(?:L|l)\b/g, ' 리터']
    ];
    units.forEach(function (u) {
      s = s.replace(u[0], function (m, n) { return ' ' + nsKorNum(n) + u[1]; });
    });
    // 한글 단위(초·분·개·원 …)는 숫자와 떨어뜨려 적어야 TTS 가 또박또박 읽는다
    const counters = ['시간', '개월', '인분', '세트', '가지', '명', '장', '팩', '병', '박', '년', '월', '일', '주', '초', '분', '개', '원', '위', '회'];
    const cre = new RegExp('(\\d+(?:\\.\\d+)?)\\s*(' + counters.join('|') + ')', 'g');
    s = s.replace(cre, function (m, n, u) { return ' ' + nsKorNum(n) + ' ' + u; });
    s = s.replace(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?/g, function (m) { return nsKorNum(String(m).replace(/,/g, '')); });
    return s.replace(/\s{2,}/g, ' ').trim();
  }
  function nsIssues(text) {
    const nums = String(text || '').match(/\d+(?:[.,]\d+)?/g) || [];
    const words = String(text || '').match(/[A-Za-z]+/g) || [];
    return { nums: Array.from(new Set(nums)), words: Array.from(new Set(words)) };
  }

  /* ---------- batch_tasks 생성기 ---------- */
  function nsSentenceCount(text) {
    const s = String(text || '').trim();
    if (!s) return 0;
    const lines = s.split(/\n+/).filter(function (x) { return x.trim(); });
    const flat = s.replace(/\s*\n\s*/g, ' ');
    const chunks = flat.replace(/([.!?~])\s+/g, '$1\u0001').split('\u0001').filter(function (x) { return x.trim(); });
    return Math.max(lines.length, chunks.length);
  }
  function nsBuildBatch(voice, product, script) {
    const v = NS_VOICES[voice] ? voice : 'living';
    const cat = NS_VOICES[v].cat;
    const name = String(product || '').replace(/["\\]/g, '').trim() || '상품';
    const body = String(script || '').replace(/\s+/g, ' ').replace(/["\\]/g, '').trim();
    const key = cat + '_' + v + '_' + name;
    const speedNote = '# 성우 배속 기준: beauty 0.92 / living 1.02 / jian 1.02 / haeun 0.95';
    return speedNote + '\nbatch_tasks = [\n    (\n        "' + key + '",\n        "' + v + '",\n        "' + body + '",\n    ),\n]';
  }

  async function nsCopy(text, btn) {
    if (!text) { toast('먼저 batch_tasks를 만들어 주세요'); return false; }
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
    }
    toast(ok ? '복사했어요 · 코랩 [셀 2]에 붙여넣으세요' : '복사가 막혔어요 · 코드를 길게 눌러 복사해 주세요');
    if (ok && btn) {
      const old = btn.textContent;
      btn.textContent = '✓ 복사됨';
      setTimeout(function () { btn.textContent = old; }, 1400);
    }
    return ok;
  }

  function nsGenerate() {
    const scr = $('#nsScript');
    const prod = $('#nsProduct');
    const out = $('#nsCode');
    const warn = $('#nsWarn');
    if (!scr || !out) return '';
    const script = scr.value.trim();
    const lines = script.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    const nSent = nsSentenceCount(script);
    nsBatchCode = nsBuildBatch(nsVoice, prod ? prod.value : '', script);
    out.textContent = nsBatchCode;
    const iss = nsIssues(script);
    const msgs = [];
    if (!script) msgs.push('대본이 비어 있어요. 4문장을 적어 주세요.');
    else if (nSent !== 4) msgs.push('4문장 구조로 맞춰 주세요 (지금 ' + nSent + '문장). 후킹 → 수치 해결 → 지인 추천 → CTA.');
    if (script && (script.length < 120 || script.length > 230)) msgs.push('글자 수 ' + script.length + '자 — 15~25초 분량은 공백 포함 160~210자예요.');
    if (iss.nums.length) msgs.push('숫자가 남아 있어요: <b>' + escHtml(iss.nums.join(', ')) + '</b> — 한글 음차로 바꿔야 발음이 안 뭉개져요.');
    if (iss.words.length) msgs.push('영문이 남아 있어요: <b>' + escHtml(iss.words.join(', ')) + '</b> — 소리나는 대로 적어 주세요.');
    if (!/[~?？!！]$/.test(script) && script) msgs.push('끝음은 마침표 대신 <b>~해요~ / ~보세요~ / ~서두르세요~</b>로 부드럽게 닫아 주세요.');
    if (warn) {
      warn.innerHTML = msgs.length
        ? msgs.map(function (m) { return '· ' + m; }).join('<br>')
        : '✓ 4문장 · 숫자·영문 없음 · 코랩 [셀 2]에 그대로 붙여넣으면 됩니다.';
      warn.className = 'ns-warn' + (msgs.length ? '' : ' ok');
    }
    return nsBatchCode;
  }

  function nsInit() {
    const onSw = $('#panel-naesho .sw[data-bind="naesho.on"]');
    if (onSw) onSw.addEventListener('change', function () { nsRenderAll(); });
    // 프리셋
    $$('#nsPresets [data-ns-preset]').forEach(function (b) {
      b.addEventListener('click', function () { nsApplyPreset(b.dataset.nsPreset); });
    });
    // 모션·CTA·배치·폰트·강조색
    $$('#nsMotion [data-v]').forEach(function (b) {
      b.addEventListener('click', function () { nsNow().motion = b.dataset.v; nsRenderAll(); dirty = true; });
    });
    $$('#nsCta [data-v]').forEach(function (b) {
      b.addEventListener('click', function () { nsNow().cta = b.dataset.v; nsRenderAll(); dirty = true; });
    });
    $$('#nsStage [data-v]').forEach(function (b) {
      b.addEventListener('click', function () { nsNow().stage = b.dataset.v; nsRenderAll(); dirty = true; });
    });
    $$('#nsFontSeg [data-v]').forEach(function (b) {
      b.addEventListener('click', function () { nsPickFont(b.dataset.v); });
    });
    $$('#nsHl [data-v]').forEach(function (b) {
      b.addEventListener('click', function () {
        nsNow().hlColor = b.dataset.v;
        const picker = $('#nsHlPick');
        if (picker) picker.value = b.dataset.v;
        nsRenderAll();
        dirty = true;
      });
    });
    const hlPick = $('#nsHlPick');
    if (hlPick) {
      hlPick.addEventListener('input', function () { nsNow().hlColor = hlPick.value; nsRenderAll(); dirty = true; });
    }

    // 컷별 자막 · 음성
    const list = $('#nsClipList');
    if (list) {
      list.addEventListener('click', function (e) {
        const row = e.target.closest('.ns-clip');
        if (!row) return;
        const id = Number(row.dataset.clip);
        const idx = S.clips.findIndex(function (c) { return c.id === id; });
        if (idx < 0) return;
        const act = e.target.closest('[data-act]');
        const kind = act ? act.dataset.act : '';
        if (kind === 'sel') { setActive(idx); nsRenderAll(); seekOut(clipOutStart(idx)); return; }
        if (kind === 'fit') { nsFitClipToAudio(id); nsRenderClips(); return; }
        if (kind === 'clear') {
          delete naeshoTTS[id];
          nsRenderClips();
          dirty = true;
          toast('이 컷 음성을 지웠어요');
          return;
        }
        if (!kind) { setActive(idx); nsRenderAll(); }
      });
      list.addEventListener('change', function (e) {
        const row = e.target.closest('.ns-clip');
        if (!row) return;
        const id = Number(row.dataset.clip);
        if (e.target.matches('input[type=file][data-act=tts]')) {
          const f = e.target.files && e.target.files[0];
          e.target.value = '';
          if (f) nsAttachTts(id, f);
          return;
        }
        if (e.target.matches('input[data-act=sub]')) {
          const n = nsNow();
          if (!n.subPerClip) n.subPerClip = {};
          const v = e.target.value.trim();
          if (v) n.subPerClip[id] = e.target.value;
          else delete n.subPerClip[id];
          dirty = true;
        }
      });
      list.addEventListener('input', function (e) {
        if (!e.target.matches('input[data-act=sub]')) return;
        const row = e.target.closest('.ns-clip');
        if (!row) return;
        const id = Number(row.dataset.clip);
        const n = nsNow();
        if (!n.subPerClip) n.subPerClip = {};
        const v = e.target.value.trim();
        if (v) n.subPerClip[id] = e.target.value;
        else delete n.subPerClip[id];
        dirty = true;
      });
    }

    // 전체 음성 길이에 맞추기
    const addClip = $('#nsAddClip');
    if (addClip) {
      addClip.addEventListener('change', function () {
        const files = Array.from(addClip.files || []);
        addClip.value = '';
        if (files.length) addFiles(files);
      });
    }
    const fitAll = $('#nsFitAll');
    if (fitAll) {
      fitAll.addEventListener('click', function () {
        const ids = Object.keys(naeshoTTS);
        if (!ids.length) { toast('붙인 음성이 없어요'); return; }
        ids.forEach(function (k) { nsFitClipToAudio(Number(k), true); });
        nsRenderClips();
        toast(ids.length + '개 컷 길이를 음성에 맞췄어요');
      });
    }

    // batch_tasks 생성기
    $$('#nsVoice [data-v]').forEach(function (b) {
      b.addEventListener('click', function () {
        nsVoice = b.dataset.v;
        nsRenderAll();
        const d = $('#nsVoiceDesc');
        if (d) d.textContent = NS_VOICES[nsVoice].desc + ' · 권장 배속 ' + NS_VOICES[nsVoice].speed.toFixed(2) + 'x';
        if ($('#nsCode').textContent) nsGenerate();
      });
    });
    const gen = $('#nsGen');
    if (gen) gen.addEventListener('click', function () { nsGenerate(); });
    const heal = $('#nsHangul');
    if (heal) heal.addEventListener('click', function () {
      const scr = $('#nsScript');
      if (!scr) return;
      scr.value = nsHangulize(scr.value);
      nsGenerate();
      toast('숫자·영문을 한글 음차로 바꿨어요 · 발음을 한 번 확인해 주세요');
    });
    const copy = $('#nsCopy');
    if (copy) copy.addEventListener('click', function () { nsCopy($('#nsCode').textContent.trim(), copy); });
    const scrEl = $('#nsScript');
    if (scrEl) scrEl.addEventListener('blur', function () { if ($('#nsCode').textContent.trim()) nsGenerate(); });

    const colab = $('#nsColab');
    if (colab) colab.setAttribute('href', NS_COLAB);

    nsRenderAll();
  }

  function buildBindings() {
    $$('[data-bind]').forEach(function (el) {
      const path = el.dataset.bind;
      const isRange = el.type === 'range';
      const isCheck = el.type === 'checkbox';
      el.addEventListener('input', function () {
        const v = isCheck ? el.checked : (isRange ? Number(el.value) : el.value);
        setPath(path, v);
        if (isRange) {
          updateOutputs();
          if (path.indexOf('filter.') === 0) { S.preset = ''; syncSegs(); }
        }
        // 댓글 카드·코너 라벨은 컷이 2개 이상이면 지금 고른 컷에 같이 저장한다
        if (path.indexOf('ov.comment.') === 0 || path.indexOf('ov.corner.') === 0) saveCutOverlay();
        // 자간·행간 슬라이더를 직접 만지면 그 순간부터 테마값 대신 내 값을 쓴다
        if (path === 'ls' || path === 'lh') {
          S[path + 'Auto'] = false;
          const box = $('#' + path + 'Auto');
          if (box) box.checked = false;
          syncSegs();
        }
        if (path.indexOf('audio.') === 0 || path.indexOf('bgm.vol') === 0) applyAudioLevels();
        dirty = true;
        if (path === 'bgm.vol') renderTimeline();
        if (path.indexOf('ov.') === 0) renderOverlayUI(pxPerSec());
      });
      if (isCheck) {
        el.addEventListener('change', function () { dirty = true; });
        el.addEventListener('click', function (e) { e.stopPropagation(); });
      }
    });

    // 하단 독 탭
    $$('#tabs .tab').forEach(function (b) {
      b.addEventListener('click', function () { openTab(b.dataset.tab); });
    });

    // 템플릿 갤러리 · 5축 세그먼트
    ['#btnTpl', '#btnTplTop'].forEach(function (sel) {
      const b = $(sel);
      if (b) b.addEventListener('click', function () { openTpl(true); });
    });
    const tplClose = $('#btnTplClose');
    if (tplClose) tplClose.addEventListener('click', function () { openTpl(false); });
    const tplModal = $('#tplModal');
    if (tplModal) tplModal.addEventListener('click', function (e) { if (e.target === tplModal) openTpl(false); });
    const tplGrid = $('#tplGrid');
    if (tplGrid) tplGrid.addEventListener('click', function (e) {
      const card = e.target.closest('.tpl-card[data-tpl]');
      if (card) applyTemplate(card.dataset.tpl);
    });
    const tplQuick = $('#tplQuick');
    if (tplQuick) tplQuick.addEventListener('click', function (e) {
      const b = e.target.closest('[data-tpl]');
      if (b) applyTemplate(b.dataset.tpl);
    });
    $$('#segTplCanvas button').forEach(function (b) {
      b.addEventListener('click', function () { setTplAxis('canvas', b.dataset.v); });
    });
    $$('#segTplStage button').forEach(function (b) {
      b.addEventListener('click', function () { setTplAxis('stage', b.dataset.v); });
    });
    $$('#segTplTitle button').forEach(function (b) {
      b.addEventListener('click', function () { setTplAxis('title', b.dataset.v); });
    });
    $$('#segTplSub button').forEach(function (b) {
      b.addEventListener('click', function () { setTplAxis('sub', b.dataset.v); });
    });
    $$('#segTplComment button').forEach(function (b) {
      b.addEventListener('click', function () { setTplAxis('comment', b.dataset.v); });
    });

    // 자간·행간 ‘테마 따름’
    const lsAuto = $('#lsAuto');
    if (lsAuto) lsAuto.addEventListener('change', function () {
      S.lsAuto = lsAuto.checked;
      syncSegs();
      dirty = true;
    });
    const lhAuto = $('#lhAuto');
    if (lhAuto) lhAuto.addEventListener('change', function () {
      S.lhAuto = lhAuto.checked;
      syncSegs();
      dirty = true;
    });

    // play / seek
    btnPlay.addEventListener('click', function () { setPlaying(!playing); });
    timebar.addEventListener('pointerdown', function (e) {
      const r = timebar.getBoundingClientRect();
      const frac = clamp((e.clientX - r.left) / r.width, 0, 1);
      seekOut(totalOut() * frac);
      updatePlayhead(true);
    });
    timebar.addEventListener('keydown', function (e) {
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        seekOut(outTime() + (e.key === 'ArrowLeft' ? -step : step));
      }
    });

    // files
    const fIn = $('#fileInput');
    if (fIn) fIn.addEventListener('change', function (e) {
      const fs = e.target.files;
      if (fs && fs.length) addFiles(fs, { replace: true });
      try { e.target.value = ''; } catch (err) { /* noop */ }
    });
    ['#fileAddClips', '#fileAddClipsPanel'].forEach(function (sel) {
      const el = $(sel);
      if (el) el.addEventListener('change', function (e) {
        const fs = e.target.files;
        if (fs && fs.length) addFiles(fs, { replace: false });
        try { e.target.value = ''; } catch (err) { /* noop */ }
      });
    });
    $('#btnDemo').addEventListener('click', loadDemo);
    $('#btnDemo2').addEventListener('click', loadDemo);
    const btnSafe = $('#btnSafe');
    if (btnSafe) btnSafe.addEventListener('click', function () {
      S.safe = !S.safe;
      const box = $('input[data-bind="safe"]');
      if (box) box.checked = S.safe;
      syncSegs();
      dirty = true;
    });

    // 클립 목록
    const clipListEl = $('#clipList');
    if (clipListEl) clipListEl.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-act]');
      if (btn) {
        const i = Number(btn.dataset.ci);
        if (btn.dataset.act === 'up') moveClip(i, -1);
        else if (btn.dataset.act === 'down') moveClip(i, 1);
        else removeClip(i);
        return;
      }
      const row = e.target.closest('.clip-row');
      if (row) selectClip(Number(row.dataset.ci));
    });
    const revBtn = $('#btnClipReverse');
    if (revBtn) revBtn.addEventListener('click', reverseClips);

    // 클립별 볼륨
    const volBox = $('#clipVolList');
    if (volBox) volBox.addEventListener('input', function (e) {
      const el = e.target.closest('input[data-vol]');
      if (!el) return;
      const c = clipAt(Number(el.dataset.vol));
      if (!c) return;
      c.vol = Number(el.value);
      const out = el.parentElement ? el.parentElement.querySelector('.out') : null;
      if (out) out.textContent = c.mute ? 'OFF' : c.vol + '%';
      if (audioGraph) applyClipAudio();
      dirty = true;
    });

    // trim
    trimStartEl.addEventListener('input', function () {
      const c = activeClip();
      if (!c) return;
      let v = Number(trimStartEl.value);
      if (v > c.b - 0.4) v = Math.max(0, c.b - 0.4);
      c.a = clamp(v, 0, Math.max(0, c.b - 0.4));
      invalidateTimeline();
      updateTrimUI();
      applyTrimToSource();
      renderTimeline();
      updateSpeedHint();
    });
    trimEndEl.addEventListener('input', function () {
      const c = activeClip();
      if (!c) return;
      let v = Number(trimEndEl.value);
      if (v < c.a + 0.4) v = Math.min(c.dur, c.a + 0.4);
      c.b = clamp(v, c.a + 0.4, c.dur);
      invalidateTimeline();
      updateTrimUI();
      applyTrimToSource();
      renderTimeline();
      updateSpeedHint();
    });
    $('#btnFullRange').addEventListener('click', function () {
      const c = activeClip();
      if (!c) return;
      c.a = 0;
      c.b = c.dur;
      invalidateTimeline();
      updateTrimUI();
      renderTimeline();
      dirty = true;
    });
    $('#btnTrimToNow').addEventListener('click', function () {
      const c = activeClip();
      if (!c) return;
      c.a = clamp(srcPos(), 0, Math.max(0, c.b - 0.4));
      invalidateTimeline();
      updateTrimUI();
      renderTimeline();
      dirty = true;
    });

    // 자동 무음 컷
    const acThr = $('#acThr'), acMin = $('#acMin');
    if (acThr) acThr.addEventListener('input', function () {
      S.autocut.thr = Number(acThr.value);
      $('#outAcThr').textContent = S.autocut.thr + ' dB';
      invalidateTimeline(); updateAutoInfo(); renderTimeline(); dirty = true;
    });
    if (acMin) acMin.addEventListener('input', function () {
      S.autocut.minSil = Number(acMin.value);
      $('#outAcMin').textContent = Number(acMin.value).toFixed(2) + '초';
      invalidateTimeline(); updateAutoInfo(); renderTimeline(); dirty = true;
    });
    const acOn = $('input[data-bind="autocut.on"]');
    if (acOn) acOn.addEventListener('change', function () {
      S.autocut.on = acOn.checked;
      if (acOn.checked && !S.autocut.analyzed) {
        analyzeSilence().then(function () { invalidateTimeline(); updateAutoInfo(); renderTimeline(); dirty = true; });
      }
      invalidateTimeline();
      updateAutoInfo();
      renderTimeline();
      if (S.autocut.on) {
        const segs = clipSegs(activeClip());
        if (segs.length) seekClipSrc(playIdx, segs[0][0]);
      }
      dirty = true;
    });
    const btnAnalyze = $('#btnAnalyze');
    if (btnAnalyze) btnAnalyze.addEventListener('click', function () { analyzeSilence(); });

    // 컷(씬) 분할
    const btnCutAdd = $('#btnCutAdd');
    if (btnCutAdd) btnCutAdd.addEventListener('click', function () {
      if (addCutPoint(outTime())) {
        toast(cutCount() + '컷으로 나눴어요 · 텍스트 탭에서 컷별 댓글 카드를 넣을 수 있어요');
      }
    });
    const btnCutClear = $('#btnCutClear');
    if (btnCutClear) btnCutClear.addEventListener('click', function () { resetCuts(false); });
    const btnCutUndo = $('#btnCutUndo');
    if (btnCutUndo) btnCutUndo.addEventListener('click', undoCutSplit);
    $$('#segCutEvery .chip').forEach(function (b) {
      b.addEventListener('click', function () { applyEvenSplit(Number(b.dataset.v)); });
    });
    const sceneSens = $('#sceneSens'), sceneStep = $('#sceneStep');
    if (sceneSens) sceneSens.addEventListener('input', function () {
      S.cut.sens = Number(sceneSens.value);
      const o = $('#outSceneSens');
      if (o) o.textContent = S.cut.sens + '%';
    });
    if (sceneStep) sceneStep.addEventListener('input', function () {
      S.cut.step = Number(sceneStep.value);
      const o = $('#outSceneStep');
      if (o) o.textContent = S.cut.step.toFixed(2) + '초';
    });
    if (btnSceneScan) btnSceneScan.addEventListener('click', function () { scanScenes(); });
    const btnCopyCut = $('#btnCopyCut');
    if (btnCopyCut) btnCopyCut.addEventListener('click', copyCutToAll);

    // 오디오 · 페이드 · BGM
    const audVol = $('#audVol');
    if (audVol) audVol.addEventListener('input', function () { S.audio.vol = Number(audVol.value); applyAudioLevels(); });
    [
      { id: 'segFadeIn', key: 'fadeIn' },
      { id: 'segFadeOut', key: 'fadeOut' }
    ].forEach(function (f) {
      const seg = $('#' + f.id);
      if (!seg) return;
      $$('#' + f.id + ' button').forEach(function (b) {
        b.addEventListener('click', function () {
          S.audio[f.key] = Number(b.dataset.v);
          syncSegs();
          dirty = true;
        });
      });
    });
    const bgmBox = $('input[data-bind="bgm.on"]');
    if (bgmBox) bgmBox.addEventListener('change', function () {
      S.bgm.on = bgmBox.checked;
      applyAudioLevels();
      if (!S.bgm.on) stopBgm();
      else if (playing) { const g = ensureAudioGraph(); if (g) startBgm(g.ctx.currentTime + 0.03); }
      if (S.bgm.on && !bgmBuffer) toast('BGM 파일을 먼저 추가해 주세요');
      renderTimeline();
    });
    const bgmVol = $('#bgmVol');
    if (bgmVol) bgmVol.addEventListener('input', function () { S.bgm.vol = Number(bgmVol.value); applyAudioLevels(); });
    const bgmFile = $('#bgmFile');
    if (bgmFile) bgmFile.addEventListener('change', function (e) {
      const f = e.target.files && e.target.files[0];
      if (f) loadBgmFile(f);
      try { e.target.value = ''; } catch (err) { /* noop */ }
    });

    // 스피드 램프
    $$('#segRamp .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        S.speedRamp.mode = b.dataset.v;
        syncSegs();
        invalidateTimeline();
        updateSpeedHint();
        renderTimeline();
        dirty = true;
      });
    });
    const rampStrength = $('#rampStrength'), rampSpan = $('#rampSpan');
    if (rampStrength) rampStrength.addEventListener('input', function () {
      S.speedRamp.strength = Number(rampStrength.value);
      const o = $('#outRampStrength');
      if (o) o.textContent = S.speedRamp.strength + '%';
      invalidateTimeline(); updateSpeedHint(); renderTimeline(); dirty = true;
    });
    if (rampSpan) rampSpan.addEventListener('input', function () {
      S.speedRamp.span = Number(rampSpan.value);
      const o = $('#outRampSpan');
      if (o) o.textContent = S.speedRamp.span + '%';
      invalidateTimeline(); updateSpeedHint(); renderTimeline(); dirty = true;
    });

    // 피치 · 노이즈 제거 · 오토 레벨링 · 오토더킹
    const pitchSemi = $('#pitchSemi');
    if (pitchSemi) pitchSemi.addEventListener('input', function () {
      S.pitch.semi = Number(pitchSemi.value);
      const o = $('#outPitchSemi');
      if (o) o.textContent = (S.pitch.semi > 0 ? '+' : '') + S.pitch.semi + ' st';
      if (audioGraph) wireVoice(audioGraph);
      updateSpeedHint(); dirty = true;
    });
    const lockBox = $('input[data-bind="pitch.lock"]');
    if (lockBox) lockBox.addEventListener('change', function () {
      applyPitchToVideo();
      updateSpeedHint();
    });
    [
      { id: 'dnStrength', key: 'denoise', prop: 'strength', out: 'outDnStrength' },
      { id: 'lvStrength', key: 'level', prop: 'strength', out: 'outLvStrength' },
      { id: 'duckDepth', key: 'duck', prop: 'depth', out: 'outDuckDepth' }
    ].forEach(function (f) {
      const el = $('#' + f.id);
      if (!el) return;
      el.addEventListener('input', function () {
        S[f.key][f.prop] = Number(el.value);
        const o = $('#' + f.out);
        if (o) o.textContent = el.value + '%';
        if (f.key === 'duck') applyAudioLevels();
        else if (audioGraph) wireVoice(audioGraph);
        dirty = true;
      });
    });
    ['denoise.on', 'level.on'].forEach(function (p) {
      const el = $('input[data-bind="' + p + '"]');
      if (el) el.addEventListener('change', function () { if (audioGraph) wireVoice(audioGraph); });
    });
    const duckOn = $('input[data-bind="duck.on"]');
    if (duckOn) duckOn.addEventListener('change', function () { applyAudioLevels(); });

    // 글꼴 · 자간 · 행간
    $$('#segFont button').forEach(function (b) {
      b.addEventListener('click', function () { S.font = b.dataset.v; wfLoad(wfKeysFor(S.font)); syncSegs(); dirty = true; });
    });
    const lsEl = $('#ls'), lhEl = $('#lh');
    if (lsEl) lsEl.addEventListener('input', function () {
      S.ls = Number(lsEl.value);
      S.lsAuto = false;
      const box = $('#lsAuto');
      if (box) box.checked = false;
      syncSegs();
      dirty = true;
    });
    if (lhEl) lhEl.addEventListener('input', function () {
      S.lh = Number(lhEl.value);
      S.lhAuto = false;
      const box = $('#lhAuto');
      if (box) box.checked = false;
      syncSegs();
      dirty = true;
    });

    // 효과음
    $$('#segSfx button').forEach(function (b) {
      b.addEventListener('click', function () { S.sfx.id = b.dataset.v; syncSegs(); });
    });
    $$('#segSfxAt button').forEach(function (b) {
      b.addEventListener('click', function () { S.sfx.at = b.dataset.v; syncSegs(); });
    });
    const sfxVol = $('#sfxVol');
    if (sfxVol) sfxVol.addEventListener('input', function () { S.sfx.vol = Number(sfxVol.value); applyAudioLevels(); });
    const btnSfx = $('#btnSfxPreview');
    if (btnSfx) btnSfx.addEventListener('click', function () {
      if (!S.sfx.id || S.sfx.id === 'none') { toast('먼저 효과음을 골라 주세요'); return; }
      const g = ensureAudioGraph();
      if (!g) { toast('이 브라우저는 효과음을 지원하지 않아요'); return; }
      playSfx(g.ctx, g.sfxGain, S.sfx.id, g.ctx.currentTime + 0.02, S.sfx.vol / 100);
    });

    // speed / aspect / quality / subtitle style
    $$('#segSpeed button').forEach(function (b) {
      b.addEventListener('click', function () { setSpeed(Number(b.dataset.speed)); });
    });
    if (speedFineEl) {
      speedFineEl.addEventListener('input', function () { setSpeed(parseFloat(speedFineEl.value)); });
    }
    $$('#microSpeed button').forEach(function (b) {
      b.addEventListener('click', function () { setSpeed(Number(b.dataset.speed)); });
    });
    $$('#segAspect button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.aspect = b.dataset.aspect;
        applyAspect();
        syncSegs();
        renderTimeline();
      });
    });
    $$('#segQuality button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.quality = b.dataset.q;
        syncSegs();
        setCapabilityNote();
      });
    });
    $$('#segSubStyle button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.ov.sub.style = b.dataset.v;
        if (!playing && !exp) subDemoT0 = performance.now();
        syncSegs();
        dirty = true;
      });
    });
    $$('#segSubTheme button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.ov.sub.theme = b.dataset.v;
        if (!playing && !exp) subDemoT0 = performance.now();
        syncSegs();
        dirty = true;
      });
    });
    const btnSaveJob = $('#btnSaveJob');
    if (btnSaveJob) btnSaveJob.addEventListener('click', downloadJob);

    // presets
    $$('#presets .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        const p = PRESETS[b.dataset.preset];
        if (!p) return;
        S.filter = { b: p.b, c: p.c, s: p.s, h: p.h };
        S.preset = b.dataset.preset;
        syncUI();
        dirty = true;
      });
    });
    $('#btnColorReset').addEventListener('click', function () {
      S.filter = { b: 100, c: 100, s: 100, h: 0 };
      S.preset = '기본';
      syncUI();
      dirty = true;
    });
    $('#btnPosReset').addEventListener('click', function () {
      S.zoom = 100; S.offX = 0; S.offY = 0;
      syncUI();
      dirty = true;
    });

    // export
    btnExport.addEventListener('click', startExport);
    btnCancelExport.addEventListener('click', function () { endExport(true); });

    // 미리보기 크게 보기
    const expandBtn = $('#btnExpand');
    function setFull(v) {
      document.body.classList.toggle('preview-full', v);
      expandBtn.textContent = v ? '✕' : '⤢';
      expandBtn.setAttribute('aria-label', v ? '미리보기 원래 크기로' : '미리보기 크게 보기');
      dirty = true;
    }
    expandBtn.addEventListener('click', function (e) { e.stopPropagation(); setFull(!document.body.classList.contains('preview-full')); });
    preview.addEventListener('click', function () {
      if (document.body.classList.contains('preview-full')) setFull(false);
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        setFull(false);
        const tm = $('#tplModal');
        if (tm && !tm.hidden) openTpl(false);
      }
    });

    // help modal
    const help = $('#helpModal');
    ['#btnHelp', '#btnHelpTop'].forEach(function (sel) {
      const b = $(sel);
      if (b) b.addEventListener('click', function () { help.hidden = false; });
    });
    $('#btnCloseHelp').addEventListener('click', function () { help.hidden = true; });
    help.addEventListener('click', function (e) { if (e.target === help) help.hidden = true; });

    // keyboard
    window.addEventListener('keydown', function (e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying(!playing);
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (e.target.tagName === 'BODY') {
          e.preventDefault();
          seekOut(outTime() + (e.key === 'ArrowLeft' ? -1 : 1));
        }
      }
    });
    window.addEventListener('resize', function () { readScale(); renderTimeline(); dirty = true; });

    bindTimeline();
  }

  /* ============================================================
     3단 높이 조절 — 미리보기 · 타임라인 · 편집 패널
     경계 바(splitA/splitB)를 위아래로 끌거나 빠른 크기 칩을 누르면
     --frame-h(미리보기) · --film-h/--wave-h(타임라인)가 바뀌고,
     편집 패널(.layout)이 남은 높이를 그대로 가져간다.
     바뀐 값은 localStorage(socut-layout-v1)에 저장해 새로고침해도 유지된다.
     ============================================================ */
  const LAY_KEY = 'socut-layout-v1';
  const LAY = { frame: null, film: null, tlMin: false, mode: 'default' };
  const LAY_MIN_FRAME = 120;    // 미리보기 최소 높이
  const LAY_MIN_FILM = 26;      // 필름 한 줌(접었을 때)
  const LAY_MIN_PANEL = 132;    // 편집 패널에 늘 남겨 둘 높이
  const LAY_MAX_FILM = 260;
  const layRoot = document.documentElement;
  const layLayoutEl = function () { return $('.layout'); };
  function layFrameNow() { return Math.round(preview.getBoundingClientRect().height); }
  function layFilmNow() { return tlFilmEl ? Math.round(tlFilmEl.getBoundingClientRect().height) : 0; }
  function layPanelRoom() { const l = layLayoutEl(); return l ? l.clientHeight : 0; }
  function layMaxFrame() { return Math.round(window.innerHeight * 0.78); }

  function laySave() {
    try { localStorage.setItem(LAY_KEY, JSON.stringify({ frame: LAY.frame, film: LAY.film, tlMin: LAY.tlMin, mode: LAY.mode })); } catch (e) { /* noop */ }
  }
  function layLoad() {
    try {
      const s = JSON.parse(localStorage.getItem(LAY_KEY) || 'null');
      if (!s) return;
      LAY.frame = s.frame || null;
      LAY.film = s.film || null;
      LAY.tlMin = !!s.tlMin;
      LAY.mode = s.mode || 'custom';
    } catch (e) { /* noop */ }
  }
  function laySyncChips() {
    $$('.split-chip').forEach(function (b) { b.classList.toggle('on', b.dataset.lay === LAY.mode); });
  }
  function layApply(save) {
    const r = layRoot.style;
    if (LAY.frame == null) { r.removeProperty('--frame-h'); layRoot.classList.remove('lay-custom'); }
    else { r.setProperty('--frame-h', Math.round(LAY.frame) + 'px'); layRoot.classList.add('lay-custom'); }
    if (LAY.film == null) { r.removeProperty('--film-h'); r.removeProperty('--wave-h'); }
    else {
      r.setProperty('--film-h', Math.round(LAY.film) + 'px');
      r.setProperty('--wave-h', Math.max(10, Math.round(LAY.film * 0.6)) + 'px');
    }
    layRoot.classList.toggle('tl-min', !!LAY.tlMin);
    laySyncChips();
    if (save) laySave();
    dirty = true;
  }
  function laySetFrame(v) { LAY.frame = clamp(Math.round(v), LAY_MIN_FRAME, layMaxFrame()); }
  function laySetFilm(v) { LAY.film = clamp(Math.round(v), LAY_MIN_FILM, LAY_MAX_FILM); }
  // 화면 높이가 줄었는데 저장된 높이가 너무 크면, 패널 최소 높이를 지키게 줄인다
  function layClamp() {
    let changed = false;
    if (LAY.frame != null && LAY.frame > layMaxFrame()) { LAY.frame = layMaxFrame(); changed = true; }
    if (LAY.frame != null || LAY.film != null) {
      if (LAY.film != null && LAY.film > LAY_MIN_FILM && layPanelRoom() < LAY_MIN_PANEL) {
        const cut = Math.min(LAY_MIN_PANEL - layPanelRoom(), LAY.film - LAY_MIN_FILM);
        if (cut > 0) { LAY.film -= cut; changed = true; }
      }
      if (LAY.frame != null && LAY.frame > LAY_MIN_FRAME && layPanelRoom() < LAY_MIN_PANEL) {
        const cut = Math.min(LAY_MIN_PANEL - layPanelRoom(), LAY.frame - LAY_MIN_FRAME);
        if (cut > 0) { LAY.frame -= cut; changed = true; }
      }
    }
    if (changed) layApply(false);
  }

  // 경계 바 드래그 — 포인터·터치 공통(포인터 캐쳐). 바를 아래로 끌면 위 영역이 커진다.
  function layBindDrag(el, kind) {
    if (!el) return;
    let id = null, startY = 0, startVal = 0, room = 0;
    const now = function () { return kind === 'frame' ? layFrameNow() : layFilmNow(); };
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button, a, input')) return;
      id = e.pointerId;
      startY = e.clientY;
      startVal = now();
      room = layPanelRoom();
      try { el.setPointerCapture(id); } catch (err) { /* noop */ }
      el.classList.add('on');
      document.body.classList.add('lay-dragging');
      e.preventDefault();
    });
    el.addEventListener('pointermove', function (e) {
      if (id == null || e.pointerId !== id) return;
      e.preventDefault();
      const dy = e.clientY - startY;
      const extra = Math.max(0, room - LAY_MIN_PANEL);   // 패널을 이만큼까지 내줄 수 있다
      const cap = startVal + extra;
      if (kind === 'frame') laySetFrame(clamp(startVal + dy, LAY_MIN_FRAME, Math.min(cap, layMaxFrame())));
      else { LAY.tlMin = false; laySetFilm(clamp(startVal + dy, LAY_MIN_FILM, Math.min(cap, LAY_MAX_FILM))); }
      LAY.mode = 'custom';
      layApply(false);
    });
    const end = function () {
      if (id == null) return;
      try { el.releasePointerCapture(id); } catch (err) { /* noop */ }
      id = null;
      el.classList.remove('on');
      document.body.classList.remove('lay-dragging');
      layApply(true);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    // 키보드 접근성: 경계 바에 포커스를 두고 ↑/↓ 로 조절
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const d = (e.key === 'ArrowDown' ? 1 : -1) * (e.shiftKey ? 40 : 16);
      if (kind === 'frame') laySetFrame(layFrameNow() + d);
      else { LAY.tlMin = false; laySetFilm(layFilmNow() + d); }
      LAY.mode = 'custom';
      layApply(true);
    });
  }

  // 빠른 크기 전환
  function layQuick(mode) {
    const room = layPanelRoom();
    if (mode === 'default') {
      LAY.frame = null; LAY.film = null; LAY.tlMin = false;
      LAY.mode = 'default';
      layApply(true);
      toast('기본 화면으로 돌아왔어요');
      return;
    }
    if (mode === 'preview-big') {
      LAY.tlMin = false;
      laySetFilm(LAY_MIN_FILM);
      layApply(false);
      const extra = Math.max(0, layPanelRoom() - LAY_MIN_PANEL);
      laySetFrame(layFrameNow() + extra);
      LAY.mode = 'preview-big';
      layApply(true);
      toast('미리보기를 키웠어요 · 패널은 ' + LAY_MIN_PANEL + 'px 남겨요');
      return;
    }
    if (mode === 'tl-fold') {
      LAY.tlMin = true;
      laySetFilm(LAY_MIN_FILM);
      LAY.mode = 'tl-fold';
      layApply(true);
      toast('타임라인을 접었어요 · 편집 패널이 넓어졌어요');
      return;
    }
    if (mode === 'panel-big') {
      LAY.tlMin = true;
      laySetFilm(LAY_MIN_FILM);
      laySetFrame(LAY_MIN_FRAME);
      LAY.mode = 'panel-big';
      layApply(true);
      toast('편집 패널을 가장 크게 폈어요');
      return;
    }
    if (mode === 'custom') { LAY.mode = 'custom'; layApply(true); }
  }

  function layInit() {
    layLoad();
    layBindDrag($('#splitA'), 'frame');
    layBindDrag($('#splitB'), 'film');
    $$('.split-chip').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); layQuick(b.dataset.lay); });
    });
    layApply(false);
    // 화면이 작아졌을 때(회전·주소창 변화) 편집 패널이 사라지지 않게 다시 조여 준다
    const onResize = function () { layClamp(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 250); });
    requestAnimationFrame(layClamp);
  }

  /* ---------------- init ---------------- */
  function init() {
    readScale();
    applyAspect();
    buildBindings();
    layInit();
    S.clips = [makeDemoClip()];
    playIdx = 0;
    S.selClip = 0;
    demoAbs = 0;
    setActive(0, { force: true });
    syncUI();
    renderCutUI();
    renderTplUI();
    nsInit();
    afterClipsChanged();
    updateSrcInfo('샘플 데모 영상 · 0:15 · 1280×720');
    setCapabilityNote();
    updatePlayBtn();
    updateAutoInfo();
    paintDemo(0);
    dirty = true;
    // 첫 화면부터 프리셋 폰트로 그린다(도착 전에는 캔버스를 그리지 않고 기다린다)
    wfLoad(wfNeeded());
    renderTimeline();
    setTimeout(function () {
      if (S.clips[0] && !S.clips[0].strip) makeStrip(S.clips[0]);
    }, 150);
    requestAnimationFrame(tick);

    // 테스트·디버깅용 읽기 전용 상태 창
    window.__shortsEditor = {
      state: function () { return JSON.parse(JSON.stringify(S)); },
      segments: function () { return segments().map(function (s) { return [s[0], s[1]]; }); },
      totalOut: function () { return totalOut(); },
      cutStats: function () { return cutStats(); },
      fontFamily: function () { return fontFamily(); },
      // 3단 높이 상태·조작 (테스트·디버깅용)
      layout: function () {
        return { frame: LAY.frame, film: LAY.film, tlMin: LAY.tlMin, mode: LAY.mode,
          previewH: layFrameNow(), filmH: layFilmNow(), panelH: layPanelRoom(),
          waveVisible: !!$('#tlWaveTrack') && getComputedStyle($('#tlWaveTrack')).display !== 'none' };
      },
      setLayout: function (mode) { layQuick(mode); return this.layout(); },
      // 웹폰트 상태 — 프리셋 폰트가 실제로 로드됐는지 확인용
      fonts: function () { return wfInfo(); },
      fontNeeded: function () { return wfNeeded(); },
      awaitFonts: function (keys) { return wfLoad(keys && keys.length ? keys : Object.keys(WEBFONT)); },
      clips: function () {
        const T = timeline();
        return {
          count: S.clips.length,
          sel: S.selClip,
          total: T.total,
          items: T.items.map(function (it, i) {
            return {
              i: i, name: it.c.name, kind: it.c.kind, dur: it.c.dur, a: it.c.a, b: it.c.b,
              vol: it.c.vol, mute: !!it.c.mute, out: it.dur, start: T.cum[i],
              stripped: !!it.c.strip, segs: it.segs.length
            };
          })
        };
      },
      playhead: function () {
        const at = srcAtOut(outTime());
        return { out: outTime(), total: totalOut(), clip: at.i, src: at.p, playing: playing };
      },
      seekOut: function (t) { seekOut(Number(t) || 0); return outTime(); },
      trackInfo: function () {
        return {
          film: document.querySelectorAll('#tlFilm .tl-clip').length,
          plus: !!document.querySelector('#tlAdd'),
          waveW: (function () { const c = document.querySelector('#tlWave'); return c ? c.width : 0; })(),
          ovBars: document.querySelectorAll('#tlOv .ov-bar').length,
          cutMarks: document.querySelectorAll('#tlContent .cut-mark').length,
          playheadX: (function () {
            const p = document.querySelector('#tlPlayhead');
            return p ? Math.round(parseFloat(p.style.left || '0')) : -1;
          })(),
          contentW: (function () { const e = document.querySelector('#tlContent'); return e ? Math.round(e.getBoundingClientRect().width) : 0; })()
        };
      },
      sticky: function () {
        const st = document.querySelector('#studio');
        const dock = document.querySelector('#tabs');
        if (!st || !dock) return null;
        const r = st.getBoundingClientRect();
        const d = dock.getBoundingClientRect();
        return {
          studioTop: Math.round(r.top), studioBottom: Math.round(r.bottom), studioH: Math.round(r.height),
          dockTop: Math.round(d.top), dockH: Math.round(d.height), ih: window.innerHeight,
          position: getComputedStyle(st).position, dockPos: getComputedStyle(dock).position
        };
      },
      motion: function () {
        return {
          loaded: !!KM,
          version: KM ? KM.VERSION : null,
          presets: KM ? KM.listPresets().map(function (p) { return p.id; }) : [],
          themes: KM ? KM.listThemes().map(function (t) { return t.id; }) : [],
          current: subPresetId(),
          currentTheme: S.ov.sub.theme || 'reels-dark',
          theme: subTheme()
        };
      },
      // ----- 템플릿 19종(적용 16 + 준비 중 3) -----
      tpl: function () {
        const tp = tplNow();
        const info = TPL[tp.id] || null;
        return JSON.parse(JSON.stringify({
          state: tp,
          name: info ? info.name : '사용자 조합',
          list: TPL_LIST.map(function (t) {
            return { id: t.id, no: t.no, name: t.name, canvas: t.canvas, stage: t.stage, title: t.title, sub: t.sub, comment: t.comment };
          }),
          pending: TPL_PENDING.map(function (t) { return { id: t.id, no: t.no, name: t.name }; }),
          count: TPL_LIST.length,
          pendingCount: TPL_PENDING.length,
          safe: (TPL_DOC.defaults && TPL_DOC.defaults.safe) || { side: 0.10, bottom: 0.25 }
        }));
      },
      applyTpl: function (id) { return applyTemplate(id, { silent: true }); },
      setTplAxis: function (k, v) { setTplAxis(k, v); return JSON.parse(JSON.stringify(S.tpl)); },
      stage: function (w, h) { return stageRect(w || 720, h || 1280); },
      // 자막·타이포가 실제로 어느 값으로 그려지는지(테마 따름 포함)
      typeState: function () {
        const T = subTheme();
        const L = subLayout(720, 1280);
        return {
          letterSpacing: T.letterSpacing, lineHeight: T.lineHeight,
          lsAuto: !!S.lsAuto, lhAuto: !!S.lhAuto,
          subPos: (S.tpl.subPos == null ? 0.70 : S.tpl.subPos),
          sizeRatio: 0.074, maxWidth: 0.80, maxLines: L.maxLines,
          blurBg: !!S.blurBg, canvas: S.tpl.canvas
        };
      },
      job: function () { return buildJob(); },
      // ----- 네쇼프로젝트 -----
      naesho: function () {
        const T = timeline();
        return JSON.parse(JSON.stringify({
          on: !!S.naesho.on, preset: S.naesho.preset, stage: S.naesho.stage,
          hook1: S.naesho.hook1, hook2: S.naesho.hook2, sub: S.naesho.sub,
          emphasis: S.naesho.emphasis, motion: S.naesho.motion, hlColor: S.naesho.hlColor,
          cta: S.naesho.cta, size: S.naesho.size, guide: !!S.naesho.guide,
          presets: Object.keys(NS_PRESETS),
          rect: nsStageRect(1080, 1920),
          clips: S.clips.map(function (c, i) {
            const t = naeshoTTS[c.id];
            return {
              i: i, id: c.id, name: c.name, a: c.a, b: c.b,
              out: T.items[i] ? T.items[i].dur : 0,
              sub: nsSubForClip(c),
              tts: t ? { name: t.name, dur: t.dur, decoded: !!t.buffer } : null
            };
          }),
          ttsCount: Object.keys(naeshoTTS).length,
          ttsNodes: nsTtsNodes.length,
          ttsScheduledTotal: nsTtsScheduled,
          batch: nsBatchCode
        }));
      },
      nsSetPreset: function (id) { nsApplyPreset(id, true); return S.naesho.preset; },
      nsPickFont: function (k) { nsPickFont(k); return S.naesho.font; },
      nsSet: function (k, v) { setPath('naesho.' + k, v); syncUI(); nsRenderAll(); dirty = true; return getPath('naesho.' + k); },
      nsGenBatch: function (voice, name, script) {
        if (voice) nsVoice = voice;
        const p = $('#nsProduct'); const s2 = $('#nsScript');
        if (name != null && p) p.value = name;
        if (script != null && s2) s2.value = script;
        nsRenderAll();
        return nsGenerate();
      },
      nsHangulize: function (t) { return nsHangulize(t); },
      nsWarn: function () { return $('#nsWarn') ? $('#nsWarn').textContent : ''; },
      nsSubInfo: function () {
        const text = nsActiveSub(outTime());
        const W = preview.width, H = preview.height;
        const base = H * NS_SUB_BASE * (Number(S.naesho.size || 100) / 100);
        const fs = nsFit(pctx, text, base, W * 0.80, 900, base * 0.55);
        return { text: text, base: base, fs: fs, w: nsMeasure(pctx, text, fs, 900), W: W, H: H, font: nsFontStack(), size: S.naesho.size };
      },
      nsFit: function (clipId) { nsFitClipToAudio(Number(clipId) || S.clips[0].id); return S.clips.map(function (c) { return [c.a, c.b]; }); },
      nsTtsState: function () {
        return Object.keys(naeshoTTS).map(function (k) { return { id: Number(k), dur: naeshoTTS[k].dur, decoded: !!naeshoTTS[k].buffer, name: naeshoTTS[k].name }; });
      },
      // 프리뷰 캔버스의 특정 지점 픽셀(레이아웃이 실제로 그려졌는지 확인용)
      nsPixel: function (fx, fy) {
        const x = Math.round(preview.width * fx), y = Math.round(preview.height * fy);
        const d = pctx.getImageData(x, y, 1, 1).data;
        return [d[0], d[1], d[2], d[3]];
      },
      // ----- 컷(씬) 분할 -----
      cut: function () {
        return {
          count: cutCount(), pts: cutPoints(), sel: S.cutSel, every: S.cut.every,
          found: (S.cut.found || []).slice(), scanning: cutScanning,
          undo: !!cutUndo,
          ranges: (function () { const r = []; for (let i = 0; i < cutCount(); i++) r.push(cutRange(i)); return r; })(),
          overlayCount: S.cutOv.length
        };
      },
      cutIndexAt: function (t) { return cutIndexAt(t === undefined ? outTime() : Number(t)); },
      cutOverlayAt: function (t) {
        const r = cutOverlayAt(t === undefined ? outTime() : Number(t));
        return { cut: r.cut, comment: JSON.parse(JSON.stringify(r.comment)), corner: JSON.parse(JSON.stringify(r.corner)) };
      },
      addCut: function (t) { return addCutPoint(t === undefined ? outTime() : Number(t)); },
      evenSplit: function (s) { return applyEvenSplit(s); },
      resetCuts: function () { resetCuts(true); },
      undoCut: function () { return undoCutSplit(); },
      selectCut: function (i) { selectCut(Number(i)); },
      scanScenes: function () { return scanScenes(); },
      applyFoundCuts: function () { return applyFoundCuts(); },
      sceneThreshold: function (s) { return sceneThreshold(s === undefined ? S.cut.sens : s); },
      sceneDiff: function (a, b) { return grayDiff(Float32Array.from(a), Float32Array.from(b)); },
      // 내보내기가 쓰는 drawScene 을 같은 크기·같은 t 로 그려 보고 지문을 돌려준다
      renderProbe: function (t, w, h) {
        const cw = w || 720, ch = h || 1280;
        const tt = t === undefined ? outTime() : Number(t);
        if (mode === 'demo') { paintDemo(rampTime(tt)); demoPainted = -1; }
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const x = c.getContext('2d', { alpha: false });
        drawScene(x, cw, ch, tt, { guide: false });
        const d = x.getImageData(0, 0, cw, ch).data;
        let hsh = 2166136261;
        for (let i = 0; i < d.length; i += 613) {
          hsh = ((hsh * 16777619) ^ d[i]) >>> 0;
          hsh = ((hsh * 16777619) ^ d[i + 1]) >>> 0;
          hsh = ((hsh * 16777619) ^ d[i + 2]) >>> 0;
        }
        dirty = true;
        return hsh;
      },
      // 특정 출력 시간의 '원본 프레임' 평균 색(다중 클립 이어붙이기 확인용)
      frameColor: function (t) {
        const tt = clamp(Number(t) || 0, 0, Math.max(0.001, totalOut() - 0.001));
        const at = srcAtOut(tt);
        const el = S.clips[at.i] && S.clips[at.i].el;
        if (el) { try { el.currentTime = at.p; } catch (e) { /* noop */ } }
        else { paintDemo(at.p); demoPainted = at.p; }
        const c = document.createElement('canvas');
        c.width = 32; c.height = 32;
        const cx = c.getContext('2d', { willReadFrequently: true });
        cx.drawImage(el || demoCanvas, 0, 0, 32, 32);
        const d = cx.getImageData(0, 0, 32, 32).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4;
        return { clip: at.i, src: at.p, rgb: [Math.round(r / n), Math.round(g / n), Math.round(b / n)] };
      },
      rampTime: function (t) { return rampTime(t); },
      rampState: function () {
        const st = timeline();
        return { total: st.total, flat: st.flat, cum: st.cum.map(function (v) { return Math.round(v * 1000) / 1000; }), segs: segments() };
      },
      speedAt: function (u) { return speedAt(u); },
      speedAtSrc: function (p) { return speedAtSrc(p === undefined ? srcPos() : p); },
      outTime: function () { return outTime(); },
      audioProbe: function (opts) { return audioProbe(opts); },
      updateDuck: function () { updateDuck(); },
      audioState: function () {
        if (!audioGraph) return { graph: false, bgmLoaded: !!bgmBuffer };
        const g = audioGraph;
        const cl = activeClip();
        return {
          graph: true, state: g.ctx.state,
          orig: g.origGain.gain.value,
          bgm: g.bgmGain.gain.value,
          bgmLoaded: !!bgmBuffer,
          sfx: g.sfxGain.gain.value,
          bgmPlaying: !!g.bgmSrc,
          duck: g.duckGain.gain.value,
          duckEnv: g.duckEnv,
          duckTarget: g.duckTarget,
          chain: g.chain || null,
          worklet: { ready: !!g.workletReady, fail: g.workletFail || null },
          pitchRatio: g.pitchRatio == null ? null : g.pitchRatio,
          pitchFallback: !!(g.chain && g.chain.pitchFallback),
          agcGain: g.agcGain ? g.agcGain.gain.value : null,
          agcTarget: g.agcTarget == null ? null : g.agcTarget,
          pitchLock: !!S.pitch.lock,
          videoPreservesPitch: (cl && cl.el && typeof cl.el.preservesPitch === 'boolean') ? cl.el.preservesPitch : null,
          videoRate: (cl && cl.el) ? cl.el.playbackRate : null,
          clipGains: Object.keys(g.mediaSrc || {}).length
        };
      }
    };
  }

  init();
})();
