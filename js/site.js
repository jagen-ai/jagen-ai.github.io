/* Jagen AI site effects. Our own code: no libraries, no cookies, no tracking.
   Everything degrades gracefully: without JS or WebGL the page is complete. */
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* ---------- 1. WebGL field: flowing "agreement lines" ---------- */
  function field(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `
      precision highp float;
      uniform vec2 r; uniform float t; uniform vec2 m; uniform float s;
      // value noise
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
      void main(){
        vec2 uv=gl_FragCoord.xy/r.y;
        vec2 mp=m*vec2(r.x/r.y,1.);
        float ca=cos(-.61),sa=sin(-.61);                    // -35 degrees, the handshake angle
        vec2 q=mat2(ca,-sa,sa,ca)*uv;
        float warp=fbm(uv*1.6+vec2(t*.05,-t*.03))*1.4;
        float d=length(uv-mp);
        float pull=.10*exp(-d*d*9.)*s;                      // the pointer bends the lines
        float y=q.y*15.+warp*3.+pull*30.;
        float px=15./r.y*(1.+warp*.6);                     // one screen pixel, in line units
        float l=1.-smoothstep(.0,1.6,abs(fract(y)-.5)/px);
        float fade=smoothstep(.0,.9,uv.x/(r.x/r.y)+.15);    // fade in from the left
        float glow=exp(-d*d*6.)*.35*s;
        vec3 bg=mix(vec3(.078,.110,.094),vec3(.090,.247,.165),fbm(uv*.9+t*.02)*.9);
        vec3 lime=vec3(.722,.902,.353), green=vec3(.298,.686,.184);
        vec3 col=bg+mix(green,lime,warp*.6)*l*(.16+.5*fade*fade)+lime*glow*.25;
        gl_FragColor=vec4(col,1.);
      }`;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = k => gl.getUniformLocation(pr, k);
    const ur = U('r'), ut = U('t'), um = U('m'), us = U('s');
    let mx = 0.7, my = 0.5, tx = 0.7, ty = 0.5, str = 0, tstr = 0, visible = true;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    size(); addEventListener('resize', size);
    canvas.parentElement.addEventListener('pointermove', e => {
      const rc = canvas.getBoundingClientRect();
      tx = (e.clientX - rc.left) / rc.width; ty = 1 - (e.clientY - rc.top) / rc.height; tstr = 1;
    });
    canvas.parentElement.addEventListener('pointerleave', () => { tstr = 0; });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
    canvas.classList.add('on');
    const t0 = performance.now();
    const frame = now => {
      if (visible) {
        mx += (tx - mx) * 0.06; my += (ty - my) * 0.06; str += (tstr - str) * 0.04;
        gl.uniform2f(ur, canvas.width, canvas.height);
        gl.uniform1f(ut, reduce ? 8 : (now - t0) / 1000);
        gl.uniform2f(um, mx, my); gl.uniform1f(us, str);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!reduce) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  if (!reduce) document.querySelectorAll('canvas.field').forEach(field);  // reduced motion keeps the still CSS lines

  /* ---------- 2. Headline: letters rise in ---------- */
  document.querySelectorAll('[data-split]').forEach(el => {
    let i = 0;
    const walk = node => [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.append(w); return; }
          const word = document.createElement('span'); word.className = 'w';
          [...w].forEach(ch => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.setProperty('--i', i++); word.append(s); });
          frag.append(word);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    walk(el);
    [...el.querySelectorAll('.w')].forEach(w => w.setAttribute('aria-hidden', 'true'));
    setTimeout(() => el.classList.add('go'), 60);
  });

  /* ---------- 3. Reveal on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  // Anything already on screen at load shows at once: with the margin
  // above, hero text near the bottom of a short window stayed invisible.
  document.querySelectorAll('.reveal').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
    else io.observe(el);
  });

  /* ---------- 4. Statement: words light up as you scroll ---------- */
  document.querySelectorAll('[data-scrub]').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map(w => `<span aria-hidden="true">${w}</span>`).join(' ');
    const spans = [...el.children];
    const upd = () => {
      const rc = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - rc.top) / (rc.height + innerHeight * 0.3)));
      const lit = Math.round(p * spans.length);
      spans.forEach((s, k) => s.classList.toggle('lit', k < lit));
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  });

  /* ---------- 5. Magnetic buttons and tilt cards (mouse only) ---------- */
  if (fine && !reduce) {
    document.querySelectorAll('.btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    document.querySelectorAll('.tilt').forEach(c => {
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', `${x * 100}%`); c.style.setProperty('--my', `${y * 100}%`);
        c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg)`;
      });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });

    /* ---------- 6. Cursor ring ---------- */
    const ring = document.createElement('div'); ring.className = 'cursor'; ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring);
    let cx = -100, cy = -100, rx = -100, ry = -100;
    addEventListener('pointermove', e => { cx = e.clientX; cy = e.clientY; }, { passive: true });
    document.querySelectorAll('a, button').forEach(a => {
      a.addEventListener('pointerenter', () => ring.classList.add('hot'));
      a.addEventListener('pointerleave', () => ring.classList.remove('hot'));
    });
    const loop = () => { rx += (cx - rx) * 0.2; ry += (cy - ry) * 0.2; ring.style.transform = `translate(${rx}px, ${ry}px)`; requestAnimationFrame(loop); };
    loop();
  }

  /* ---------- 7. Header goes solid after the hero ---------- */
  const hdr = document.querySelector('.site-header');
  const onScroll = () => hdr && hdr.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();
