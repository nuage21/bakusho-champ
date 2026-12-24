// エンディングの花火（2026/12/25 Ryotaさん「綺麗な感じにしたい」）。ランキングの枠の後ろで、金色を中心に上がり続ける
const Fireworks = (() => {
  const W = 1920, H = 1480, K = 0.6; // 大画面の座標（1080 より上の 400 は iPad の上の余り）。K：描く細かさ
  const GOLD = [255, 205, 110], PALE = [255, 240, 205];
  const TINTS = [GOLD, GOLD, PALE, [255, 150, 165], [150, 200, 255], [200, 170, 255]]; // 半分は金。ほかは淡い紅・青・紫
  let cv = null, run = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // 星のまわりの、にじむ光（色ごとに1枚だけ作っておく）
  const glows = {};
  function glow(c) {
    const k = c.join(","); if (glows[k]) return glows[k];
    const o = document.createElement("canvas"), g = o.getContext("2d"); o.width = o.height = 48;
    const r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.16, `rgba(${k},0.85)`); r.addColorStop(0.45, `rgba(${k},0.22)`); r.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 48, 48);
    return glows[k] = o;
  }
  // 1発分。willow：しだれ柳（金の尾が長く垂れる）
  function shell(at, x, y, size) {
    const willow = Math.random() < 0.35, n = willow ? 90 : 130, inner = willow ? 0 : 40, tint = willow ? GOLD : TINTS[Math.random() * TINTS.length | 0];
    const stars = [];
    for (let i = 0; i < inner; i++) { const a = i / inner * 6.2832, v = size * 0.42; stars.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R(1.5, 1.8), p: R(0, 6.3), c: tint === GOLD ? PALE : GOLD }); } // 内側の小さい輪
    for (let i = 0; i < n; i++) { // 球の表面にむらなく並べる（きれいな丸に開く）
      const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996 + at, v = size * R(0.94, 1.04);
      stars.push({ vx: Math.cos(a) * r * v, vy: z * v, life: (willow ? 3.1 : 2.3) * R(0.8, 1), p: R(0, 6.3) });
    }
    return { at, x, y, x0: x + R(-90, 90), up: 1.05, willow, tint, stars, drag: willow ? 1.7 : 2.2, g: willow ? 150 : 80, tail: willow ? 0.5 : 0.26 };
  }
  function draw(g, s, t) {
    if (t < 0) return true;
    if (t < s.up) { // 昇る：細い金の光が、上でゆっくりになる
      const pos = (q) => { q = Math.max(0, q); const e = 1 - Math.pow(1 - q / s.up, 2.2); return [s.x0 + (s.x - s.x0) * e, H + 20 + (s.y - H - 20) * e]; };
      const fade = 1 - Math.pow(t / s.up, 4);
      for (let i = 0; i < 6; i++) {
        const a = pos(t - i * 0.03), b = pos(t - (i + 1) * 0.03);
        g.strokeStyle = `rgba(255,225,160,${(0.75 * fade * (1 - i / 6)).toFixed(3)})`; g.lineWidth = 4.5 - i * 0.6;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
      return true;
    }
    t -= s.up;
    if (t < 0.5) { // 開いた瞬間の、やわらかい光
      const r = 480, c = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r), a = 0.34 * Math.pow(1 - t / 0.5, 2);
      c.addColorStop(0, `rgba(255,240,210,${a.toFixed(3)})`); c.addColorStop(1, "rgba(255,200,120,0)");
      g.fillStyle = c; g.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    const at = (p, q) => { q = Math.max(0, q); const e = (1 - Math.exp(-s.drag * q)) / s.drag; return [s.x + p.vx * e, s.y + p.vy * e + s.g * (q - e) / s.drag]; };
    let alive = false;
    const lines = {}; // 色と明るさが近い線を、1回でまとめて描く（1本ずつだと重い）
    for (const p of s.stars) {
      const u = t / p.life; if (u >= 1) continue;
      alive = true;
      let a = Math.pow(1 - u, 1.15); if (u > 0.55) a *= 0.55 + 0.45 * Math.sin(t * 26 + p.p); // 消えぎわに、ちらちら光る
      if (a < 0.03) continue;
      const q = Math.round(u * 12) / 12, base = p.c || s.tint;
      const c = q < 0.12 ? mix([255, 255, 255], base, q / 0.12) : mix(base, GOLD, Math.min(1, (q - 0.12) * 1.3)); // 白 → 色 → 金
      const h = at(p, t), m = at(p, t - s.tail * 0.35), e = at(p, t - s.tail), lv = Math.ceil(a * 6) / 6, k = c.join(",") + "/" + lv;
      const l = lines[k] || (lines[k] = { c: c.join(","), a: lv, far: new Path2D(), near: new Path2D() });
      l.far.moveTo(e[0], e[1]); l.far.lineTo(m[0], m[1]); l.near.moveTo(m[0], m[1]); l.near.lineTo(h[0], h[1]);
      const b = Math.min(1, t / 0.4), z = (44 - 18 * u) * (0.35 + 0.65 * b);
      g.globalAlpha = a * b * b; g.drawImage(glow(u > 0.6 ? GOLD : base), h[0] - z / 2, h[1] - z / 2, z, z);
    }
    g.globalAlpha = 1;
    for (const l of Object.values(lines)) {
      g.strokeStyle = `rgba(${l.c},${(l.a * 0.42).toFixed(3)})`; g.lineWidth = 3; g.stroke(l.far);
      g.strokeStyle = `rgba(${l.c},${l.a.toFixed(3)})`; g.lineWidth = 5; g.stroke(l.near);
    }
    return alive;
  }
  function start(box) {
    const my = ++run;
    if (cv) cv.remove();
    cv = document.createElement("canvas"); cv.id = "fireworks"; cv.width = W * K; cv.height = H * K;
    cv.style.cssText = `position:absolute;left:0;bottom:0;width:${W}px;height:${H}px;pointer-events:none;z-index:-1;`;
    box.prepend(cv);
    const g = cv.getContext("2d");
    let shells = [], t0 = 0, last = 0, next = 0.2, side = 0;
    const step = (now) => {
      if (my !== run) return;
      if (ST.screen !== "ending" || !ST.fin) { cv.remove(); cv = null; return; } // 次の画面へ移ったら終わり
      requestAnimationFrame(step);
      if (!t0) t0 = now;
      if (last && now - last < 30) return; // 1秒30コマ。残りは紙吹雪と炎に回す
      last = now;
      const t = (now - t0) / 1000;
      if (t >= next) { // 左 → 右 → まん中の上、の順に上げる。ときどき2発重ねる
        const spot = () => { const k = side++ % 3; return k === 2 ? [R(760, 1160), R(400, 520)] : [k ? R(1390, 1700) : R(220, 530), R(440, 800)]; };
        const [x, y] = spot(); shells.push(shell(t, x, y, R(900, 1120)));
        if (Math.random() < 0.35) { const [x2, y2] = spot(); shells.push(shell(t + 0.35, x2, y2, R(720, 900))); }
        next = t + R(0.9, 1.5);
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(K, 0, 0, K, 0, 0); g.globalCompositeOperation = "lighter"; g.lineCap = "butt";
      shells = shells.filter((s) => draw(g, s, t - s.at));
      g.globalCompositeOperation = "source-over";
    };
    requestAnimationFrame(step);
  }
  // 画面の切り替えの写しに、今の花火を写す
  function copyTo(ghost) { const c = ghost.querySelector("#fireworks"); if (c && cv) try { c.getContext("2d").drawImage(cv, 0, 0); } catch (e) {} }
  return { start, copyTo };
})();
