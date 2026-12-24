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
