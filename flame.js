// 炎の背景を動かす（2026/12/24 Ryotaさん「炎が揺らめくような演出に」）
// 炎の絵（flame-live.jpg：flame-bg.jpg から止まった火の粉を消したもの）を、画面の描画装置（WebGL）で少しずつ上へ流しながらゆがめる。
// 動画は使わない。使えない端末や、描くのが追いつかない端末では、元の止まった絵（flame-bg.jpg）のまま
const Flame = (() => {
  const W = 1920, H = 1480; // 大画面の座標。1080 より上の 400 は、iPad の上の余り（絵を上下逆につないで黒へ消す）
  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform sampler2D img; uniform float t; uniform vec2 res;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return n(p)*.6+n(p*2.1+7.)*.28+n(p*4.3+3.)*.12; }
vec3 pic(vec2 q){ q.y=q.y<0.?-q.y:q.y; q.y=q.y>.998?1.996-q.y:q.y; q.x=abs(q.x); q.x=q.x>1.?2.-q.x:q.x; return texture2D(img,q).rgb; }
vec3 flow(vec2 q,float ph,float s,float a){
  vec2 w=vec2(fb(vec2(q.x*7.+s,q.y*5.+t*.75))-.5, fb(vec2(q.x*6.+9.+s,q.y*4.+t*.6))-.5);
  return pic(q+vec2(w.x*.075,w.y*.06)*a+vec2((n(vec2(q.x*5.+s,t*.3))-.5)*.03,.11)*a*(ph-.5));
}
float spark(vec2 q,float sc,float sp,float seed){
  vec2 g=vec2(q.x*sc*1.78,q.y*sc+t*sp); g.x+=sin(g.y*1.3+seed)*.35+t*.05;
  vec2 c=floor(g); float r=h(c+seed); if(r<.76) return 0.;
  vec2 o=vec2(h(c+seed+1.7),h(c+seed+4.1))*.6+.2; vec2 d=(fract(g)-o)*vec2(1.5,.75);
  return smoothstep(.075,.0,length(d))*(.45+.55*sin(t*(3.+r*5.)+r*40.));
}
void main(){
  vec2 q=vec2(gl_FragCoord.x/res.x, 1.-gl_FragCoord.y/res.y); q.y=(q.y*1480.-400.)/1080.;
  float a=smoothstep(.05,.85,q.y)*.85+.15;
  float p1=fract(t/2.6),p2=fract(t/2.6+.5),k=abs(p1*2.-1.);
  vec3 c=mix(flow(q,p1,0.,a),flow(q,p2,31.,a),k);
  float l=max(c.r,max(c.g,c.b));
  c*=1.+(fb(vec2(q.x*3.,q.y*2.+t*.9))-.47)*1.1*smoothstep(.12,.6,l)+.06*sin(t*5.3)*sin(t*2.1)*l;
  float e=spark(q,7.,.75,2.)+spark(q,11.,1.2,11.)*.8+spark(q,17.,1.7,23.)*.6;
  c+=vec3(1.,.5,.2)*max(e,0.)*(.25+.75*smoothstep(-.3,1.,q.y));
  c*=q.y<0.?max(0.,1.+q.y*2.7):1.;
  gl_FragColor=vec4(c,1.);
}`;
  let cv = null, gl = null, ut, ur, ok = false, last = 0, slow = 0, cnt = 0, level = 0;
  const SIZES = [1440, 1080, 720];
  const t0 = performance.now();
  function size() { cv.width = SIZES[level]; cv.height = Math.round(SIZES[level] * H / W); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(ur, cv.width, cv.height); }
  function stop() { ok = false; if (cv) cv.remove(); document.body.classList.remove("live-flame"); }
  function draw() { if (!ok) return; gl.uniform1f(ut, (performance.now() - t0) / 1000 % 3600); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function loop(now) {
    if (!ok) return;
    requestAnimationFrame(loop);
    if (document.hidden || !Flame.visible()) { last = 0; return; } // 動画・真っ黒・スタンバイ画像の間は休む
    if (last && now - last < 30) return; // 1秒に約30コマ
    // 描くのが追いつかなければ、細かさを下げる。それでもだめなら止まった絵に戻す
    if (last) { cnt++; if (now - last > 60) slow++; if (cnt >= 90) { if (slow > 45) { if (level < SIZES.length - 1) { level++; size(); } else { stop(); return; } } cnt = slow = 0; } }
    last = now; draw();
  }
  function start(panel) {
    const im = new Image();
    im.onload = () => {
      try {
        cv = document.createElement("canvas"); cv.id = "flame-live"; gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false });
        if (!gl) return;
        const pr = gl.createProgram();
        [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s); });
        gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("link"); gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
        ut = gl.getUniformLocation(pr, "t"); ur = gl.getUniformLocation(pr, "res"); size();
        cv.addEventListener("webglcontextlost", stop);
        ok = true; draw(); panel.insertBefore(cv, panel.firstChild); document.body.classList.add("live-flame");
        requestAnimationFrame(loop);
      } catch (e) { console.warn("炎は止まった絵で出します", e); stop(); }
    };
    im.src = "flame-live.jpg";
  }
  // 画面の切り替え：前の画面の写しには、今の炎の1コマを写しておく（写しただけの canvas は空になるため）
  function copyTo(ghost) { const g = ghost.querySelector("#flame-live"); if (!g || !ok) return; draw(); try { g.getContext("2d").drawImage(cv, 0, 0); } catch (e) {} }
  return { start, copyTo, draw, visible: () => true, on: () => ok, info: () => ({ ok, w: cv && cv.width }) };
})();

// ランキングで名前が出るときの炎（2026/12/25 Ryotaさん「背景のような炎に近づけたい」）
// 背景と同じ炎の絵で、枠ごと包んで一気に燃え上がらせる（同日「もっと枠ごと燃えるようなイメージ」「ゆらめくというより燃え盛る炎」）。使えない端末では、前の光の粒（sparkle.js）のまま
const FlameBurst = (() => {
  const LEN = 1.1; // 燃え上がってから消えるまでの秒数
  const PAD = { x: 140, up: 200, down: 80 }, K = 0.85; // 枠の内側から、炎がはみ出してよい幅。K：描く細かさ（iPad の負担を減らす）
  const VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D img; uniform float t,seed; uniform vec2 box;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return n(p)*.6+n(p*2.1+7.)*.28+n(p*4.3+3.)*.12; }
// 絵の右下・左下の、炎が濃いところだけを使う
vec3 pic(vec2 q,float side){ float x=abs(fract(q.x*.5)*2.-1.); x=side<.5?x*.2:1.-x*.22; return texture2D(img,vec2(x,.995-clamp(q.y,0.,1.)*.3)).rgb; }
void main(){
  vec2 px=vec2(v.x*(box.x+280.)-140.,v.y*(box.y+280.)-80.); // 枠の内側の左下を0とした位置（上が正）
  vec2 q=px/150.;
  vec2 w=vec2(fb(vec2(q.x*4.2+seed,q.y*2.1-t*8.))-.5,fb(vec2(q.x*3.8+9.+seed,q.y*1.8-t*7.))-.5);
  vec2 a=vec2(q.x*1.25+seed*.37,q.y*.5+.18)+w*vec2(.2,.32);
  float p1=fract(t*3.2),p2=fract(t*3.2+.5),k=abs(p1*2.-1.);
  vec3 c1=max(pic(a-vec2(0.,(p1-.5)*.6),0.),pic(a*1.13+vec2(.31,-(p1-.5)*.6),1.));
  vec3 c2=max(pic(a+vec2(.17,-(p2-.5)*.6),0.),pic(a*1.13+vec2(.63,-(p2-.5)*.6),1.));
  vec3 c=mix(c1,c2,k);
  // 枠の内側からどれだけ離れているか（0＝内側、1＝はみ出してよい端）。上へは長く、横と下へは短く
  // 端は大きくうねらせ、まっすぐな切れ目を見せない
  float tip=fb(vec2(q.x*7.+seed*2.,q.y*1.1-t*8.)); tip=tip*.65+n(vec2(q.x*15.+seed,q.y*2.4-t*11.))*.35; // 細く尖った先
  vec2 z=px+vec2(fb(vec2(q.y*5.-t*8.+seed,q.x*1.4))-.5,(tip-.5)*1.5)*vec2(90.,mix(70.,190.,clamp(px.y/box.y,0.,1.)));
  vec2 o=max(vec2(max(-z.x,z.x-box.x)/140.,z.y>box.y?(z.y-box.y)/200.:-z.y/80.),0.);
  float far=length(o);
  // 勢い：0.16秒で枠の外まではじけ、0.55秒まで燃え盛り、そこから下から上へ一気に抜けて消える（同日「引き際をシュッと」）
  float up=1.-pow(1.-clamp(t/.13,0.,1.),3.), down=pow(clamp((t-.54)/.46,0.,1.),1.5);
  float g=fb(vec2(q.x*5.2+seed+w.x*1.4,q.y*1.15-t*8.5));
  float lift=down*4.2*(1.-clamp((px.y+40.)/(box.y+170.),0.,1.)); // 下ほど先に消える＝上へ抜ける
  float e=up*1.35-down*2.1-lift-far*2.5*(1.-.35*down)+(g-.5)*2.6;
  float m=smoothstep(0.,mix(.42,.3,down),e)*up*(1.-smoothstep(1.,1.1,t));
  // 色：縁は深い赤、芯は白く焼ける（同日「炎が優しい気がする」「もっと細かい」）。明るさの差を大きく付ける
  float d=smoothstep(.3,.66,g+.1-.1*down);
  float l=dot(c,vec3(.42,.5,.3)), heat=clamp((.12+l*1.15)*(.35+.85*d)*mix(1.45,1.2,smoothstep(.1,.6,t))*(1.+.2*sin(t*53.+seed)*sin(t*31.))-(1.-m)*.3,0.,1.6);
  heat*=.35+.65*up;
  c=vec3(smoothstep(.02,.55,heat),pow(smoothstep(.22,1.5,heat),1.35)*.96,pow(smoothstep(1.05,1.75,heat),1.5)*.7);
  float al=clamp(max(c.r,max(c.g,c.b))*.95,0.,1.);
  // 飛び散る火の粉
  vec2 s=vec2(q.x*3.4+sin(q.y*2.+seed)*.3,q.y*2.6-t*13.); vec2 sc=floor(s); float sr=h(sc+seed);
  float sp=sr>.6?smoothstep(.1,0.,length((fract(s)-vec2(h(sc+3.1),h(sc+7.7))*.6-.2)*vec2(1.3,.55))):0.;
  sp*=up*(1.-smoothstep(.7,1.1,t));
  vec2 ed=min(v,1.-v)*vec2(box.x+280.,box.y+280.); float edge=smoothstep(0.,45.,min(ed.x,ed.y));
  gl_FragColor=(vec4(c,al)*m+vec4(1.,.62,.22,.6)*sp)*edge;
}`;
  let cv = null, gl = null, u = {}, state = "", run = 0;
  function prep() {
    if (state) return; state = "wait";
    const im = new Image();
    im.onerror = () => { state = "no"; };
    im.onload = () => {
      try {
        cv = document.createElement("canvas"); gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
        if (!gl) throw new Error("webgl");
        const pr = gl.createProgram();
        [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s); });
        gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("link"); gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
        ["t", "box", "seed"].forEach((k) => { u[k] = gl.getUniformLocation(pr, k); });
        cv.addEventListener("webglcontextlost", () => { state = "no"; cv.remove(); });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); // 隣の枠の炎と重なっても、つなぎ目を見せない
        cv.width = 1226; cv.height = 806; draw(0.3, [{ l: 0, t: 0, w: 660, h: 150 }], -PAD.x, -PAD.up); gl.finish(); // 本番の瞬間に引っかからないよう、先に1回描いておく
        state = "ok";
      } catch (e) { console.warn("名前の炎は光の粒で出します", e); state = "no"; }
    };
    im.src = "flame-live.jpg";
  }
  function draw(t, rects, x0, y0) {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    rects.forEach((r, i) => {
      const vw = Math.round((r.w + PAD.x * 2) * K), vh = Math.round((r.h + PAD.up + PAD.down) * K);
      gl.viewport(Math.round((r.l - PAD.x - x0) * K), cv.height - Math.round((r.t - PAD.up - y0) * K) - vh, vw, vh);
      gl.uniform1f(u.t, t); gl.uniform2f(u.box, r.w, r.h); gl.uniform1f(u.seed, i * 1.73 + 0.4); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }
  // box：ランキングの行を入れる箱（1920×1080）、rects：燃やす枠の内側、at：何秒後に燃え上がるか
  function start(box, rects, at) {
    const my = ++run;
    setTimeout(() => {
      if (my !== run) return;
      if (state !== "ok") { startSparkles(); return; } // 光の粒は data-delay の時刻まで自分で待つ
      const x0 = Math.min(...rects.map((r) => r.l)) - PAD.x, y0 = Math.min(...rects.map((r) => r.t)) - PAD.up;
      const w = Math.max(...rects.map((r) => r.l + r.w)) + PAD.x - x0, h = Math.max(...rects.map((r) => r.t + r.h)) + PAD.down - y0;
      const cw = Math.round(w * K), ch = Math.round(h * K); if (cv.width !== cw) cv.width = cw; if (cv.height !== ch) cv.height = ch; // 同じ大きさなら作り直さない
      gl.clear(gl.COLOR_BUFFER_BIT); // 前の炎を残さない
      cv.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;width:${w}px;height:${h}px;pointer-events:none;z-index:10;`;
      box.appendChild(cv);
      const t0 = performance.now() + Math.max(0, at * 1000 - 750); // 0.8秒前に用意しているぶんを待つ
      const step = () => {
        if (my !== run || !cv.isConnected) return;
        const t = (performance.now() - t0) / 1000;
        if (t >= LEN) { cv.remove(); return; }
        if (t >= 0) draw(t, rects, x0, y0);
        requestAnimationFrame(step);
      };
      step();
    }, 800);
  }
  return { prep, start, draw, info: () => state };
})();
