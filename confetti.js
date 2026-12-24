// エンディングの紙吹雪（2026/12/25 Ryotaさん）。左右の下から打ち上げたあと、上から降り続ける
const Confetti = (() => {
  const W = 1920, H = 1480, K = 0.75; // 大画面の座標（1080 より上の 400 は iPad の上の余り）。K：描く細かさ
  const COLORS = ["#ffd54a", "#f5b301", "#fff3c4", "#e53935", "#ff7043", "#ffffff", "#42a5f5", "#66bb6a", "#ec407a"];
  const SHINE = ["#ffd54a", "#f5b301", "#fff3c4", "#ffe9a8", "#ffffff"]; // 花火の間は、金と白だけにする
  const MAX = 380;
  let cv = null, run = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.random() * a.length | 0];
  function piece(x, y, vx, vy) {
    return { x, y, vx, vy, w: R(20, 38), h: R(13, 23), c: pick(ST.fin ? SHINE : COLORS), a: R(0, 6.3), va: R(-4, 4), f: R(0, 6.3), vf: R(5, 12), s: R(0, 6.3), fall: R(150, 270), round: Math.random() < 0.15 };
  }
  function start(box, wait) {
    const my = ++run;
    if (cv) cv.remove();
    cv = document.createElement("canvas"); cv.id = "confetti"; cv.width = W * K; cv.height = H * K;
    cv.style.cssText = `position:absolute;left:0;bottom:0;width:${W}px;height:${H}px;pointer-events:none;z-index:30;`;
    box.appendChild(cv);
    const g = cv.getContext("2d"), ps = [];
    let t0 = 0, last = 0, shots = 0, owed = 0;
    const step = (now) => {
      if (my !== run) return;
      if (ST.screen !== "ending") { cv.remove(); cv = null; return; } // 次の画面へ移ったら終わり
      requestAnimationFrame(step);
      if (!t0) t0 = now + wait;
      const t = (now - t0) / 1000; if (t < 0) return;
      if (last && now - last < 15) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      // 打ち上げ：始めと、0.6秒後・1.3秒後の3回
      while (shots < 3 && t >= [0, 0.6, 1.3][shots]) {
        shots++;
        for (let i = 0; i < 60; i++) { ps.push(piece(-20, H - 60, R(350, 1500), -R(900, 2300))); ps.push(piece(W + 20, H - 60, -R(350, 1500), -R(900, 2300))); }
      }
      // 上から：次の画面へ移るまで、同じ量で降り続ける
      owed += dt * (52);
      while (owed >= 1) { owed--; if (ps.length < MAX) ps.push(piece(R(-60, W + 60), -30, R(-40, 40), R(120, 260))); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.vx -= p.vx * 1.3 * dt; p.vy += (p.fall - p.vy) * 1.5 * dt; // 空気の抵抗で、ひらひら落ちる速さに落ち着く
        p.x += (p.vx + Math.sin(t * 2 + p.s) * 55) * dt; p.y += p.vy * dt; p.a += p.va * dt; p.f += p.vf * dt;
        if (p.y > H + 40 && p.vy > 0) { ps.splice(i, 1); continue; }
        const flip = Math.cos(p.f), c = Math.cos(p.a) * K, s = Math.sin(p.a) * K;
        g.setTransform(c, s, -s * flip, c * flip, p.x * K, p.y * K);
        g.globalAlpha = 0.72 + 0.28 * Math.abs(flip); g.fillStyle = p.c; // 裏返るときに少し暗くして、紙の光り方に見せる
        if (p.round) { g.beginPath(); g.arc(0, 0, p.h * 0.7, 0, 6.3); g.fill(); } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      g.globalAlpha = 1;
    };
    requestAnimationFrame(step);
  }
  // 画面の切り替えの写しに、今の紙吹雪を写す
  function copyTo(ghost) { const g = ghost.querySelector("#confetti"); if (g && cv) try { g.getContext("2d").drawImage(cv, 0, 0); } catch (e) {} }
  return { start, copyTo };
})();
