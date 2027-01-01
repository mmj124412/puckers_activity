/* 퍽커스 유니폼 입체 보기: 투명 마네킹이 입은 모양을 그대로 돌려 본다 (외부 라이브러리 없음) */
(function () {
  'use strict';
  var VS = '#version 300 es\nin vec3 p;in vec3 n;in vec2 uv;in vec2 ao;uniform mat4 mvp;uniform mat3 rot;uniform vec3 off;out vec3 vn;out vec2 vu;out vec2 va;out vec3 vp;void main(){vn=rot*n;vu=uv;va=ao;vp=rot*(p+off);gl_Position=mvp*vec4(p+off,1.);}';
  var FS = '#version 300 es\nprecision highp float;in vec3 vn;in vec2 vu;in vec2 va;in vec3 vp;uniform sampler2D tex;uniform vec2 cloth;uniform vec3 inside;uniform float eye;uniform float dark;out vec4 o;' +
    'vec3 L(vec3 c){return pow(c,vec3(2.2));}' +
    'void main(){vec3 v=normalize(vec3(0.,0.,eye)-vp),n=normalize(vn);float dv=dot(n,v);bool f=gl_FrontFacing||dv>-.02-min(1.6*fwidth(dv),.2);if(!f)n=-n;' +
    /* 천의 짜임: 가까이 볼 때만 보이게 */
    'vec2 w=vu*cloth;vec2 fw=fwidth(w);float k=1.-smoothstep(.25,.7,max(fw.x,fw.y));float kn=0.;if(k>0.){vec2 g=vec2(w.x+.5*mod(floor(w.y),2.),w.y);vec2 q=fract(g)-.5;kn=k*(1.-smoothstep(.10,.34,length(q)));}' +
    '' +
    'float a=f?va.x:va.y;a=mix(a,1.,.06);' +
    'vec3 c=f?L(texture(tex,vu).rgb):inside;c*=1.-kn*(dark>.5?.42:.13);' +
    'vec3 k1=normalize(vec3(-.55,.62,.62)),k2=normalize(vec3(.80,.12,.50)),k3=normalize(vec3(.15,.55,-.80));' +
    'float d1=max(dot(n,k1),0.),d2=max(dot(n,k2),0.),d3=max(dot(n,k3),0.);' +
    'float sky=.5+.5*n.y;vec3 amb=mix(vec3(.60,.60,.62),vec3(1.,1.,1.02),sky);' +
    'float s1=smoothstep(.12,.75,a);' +
    'float gz=pow(max(dot(n,normalize(vec3(-.92,.18,.35))),0.),1.5);vec3 lit=amb*a*(dark>.5?.44:.39)+vec3(1.,.995,.985)*pow(d1,1.15)*s1*(dark>.5?1.0:.88)+vec3(.95,.98,1.)*d2*s1*(dark>.5?.42:.12)+gz*s1*(dark>.5?.42:.05)+d3*.12*a;' +
    'vec3 r=c*lit;' +
    'float fr=pow(1.-max(dot(n,v),0.),3.2);vec3 h=normalize(k1+v);float sp=pow(max(dot(n,h),0.),14.)*s1;vec3 h2=normalize(k2+v);float sp2=pow(max(dot(n,h2),0.),10.)*s1;' +
    'float sh=dark>.5?1.:.18;if(!f)sh*=.25;' +
    'r+=sh*(sp*.050+sp2*.030+gz*.010+fr*.060*(.35+.65*sky))*(1.-.5*kn)*a;' +
    'r=r/(1.+max(max(r.r,max(r.g,r.b))-.86,0.)*.9);' +
    'o=vec4(pow(clamp(r,0.,1.),vec3(1./2.2)),1.);}';
  var here = (document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, '');
  var VER = '?v=4';
  /* 확인용으로 입체 화면을 새로 열지 않는다. 많이 열면 브라우저가 쓰던 것을 꺼 버린다 */
  function ok() { return !!(window.DecompressionStream && window.WebGL2RenderingContext && engine()); }
  var meshCache = {};
  function loadMesh(name) {
    return meshCache[name] || (meshCache[name] = fetch(here + name + '.bin' + VER).then(function (r) {
      if (!r.ok) throw new Error('mesh ' + r.status);
      return r.arrayBuffer();
    }).then(function (b) {
      var u = new Uint8Array(b);
      if (u[0] !== 0x1f || u[1] !== 0x8b) return b;               /* 서버가 이미 푼 경우 */
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }).then(decode).catch(function (e) { delete meshCache[name]; throw e; }));
  }
  function decode(buf) {
    var h = new DataView(buf), nw = h.getUint32(0, true), nv = h.getUint32(4, true), nt = h.getUint32(8, true), o = 40, u8 = new Uint8Array(buf), lo = [], hi = [], i, k;
    for (i = 0; i < 3; i++) { lo[i] = h.getFloat32(16 + i * 4, true); hi[i] = h.getFloat32(28 + i * 4, true); }
    function dl(n) { var r = new Uint16Array(n), a = 0; for (var j = 0; j < n; j++) { a = (a + u8[o + j] + (u8[o + n + j] << 8)) & 65535; r[j] = a; } o += 2 * n; return r; }
    var P = new Float32Array(nw * 3), N = new Float32Array(nw * 3);
    for (k = 0; k < 3; k++) { var q = dl(nw); for (i = 0; i < nw; i++) P[i * 3 + k] = lo[k] + (hi[k] - lo[k]) * q[i] / 65535; }
    var A = u8.subarray(o, o + nw); o += nw; var B = u8.subarray(o, o + nw); o += nw;
    var pi = dl(nv), U = dl(nv), V = dl(nv), T = dl(nt * 3);
    for (i = 0; i < T.length; i += 3) {
      var a = pi[T[i]] * 3, b = pi[T[i + 1]] * 3, c = pi[T[i + 2]] * 3;
      var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      var x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      [a, b, c].forEach(function (m) { N[m] += x; N[m + 1] += y; N[m + 2] += z; });
    }
    var D = new Float32Array(nv * 10);
    for (i = 0; i < nv; i++) {
      var m = pi[i], l = Math.hypot(N[m * 3], N[m * 3 + 1], N[m * 3 + 2]) || 1;
      for (k = 0; k < 3; k++) { D[i * 10 + k] = P[m * 3 + k]; D[i * 10 + 3 + k] = N[m * 3 + k] / l; }
      D[i * 10 + 6] = U[i] / 65535; D[i * 10 + 7] = V[i] / 65535; D[i * 10 + 8] = A[m] / 255; D[i * 10 + 9] = B[m] / 255;
    }
    return { data: D, idx: T };
  }
  var SHAPE = {
    jersey: { cloth: [520, 636], fit: [106, 90], off: [[0, 0, 0]] },
    stocking: { cloth: [250, 300], fit: [70, 98], off: [[-15, 0, 0], [15, 0, 0]] }
  };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  /* 한 칸에 여러 벌: 자리(x, y)와 전체 크기는 cm */
  var SCENE = {
    fullset: { box: [212, 164], items: [['stocking', 'black', -53, 42], ['game', 'black', -53, -41], ['stocking', 'white', 53, 42], ['game', 'white', 53, -41]] },
    blackset: { box: [112, 168], items: [['stocking', 'black', 0, 43.5], ['game', 'black', 0, -40]] },
    whiteset: { box: [112, 168], items: [['stocking', 'white', 0, 43.5], ['game', 'white', 0, -40]] },
    'practice-both': { box: [156, 162], items: [['practice', 'black', -25, -35], ['practice', 'white', 25, 35]] },
    'stocking-both': { box: [150, 104], items: [['stocking', 'black', -36, 0], ['stocking', 'white', 36, 0]] },
    'shop-tile': { box: [168, 112], items: [['game', 'black', -31, -11], ['game', 'white', 31, 11]] },
    'game-wide': { box: [214, 92], items: [['game', 'black', -54, 0], ['game', 'white', 54, 0]] },
    'practice-wide': { box: [214, 92], items: [['practice', 'black', -54, 0], ['practice', 'white', 54, 0]] }
  };
  /* 그리는 엔진은 화면에 하나만 두고, 칸마다 그 그림을 옮겨 담는다.
     휴대폰은 입체 화면을 여러 개 열면 먼저 연 것을 꺼 버리기 때문이다. */
  var E3 = null, tried = false, views = [];
  function engine() {
    if (tried) return E3;
    tried = true;
    var cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) return null;
    var G, meshes = {}, texs = {}, dead = false;
    function init() {
      G = { p: gl.createProgram(), u: {} };
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(G.p, x); });
      ['p', 'n', 'uv', 'ao'].forEach(function (a, i) { gl.bindAttribLocation(G.p, i, a); });
      gl.linkProgram(G.p);
      if (!gl.getProgramParameter(G.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(G.p));
      ['mvp', 'rot', 'off', 'tex', 'cloth', 'inside', 'eye', 'dark'].forEach(function (u) { G.u[u] = gl.getUniformLocation(G.p, u); });
      meshes = {}; texs = {};
    }
    try { init(); } catch (e) { return null; }
    function keep(box, key, make) { return box[key] || (box[key] = make().catch(function (e) { delete box[key]; throw e; })); }
    function mesh(name) {
      return keep(meshes, name, function () {
        return loadMesh(name).then(function (m) {
          var va = gl.createVertexArray(); gl.bindVertexArray(va);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
          [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 2, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); });
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
          return { va: va, n: m.idx.length, name: name };
        });
      });
    }
    /* small: 작은 칸은 무늬를 절반 크기로 올려 기억 공간을 아낀다 */
    function tex(name, small) {
      return keep(texs, name + (small ? '-s' : ''), function () {
        return new Promise(function (res, rej) {
          var im = new Image(); im.decoding = 'async'; im.crossOrigin = 'anonymous';
          im.onload = function () {
            var src = im;
            if (small) { src = document.createElement('canvas'); src.width = im.naturalWidth >> 1; src.height = im.naturalHeight >> 1; var c = src.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, src.width, src.height); }
            var t = gl.createTexture(), ext = gl.getExtension('EXT_texture_filter_anisotropic'); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
            res(t);
          };
          im.onerror = function () { rej(new Error('tex')); };
          im.src = here + name + '.webp' + VER;
        });
      });
    }
    function render(out, ctx, S, margin) {
      var W = out.width, H = out.height;
      if (dead) return false;
      if (cv.width < W) cv.width = W;
      if (cv.height < H) cv.height = H;
      gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(G.p);
      var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
      /* 돌림: 세로축 회전 뒤 눈높이만큼 기울이기 */
      var R = [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
      var E = 330, hh = Math.max(S.box[1] / 2, S.box[0] / 2 * H / W) * margin / S.zoom, f = E / hh, n = 60, r = 700, z1 = -(r + n) / (r - n), z2 = -2 * r * n / (r - n), a = H / W;
      S.items.forEach(function (it) {
        var sh = SHAPE[it.mesh.name], black = it.color === 'black', M = [f * a * R[0], f * R[1], z1 * R[2], -R[2], f * a * R[3], f * R[4], z1 * R[5], -R[5], f * a * R[6], f * R[7], z1 * R[8], -R[8], 0, 0, -z1 * E + z2, E];
        for (var c = 0; c < 16; c += 4) { M[c] += it.x / hh * a * M[c + 3]; M[c + 1] -= it.y / hh * M[c + 3]; }   /* 제자리에서 돌도록 화면에서 옮긴다 */
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(G.u.mvp, false, M); gl.uniformMatrix3fv(G.u.rot, false, R); gl.uniform1f(G.u.eye, E);
        gl.uniform2fv(G.u.cloth, sh.cloth); gl.uniform1f(G.u.dark, black ? 1 : 0);
        gl.uniform3fv(G.u.inside, black ? [.085, .085, .09] : [.60, .60, .615]);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.uniform1i(G.u.tex, 0); gl.bindVertexArray(it.mesh.va);
        sh.off.forEach(function (o) { gl.uniform3fv(G.u.off, o); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0); });
      });
      ctx.clearRect(0, 0, W, H); ctx.drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H);
      return true;
    }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; });
    cv.addEventListener('webglcontextrestored', function () { dead = false; init(); views.forEach(function (v) { v.reload(); }); });
    return (E3 = { mesh: mesh, tex: tex, render: render, lost: function () { return dead; } });
  }
  function mount(host, opt) {
    opt = opt || {};
    var eng = ok() && E3;
    if (!eng) return null;
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.className = 'pk3d-canvas'; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
    var S = { yaw: 0, pitch: 0, zoom: 1, vy: 0, auto: false, anim: null, raf: 0, last: 0, type: '', color: '', items: null, box: null }, ptr = {}, pinch = 0, req = 0, seen = true, moved = 0;
    function draw() {
      if (!S.items || !host.clientWidth || !host.clientHeight) return;
      var d = opt.dpr || Math.min(window.devicePixelRatio || 1, opt.small ? 2 : 2.5), w = Math.max(1, Math.round(host.clientWidth * d)), h = Math.max(1, Math.round(host.clientHeight * d));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      if (eng.render(cv, ctx, S, opt.margin || 1.06) && opt.onview) opt.onview(S.yaw * 180 / Math.PI, S.pitch * 180 / Math.PI);
    }
    function tick(t) {
      S.raf = 0; if (!seen) { S.last = 0; return; }
      var dt = Math.min(.05, (t - (S.last || t)) / 1000), more = false; S.last = t;
      if (S.anim) {
        var q = Math.max(0, Math.min(1, (t - S.anim.t) / S.anim.d)), e = ease(q); S.anim.k.forEach(function (k) { S[k[0]] = k[1] + (k[2] - k[1]) * e; });
        if (q < 1) more = true; else S.anim = null;
      } else if (!Object.keys(ptr).length) {
        if (S.auto) { S.yaw -= .55 * dt; more = true; }
        if (Math.abs(S.vy) > .02) { S.yaw += S.vy * dt; S.vy *= Math.exp(-4.2 * dt); more = true; }
      }
      draw(); if (more) kick(); else S.last = 0;
    }
    function kick() { if (!S.raf && seen) S.raf = requestAnimationFrame(tick); }
    function to(yaw, pitch, zoom, ms) {
      var k = []; S.vy = 0;
      if (yaw != null) { var d = (yaw * Math.PI / 180 - S.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; k.push(['yaw', S.yaw, S.yaw + d]); }
      if (pitch != null) k.push(['pitch', S.pitch, pitch * Math.PI / 180]);
      if (zoom != null) k.push(['zoom', S.zoom, Math.max(1, Math.min(3.2, zoom))]);
      if (ms === 0) { k.forEach(function (x) { S[x[0]] = x[2]; }); S.anim = null; draw(); return; }
      S.anim = { t: performance.now(), d: ms || 750, k: k }; kick();
    }
    function auto(v) { if (S.auto === !!v) return; S.auto = !!v; if (opt.onauto) opt.onauto(S.auto); kick(); }
    /* 손으로는 좌우로만 돌린다. 위아래로 밀면 화면이 그대로 넘어간다 */
    host.style.touchAction = 'pan-y';
    host.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button')) return;
      auto(false); S.anim = null; S.vy = 0; moved = 0; ptr[e.pointerId] = [e.clientX, e.clientY, e.timeStamp]; pinch = 0;
      try { host.setPointerCapture(e.pointerId); } catch (er) {} if (opt.ongrab) opt.ongrab(true);
    });
    host.addEventListener('pointermove', function (e) {
      var p = ptr[e.pointerId]; if (!p) return; var ids = Object.keys(ptr);
      if (ids.length > 1) {
        ptr[e.pointerId] = [e.clientX, e.clientY, e.timeStamp]; var a = ptr[ids[0]], b = ptr[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && !opt.small) S.zoom = Math.max(1, Math.min(3.2, S.zoom * d / pinch)); pinch = d; kick(); return;
      }
      var dx = e.clientX - p[0], dt = Math.max(8, e.timeStamp - p[2]) / 1000, g = 3.6 / Math.max(260, Math.min(host.clientWidth, 620)) / Math.sqrt(S.zoom);
      S.yaw += dx * g; moved += Math.abs(dx);
      S.vy = .6 * S.vy + .4 * dx * g / dt; ptr[e.pointerId] = [e.clientX, e.clientY, e.timeStamp]; kick();
    });
    function up(e) {
      var p = ptr[e.pointerId]; if (!p) return; delete ptr[e.pointerId]; pinch = 0;
      if (e.timeStamp - p[2] > 80 || Object.keys(ptr).length) S.vy = 0;
      S.vy = Math.max(-9, Math.min(9, S.vy));
      if (opt.ongrab) opt.ongrab(false); kick();
    }
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    /* 돌린 손짓이 상품 누르기로 이어지지 않게 */
    host.addEventListener('click', function (e) { if (moved > 8) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true);
    if (!opt.small) host.addEventListener('dblclick', function () { to(null, null, S.zoom > 1.2 ? 1 : 2, 350); });
    if (!opt.small) host.addEventListener('wheel', function (e) { if (!e.ctrlKey) return; e.preventDefault(); S.zoom = Math.max(1, Math.min(3.2, S.zoom * Math.exp(-e.deltaY * .01))); kick(); }, { passive: false });
    if (window.ResizeObserver) new ResizeObserver(kick).observe(host); else window.addEventListener('resize', kick);
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { seen = en[en.length - 1].isIntersecting; kick(); }, { rootMargin: '60px' }).observe(host);
    /* set('game', 'black') 한 벌, set('blackset') 여러 벌 */
    function set(type, color) {
      var id = ++req, sc = SCENE[type], list = sc ? sc.items : [[type, color, 0, 0]]; S.type = type; S.color = color || '';
      return Promise.all(list.map(function (i) {
        return Promise.all([eng.mesh(i[0] === 'stocking' ? 'stocking' : 'jersey'), eng.tex(i[0] + '-' + i[1], opt.small)]).then(function (r) { return { mesh: r[0], tex: r[1], color: i[1], x: i[2], y: i[3] }; });
      })).then(function (r) {
        if (id !== req) return; if (eng.lost()) throw new Error('context'); S.items = r; S.box = sc ? sc.box : SHAPE[r[0].mesh.name].fit; draw(); kick();
      });
    }
    var v = { set: set, to: to, auto: auto, zoom: function (k) { to(null, null, S.zoom * k, 260); }, get state() { return S; }, draw: draw, canvas: cv, reload: function () { S.items = null; if (S.type) set(S.type, S.color).catch(function () {}); } };
    views.push(v);
    return v;
  }
  window.PK3D = { ok: ok, mount: mount };
})();
