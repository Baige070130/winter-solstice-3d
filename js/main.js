import * as THREE from 'three';

/* 冬至 · 3D 长夜
   Three.js 场景：极光夜空、月亮、远山、雪、会冒热气的汤圆碗、轨道光环。 */

const canvas = document.getElementById('scene');
const dragZone = document.getElementById('drag-zone');
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DEFAULTS = {
  fov: 40,
  baseR: 11.0,
  basePhi: 0.085,
  baseTargetY: 0.95,
};

const state = {
  width: window.innerWidth,
  height: window.innerHeight,
  compact: false,
  baseR: DEFAULTS.baseR,
  basePhi: DEFAULTS.basePhi,
  baseTargetY: DEFAULTS.baseTargetY,
  theta: 0,
  phi: DEFAULTS.basePhi,
  targetTheta: 0,
  targetPhi: DEFAULTS.basePhi,
  dragTheta: 0,
  dragPhi: 0,
  pointerX: 0,
  pointerY: 0,
  dragging: false,
  lastX: 0,
  lastY: 0,
  scroll: 0,
  targetScroll: 0,
  time: 0,
  dawn: 0,
  targetDawn: 0,
};

let renderer;
let scene;
let camera;
let clock;
let skyMat;
let starMat;
let moonGroup;
let moonMesh;
let moonGlow;
let moonHalo;
let moonBaseY = 3.3;
let moonBaseScale = 1;
let sunGroup;
let sunMesh;
let sunGlow;
let warmLight;
let hemiLight;
let dirLight;
let bowlGroup;
let bowlCore;
let orbitGroup;
let orbitRingA;
let orbitRingB;
let iceDisc;
let iceRing;
const tangyuan = [];
const steam = [];
const snowLayers = [];

/* ---------- 小工具 ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function canvasTexture(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function makeGlowTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.14, 'rgba(255,255,255,0.82)');
    g.addColorStop(0.34, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeSnowTexture() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(236,246,255,0.95)');
    g.addColorStop(0.62, 'rgba(222,240,255,0.32)');
    g.addColorStop(1, 'rgba(222,240,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeSteamTexture() {
  return canvasTexture(128, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(77);
    for (let i = 0; i < 7; i += 1) {
      const cx = w / 2 + (rng() - 0.5) * 38;
      const cy = 50 + i * 19 + (rng() - 0.5) * 16;
      const r = 20 + rng() * 26;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  });
}

function makeMoonTexture() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f9e9c8');
    bg.addColorStop(0.55, '#efd5a6');
    bg.addColorStop(1, '#e2bf8b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(31415);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 42; i += 1) {
      const x = rng() * w;
      const y = 30 + rng() * (h - 60);
      const r = 4 + rng() * rng() * 38;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const alpha = 0.05 + rng() * 0.11;
      g.addColorStop(0, `rgba(116,84,51,${alpha})`);
      g.addColorStop(0.7, `rgba(112,80,50,${alpha * 0.7})`);
      g.addColorStop(1, 'rgba(112,80,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 90; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      ctx.fillStyle = `rgba(255,246,224,${0.025 + rng() * 0.05})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + rng() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeSoupTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.48, h * 0.46, 4, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0, '#f7c984');
    g.addColorStop(0.35, '#e7a45d');
    g.addColorStop(0.72, '#aa602b');
    g.addColorStop(1, '#6d3919');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'screen';
    const rng = mulberry32(2026);
    for (let i = 0; i < 12; i += 1) {
      const r = 20 + rng() * 60;
      const a = rng() * Math.PI * 2;
      ctx.strokeStyle = `rgba(255,222,164,${0.05 + rng() * 0.07})`;
      ctx.lineWidth = 1.5 + rng() * 2.5;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(a) * 10, h / 2 + Math.sin(a) * 8, r, r * (0.45 + rng() * 0.35), a, 0, Math.PI * 1.4);
      ctx.stroke();
    }
  });
}

/* ---------- 天空 ---------- */
function buildSky() {
  const skyGeo = new THREE.SphereGeometry(150, 64, 32);
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uDawn: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vDir;
      uniform float uTime;
      uniform float uDawn;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float value = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          value += amp * noise(p);
          p = p * 2.03 + vec2(7.1, 3.4);
          amp *= 0.5;
        }
        return value;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = d.y;
        float az = atan(d.x, d.z);

        vec3 col = mix(vec3(0.055, 0.11, 0.20), vec3(0.018, 0.042, 0.105), smoothstep(-0.03, 0.36, elev));
        col = mix(col, vec3(0.005, 0.011, 0.038), smoothstep(0.24, 0.9, elev));

        // 极光：两条缓慢流动的丝带
        float n1 = fbm(vec2(az * 1.9 + uTime * 0.018, elev * 3.1 - uTime * 0.011));
        float curtain1 = smoothstep(0.52, 0.78, n1) * smoothstep(0.08, 0.24, elev) * (1.0 - smoothstep(0.48, 0.86, elev));
        vec3 aurora1 = mix(vec3(0.03, 0.55, 0.50), vec3(0.18, 0.27, 0.82), smoothstep(0.35, 0.82, n1));
        col += aurora1 * curtain1 * (0.38 - uDawn * 0.18);

        float n2 = fbm(vec2(az * 2.7 - uTime * 0.020 + 4.0, elev * 4.4 + uTime * 0.008));
        float curtain2 = smoothstep(0.59, 0.85, n2) * smoothstep(0.13, 0.3, elev) * (1.0 - smoothstep(0.54, 0.9, elev));
        col += vec3(0.10, 0.42, 0.43) * curtain2 * 0.22;

        // 地平线薄雾与“一阳”暖色
        float haze = exp(-abs(elev) * 15.0);
        col += vec3(0.12, 0.19, 0.31) * haze * (0.2 - 0.05 * uDawn);
        float low = pow(clamp(1.0 - abs(elev + 0.02), 0.0, 1.0), 9.0);
        col = mix(col, vec3(0.32, 0.11, 0.065), uDawn * low * 0.50);
        col += vec3(1.0, 0.40, 0.16) * uDawn * low * 0.20;

        // 细颗粒抖动，减少暗部色带
        col += (hash21(gl_FragCoord.xy) - 0.5) * 0.012;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -1000;
  scene.add(sky);
}

function buildStars() {
  const count = 1400;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const rng = mulberry32(20261221);
  const cool = new THREE.Color('#b5ceff');
  const warm = new THREE.Color('#ffe0b0');

  for (let i = 0; i < count; i += 1) {
    const azimuth = rng() * Math.PI * 2;
    const yNorm = -0.08 + rng() * 1.02;
    const ring = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const radius = 86 + rng() * 18;
    positions[i * 3] = Math.cos(azimuth) * ring * radius;
    positions[i * 3 + 1] = yNorm * radius;
    positions[i * 3 + 2] = Math.sin(azimuth) * ring * radius;
    sizes[i] = 0.9 + Math.pow(rng(), 2.4) * 2.6;
    phases[i] = rng() * Math.PI * 2;
    const color = cool.clone().lerp(warm, rng() > 0.88 ? 0.85 : rng() * 0.18);
    const brightness = 0.72 + rng() * 0.28;
    colors[i * 3] = color.r * brightness;
    colors[i * 3 + 1] = color.g * brightness;
    colors[i * 3 + 2] = color.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.95 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        vTwinkle = 0.56 + 0.44 * sin(uTime * 1.5 + aPhase);
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * (220.0 / max(1.0, -mvPosition.z));
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uOpacity;
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        if (d > 0.5) discard;
        float core = pow(smoothstep(0.5, 0.0, d), 2.2);
        float halo = smoothstep(0.5, 0.12, d) * 0.3;
        gl_FragColor = vec4(vColor, (core + halo) * vTwinkle * uOpacity);
      }
    `,
  });
  const stars = new THREE.Points(geometry, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -500;
  scene.add(stars);
}

function buildRidge({ z, baseY, minPeak, maxPeak, color, snowColor, snowStrength, seed, segments = 90, width = 190 }) {
  const rng = mulberry32(seed);
  const tops = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = (t - 0.5) * width;
    const wave =
      0.5 +
      0.24 * Math.sin(t * Math.PI * 4.2 + seed) +
      0.16 * Math.sin(t * Math.PI * 11.5 + seed * 0.7) +
      0.11 * Math.sin(t * Math.PI * 23 + seed * 1.3);
    const peak = minPeak + (maxPeak - minPeak) * Math.max(0.08, wave) + (rng() - 0.5) * 0.35;
    tops.push({ x, y: baseY + Math.max(0.2, peak) });
  }
  const positions = [];
  const colors = [];
  const bottomY = baseY - 30;
  const baseColor = new THREE.Color(color);
  const snow = new THREE.Color(snowColor);
  const bottomColor = baseColor.clone().multiplyScalar(0.72);

  function snowColorAt(y) {
    const h = y - baseY;
    const threshold = minPeak + (maxPeak - minPeak) * 0.72;
    const amount = clamp((h - threshold) / ((maxPeak - minPeak) * 0.38 + 0.001), 0, 1) * snowStrength;
    return baseColor.clone().lerp(snow, amount);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = tops[i];
    const b = tops[i + 1];
    const ca = snowColorAt(a.y);
    const cb = snowColorAt(b.y);
    positions.push(a.x, a.y, z, b.x, b.y, z, a.x, bottomY, z);
    positions.push(b.x, b.y, z, b.x, bottomY, z, a.x, bottomY, z);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, bottomColor.r, bottomColor.g, bottomColor.b);
    colors.push(cb.r, cb.g, cb.b, bottomColor.r, bottomColor.g, bottomColor.b, bottomColor.r, bottomColor.g, bottomColor.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  return mesh;
}

function buildMountains() {
  buildRidge({ z: -34, baseY: -8, minPeak: 6.6, maxPeak: 9.2, color: '#12253f', snowColor: '#b5d2ff', snowStrength: 0.56, seed: 11, width: 210 });
  buildRidge({ z: -27, baseY: -8, minPeak: 6.0, maxPeak: 8.0, color: '#0c1c34', snowColor: '#9dbdeb', snowStrength: 0.36, seed: 23, width: 185 });
  buildRidge({ z: -19, baseY: -8, minPeak: 5.4, maxPeak: 6.7, color: '#071326', snowColor: '#7697c4', snowStrength: 0.2, seed: 37, width: 155 });
}

/* ---------- 月亮 / 太阳 ---------- */
function buildLights() {
  hemiLight = new THREE.HemisphereLight(0x8eb6ff, 0x120b07, 1.05);
  scene.add(hemiLight);

  dirLight = new THREE.DirectionalLight(0xa9c5ff, 2.25);
  dirLight.position.set(6.5, 9.5, 6);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 32;
  dirLight.shadow.camera.left = -8;
  dirLight.shadow.camera.right = 8;
  dirLight.shadow.camera.top = 8;
  dirLight.shadow.camera.bottom = -8;
  dirLight.shadow.bias = -0.0006;
  scene.add(dirLight);

  warmLight = new THREE.PointLight(0xffb36d, 28, 10, 2);
  warmLight.position.set(2.1, 0.25, 2.3);
  scene.add(warmLight);

  const rim = new THREE.PointLight(0x6aa6ff, 14, 14, 2);
  rim.position.set(-4.5, 1.4, -4);
  scene.add(rim);
}

function buildMoonAndSun() {
  const moonTexture = makeMoonTexture();
  moonGroup = new THREE.Group();
  moonGroup.position.set(5.8, 3.3, -22);
  scene.add(moonGroup);
  moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 48, 32),
    new THREE.MeshBasicMaterial({ map: moonTexture, color: 0xfff3d6, transparent: true, opacity: 1 })
  );
  moonGroup.add(moonMesh);
  moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xffdfad,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    })
  );
  moonGlow.scale.set(13.5, 13.5, 1);
  // 光晕放在月面后方，让月亮的纹理和轮廓不被加成光洗白
  moonGlow.position.set(0, 0, -2.6);
  moonGroup.add(moonGlow);

  // 第二圈更淡的月晕
  moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0x8baeea,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    })
  );
  moonHalo.scale.set(22, 22, 1);
  moonHalo.position.set(0, 0, -4.5);
  moonGroup.add(moonHalo);

  sunGroup = new THREE.Group();
  sunGroup.position.set(-2.6, -1.8, -24.5);
  scene.add(sunGroup);
  sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 32, 24),
    new THREE.MeshBasicMaterial({ color: 0xffbe79, transparent: true, opacity: 0 })
  );
  sunGroup.add(sunMesh);
  sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xff8e49,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    })
  );
  sunGlow.scale.set(18, 18, 1);
  sunGroup.add(sunGlow);
  sunGroup.visible = false;
}

/* ---------- 地面 / 冰面 ---------- */
function buildGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 150, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0x0a152a,
      roughness: 0.68,
      metalness: 0.28,
      emissive: 0x030812,
      emissiveIntensity: 1,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -2.0, -25);
  ground.receiveShadow = true;
  scene.add(ground);

  iceDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.7, 72),
    new THREE.MeshPhysicalMaterial({
      color: 0x8ab8ff,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    })
  );
  iceDisc.rotation.x = -Math.PI / 2;
  iceDisc.position.set(1.86, -1.988, 0);
  scene.add(iceDisc);

  iceRing = new THREE.Mesh(
    new THREE.RingGeometry(4.66, 4.72, 120),
    new THREE.MeshBasicMaterial({
      color: 0xb1d3ff,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  iceRing.rotation.x = -Math.PI / 2;
  iceRing.position.set(1.86, -1.985, 0);
  scene.add(iceRing);
}

/* ---------- 汤圆碗 ---------- */
function buildBowl() {
  bowlGroup = new THREE.Group();
  bowlGroup.position.set(1.86, -2.0, 0);
  bowlGroup.scale.setScalar(1.25);
  scene.add(bowlGroup);

  bowlCore = new THREE.Group();
  bowlGroup.add(bowlCore);

  const profile = [
    [0.02, 0.02], [0.55, 0.02], [0.82, 0.10], [1.08, 0.34], [1.34, 0.72],
    [1.55, 1.07], [1.64, 1.21], [1.60, 1.27], [1.52, 1.25], [1.32, 0.87],
    [1.07, 0.47], [0.75, 0.24], [0.02, 0.22],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const ceramic = new THREE.MeshPhysicalMaterial({
    color: 0xf3e8db,
    roughness: 0.26,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    side: THREE.DoubleSide,
  });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile, 128), ceramic);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  bowlCore.add(bowl);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf8eee1, roughness: 0.24, metalness: 0.22 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.585, 0.052, 12, 160), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.25;
  rim.castShadow = true;
  bowlCore.add(rim);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a45f, roughness: 0.27, metalness: 0.85, emissive: 0x44280d, emissiveIntensity: 0.28,
  });
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.017, 8, 160), goldMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.72;
  bowlCore.add(band);

  const foot = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.028, 8, 80), new THREE.MeshStandardMaterial({ color: 0xdbc9b4, roughness: 0.35, metalness: 0.08 }));
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 0.035;
  bowlCore.add(foot);

  const soup = new THREE.Mesh(
    new THREE.CircleGeometry(1.46, 96),
    new THREE.MeshPhysicalMaterial({
      map: makeSoupTexture(),
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  soup.rotation.x = -Math.PI / 2;
  soup.position.y = 1.075;
  bowlCore.add(soup);

  const soupEdge = new THREE.Mesh(
    new THREE.TorusGeometry(1.445, 0.011, 6, 128),
    new THREE.MeshBasicMaterial({ color: 0xffd9a2, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  soupEdge.rotation.x = Math.PI / 2;
  soupEdge.position.y = 1.084;
  bowlCore.add(soupEdge);

  const riceMaterials = [
    new THREE.MeshPhysicalMaterial({ color: 0xfff8f0, roughness: 0.16, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.45, sheenColor: 0xffead6 }),
    new THREE.MeshPhysicalMaterial({ color: 0xffe5de, roughness: 0.16, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.45, sheenColor: 0xffe0d8 }),
    new THREE.MeshPhysicalMaterial({ color: 0xebf3e4, roughness: 0.16, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.45, sheenColor: 0xe1f0dc }),
  ];
  const dumplingGeometry = new THREE.SphereGeometry(1, 40, 28);
  const dumplingDefs = [
    { x: 0.0, z: 0.0, r: 0.33, color: 0, phase: 0.0 },
    { x: -0.62, z: 0.13, r: 0.30, color: 1, phase: 1.4 },
    { x: 0.62, z: 0.15, r: 0.29, color: 0, phase: 2.7 },
    { x: -0.33, z: -0.47, r: 0.31, color: 2, phase: 3.1 },
    { x: 0.28, z: -0.50, r: 0.28, color: 0, phase: 4.2 },
    { x: -0.22, z: 0.52, r: 0.29, color: 1, phase: 5.0 },
    { x: 0.45, z: 0.46, r: 0.27, color: 2, phase: 5.9 },
  ];
  for (const def of dumplingDefs) {
    const mesh = new THREE.Mesh(dumplingGeometry, riceMaterials[def.color]);
    mesh.scale.setScalar(def.r);
    mesh.position.set(def.x, 1.16, def.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { baseX: def.x, baseY: 1.16, baseZ: def.z, phase: def.phase, radius: def.r };
    bowlCore.add(mesh);
    tangyuan.push(mesh);
  }

  // 白瓷勺：勺头和长柄轻轻搭在碗沿
  const spoonGroup = new THREE.Group();
  const spoonMat = new THREE.MeshPhysicalMaterial({ color: 0xfbf1e4, roughness: 0.22, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.1 });
  const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 16), spoonMat);
  spoonHead.scale.set(1, 0.18, 0.7);
  spoonHead.castShadow = true;
  spoonGroup.add(spoonHead);
  const spoonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.35, 16), spoonMat);
  spoonHandle.position.set(0.52, 0.52, -0.02);
  spoonHandle.rotation.z = -0.78;
  spoonHandle.castShadow = true;
  spoonGroup.add(spoonHandle);
  spoonGroup.position.set(1.02, 1.2, 0.42);
  spoonGroup.rotation.y = -0.5;
  bowlCore.add(spoonGroup);

  // 热气：一组很淡的精灵，缓缓上升、散开
  const steamTexture = makeSteamTexture();
  const rng = mulberry32(909);
  for (let i = 0; i < 28; i += 1) {
    const material = new THREE.SpriteMaterial({
      map: steamTexture,
      color: 0xfff1db,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.userData = {
      x: (rng() - 0.5) * 1.5,
      z: (rng() - 0.5) * 0.95,
      phase: rng(),
      speed: 0.055 + rng() * 0.075,
      scale: 0.55 + rng() * 0.7,
      rot: (rng() - 0.5) * 0.8,
    };
    sprite.position.set(sprite.userData.x, 1.2, sprite.userData.z);
    bowlGroup.add(sprite);
    steam.push(sprite);
  }
}

function buildOrbit() {
  orbitGroup = new THREE.Group();
  orbitGroup.position.set(1.86, -0.7, 0);
  orbitGroup.scale.setScalar(1.25);
  scene.add(orbitGroup);

  const ringMaterial = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  orbitRingA = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.011, 6, 200), ringMaterial(0xffd695, 0.22));
  orbitRingA.rotation.set(1.15, 0.12, 0.26);
  orbitGroup.add(orbitRingA);
  orbitRingB = new THREE.Mesh(new THREE.TorusGeometry(3.36, 0.008, 6, 200), ringMaterial(0x8dbbff, 0.15));
  orbitRingB.rotation.set(1.32, -0.2, -0.34);
  orbitGroup.add(orbitRingB);

  const satelliteMat = new THREE.MeshBasicMaterial({ color: 0xffe2aa });
  const satelliteGeo = new THREE.SphereGeometry(0.055, 10, 8);
  for (const [ring, radius] of [[orbitRingA, 2.85], [orbitRingA, 2.85], [orbitRingB, 3.36]]) {
    const sat = new THREE.Mesh(satelliteGeo, satelliteMat);
    const angle = Math.random() * Math.PI * 2;
    sat.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    ring.add(sat);
  }
}

/* ---------- 雪 ---------- */
function buildSnowLayer({ count, size, opacity, range, speedMin, speedMax, seed }) {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (rng() * 2 - 1) * range.x;
    positions[i * 3 + 1] = -2.4 + rng() * range.y;
    positions[i * 3 + 2] = range.zOffset + (rng() * 2 - 1) * range.z;
    speeds[i] = speedMin + rng() * (speedMax - speedMin);
    phases[i] = rng() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: makeSnowTexture(),
    color: 0xdceeff,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  snowLayers.push({ points, geometry, positions, speeds, phases, count, range, rng, speedFactor: reduceMotion ? 0.25 : 1 });
}

function buildSnow() {
  buildSnowLayer({ count: 900, size: 0.045, opacity: 0.68, range: { x: 13, y: 13, z: 8, zOffset: -2 }, speedMin: 0.3, speedMax: 0.9, seed: 501 });
  buildSnowLayer({ count: 190, size: 0.095, opacity: 0.38, range: { x: 9, y: 10, z: 6, zOffset: 1 }, speedMin: 0.5, speedMax: 1.1, seed: 777 });
}

/* ---------- 布局 / 交互 ---------- */
function layoutScene() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  state.width = w;
  state.height = h;
  const compact = w < 900;
  state.compact = compact;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(w, h, false);
  camera.fov = compact ? 44 : DEFAULTS.fov;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  state.baseR = compact ? 12.8 : DEFAULTS.baseR;
  state.basePhi = compact ? 0.095 : DEFAULTS.basePhi;
  state.baseTargetY = compact ? 0.75 : DEFAULTS.baseTargetY;

  const bowlX = compact ? 0.08 : 1.86;
  const bowlY = compact ? -2.12 : -2.0;
  const bowlScale = compact ? 0.95 : 1.25;
  bowlGroup.position.set(bowlX, bowlY, 0);
  bowlGroup.scale.setScalar(bowlScale);
  orbitGroup.position.set(bowlX, bowlY + 1.18 * bowlScale, 0);
  orbitGroup.scale.setScalar(bowlScale);
  iceDisc.position.x = bowlX;
  iceRing.position.x = bowlX;
  warmLight.position.set(bowlX + 0.1, 0.35, 2.5);

  moonBaseY = compact ? 4.2 : 3.3;
  moonBaseScale = compact ? 0.64 : 1;
  moonGroup.position.set(compact ? 4.5 : 5.8, moonBaseY, -22);
  moonGroup.scale.setScalar(moonBaseScale);
  sunGroup.position.set(compact ? -1.3 : -2.6, -1.8, -24.5);

  // 手机端太阳更小，避免贴边
  sunGroup.scale.setScalar(compact ? 0.78 : 1);
}

function bindInteraction() {
  window.addEventListener('resize', layoutScene);

  window.addEventListener('pointermove', (event) => {
    if (state.dragging) {
      const dx = event.clientX - state.lastX;
      const dy = event.clientY - state.lastY;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.dragTheta = clamp(state.dragTheta - dx * 0.004, -0.55, 0.55);
      state.dragPhi = clamp(state.dragPhi - dy * 0.0016, -0.055, 0.15);
      return;
    }
    if (event.pointerType === 'mouse' && !reduceMotion) {
      state.pointerX = (event.clientX / state.width) * 2 - 1;
      state.pointerY = (event.clientY / state.height) * 2 - 1;
    }
  }, { passive: true });

  window.addEventListener('pointerup', () => {
    state.dragging = false;
    if (dragZone && dragZone.hasPointerCapture && dragZone.__pointerId) {
      try { dragZone.releasePointerCapture(dragZone.__pointerId); } catch (_) { /* noop */ }
      dragZone.__pointerId = 0;
    }
  });
  window.addEventListener('pointercancel', () => { state.dragging = false; });

  if (dragZone) {
    dragZone.addEventListener('pointerdown', (event) => {
      if (event.target.closest && event.target.closest('a, button')) return;
      state.dragging = true;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      dragZone.__pointerId = event.pointerId;
      if (dragZone.setPointerCapture) {
        try { dragZone.setPointerCapture(event.pointerId); } catch (_) { /* noop */ }
      }
    });
  }

  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.targetScroll = clamp(window.scrollY / max, 0, 1);
  }, { passive: true });

  document.addEventListener('solstice:dawn', (event) => {
    state.targetDawn = event.detail && event.detail.dawn ? 1 : 0;
  });
  if (document.body.classList.contains('dawn-mode')) state.targetDawn = 1;
}

/* ---------- 动画 ---------- */
function animate() {
  if (!renderer) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const motion = reduceMotion ? 0.2 : 1;
  state.time += dt * motion;

  // 滚动与镜头
  state.scroll += (state.targetScroll - state.scroll) * Math.min(1, dt * 3.2);
  state.dawn += (state.targetDawn - state.dawn) * Math.min(1, dt * 1.5);

  const pointerTheta = reduceMotion ? 0 : state.pointerX * 0.055;
  const pointerPhi = reduceMotion ? 0 : state.pointerY * 0.018;
  const targetTheta = state.dragTheta + pointerTheta;
  const targetPhi = clamp(state.basePhi + state.dragPhi + pointerPhi, 0.035, 0.32);
  state.targetTheta = targetTheta;
  state.targetPhi = targetPhi;
  state.theta += (targetTheta - state.theta) * Math.min(1, dt * 3.8);
  state.phi += (targetPhi - state.phi) * Math.min(1, dt * 3.8);

  const r = state.baseR + state.scroll * (state.compact ? 1.9 : 2.4);
  const targetY = state.baseTargetY + state.scroll * (state.compact ? 0.3 : 0.5);
  const cosPhi = Math.cos(state.phi);
  camera.position.set(
    Math.sin(state.theta) * cosPhi * r,
    targetY + Math.sin(state.phi) * r,
    Math.cos(state.theta) * cosPhi * r
  );
  camera.lookAt(0, targetY - 0.05, 0);

  // uniforms
  skyMat.uniforms.uTime.value = state.time;
  skyMat.uniforms.uDawn.value = state.dawn;
  starMat.uniforms.uTime.value = state.time;
  starMat.uniforms.uOpacity.value = 0.95 - state.dawn * 0.48;

  // 月亮与太阳：太阳升起时，月亮同步西沉并淡出
  const moonFade = Math.max(0, 1 - state.dawn);
  moonMesh.rotation.y += dt * 0.03 * motion;
  moonGroup.position.y = moonBaseY - state.dawn * 6.5;
  moonGroup.visible = moonFade > 0.002;
  moonMesh.material.opacity = moonFade;
  moonGlow.material.opacity = (0.72 - state.dawn * 0.2) * moonFade;
  moonHalo.material.opacity = 0.15 * moonFade;
  sunGroup.visible = state.dawn > 0.005;
  sunGroup.position.y = -1.8 + state.dawn * 4.2;
  sunMesh.material.opacity = state.dawn;
  sunGlow.material.opacity = state.dawn * 0.86;

  // 光照氛围
  hemiLight.intensity = 1.05 + state.dawn * 0.28;
  dirLight.intensity = 2.25 - state.dawn * 0.5;
  warmLight.intensity = 28 + state.dawn * 42;

  // 碗与汤圆
  bowlGroup.rotation.y = Math.sin(state.time * 0.12) * 0.12;
  for (const dumpling of tangyuan) {
    const data = dumpling.userData;
    dumpling.position.y = data.baseY + Math.sin(state.time * 1.25 + data.phase) * 0.032;
    dumpling.rotation.z = Math.sin(state.time * 0.6 + data.phase) * 0.14;
    dumpling.rotation.x = Math.cos(state.time * 0.45 + data.phase) * 0.07;
  }

  // 热气
  for (const sprite of steam) {
    const data = sprite.userData;
    const life = ((state.time * data.speed + data.phase) % 1 + 1) % 1;
    const y = 1.16 + life * 2.7;
    const x = data.x + Math.sin(life * 5.0 + data.phase * 12 + state.time * 0.35) * 0.28 * life + life * 0.1;
    const z = data.z + Math.cos(life * 4.1 + data.phase * 7) * 0.18 * life;
    sprite.position.set(x, y, z);
    const scale = (0.45 + life * 1.6) * data.scale;
    sprite.scale.set(scale, scale * 1.55, 1);
    sprite.material.rotation = data.rot + life * 0.35;
    sprite.material.opacity = Math.pow(Math.sin(Math.min(1, life) * Math.PI), 1.4) * 0.17;
  }

  // 轨道光环缓慢转动
  orbitGroup.rotation.y += dt * 0.035 * motion;
  orbitRingA.rotation.z += dt * 0.022 * motion;
  orbitRingB.rotation.z -= dt * 0.016 * motion;

  // 雪
  for (const layer of snowLayers) {
    const { positions, speeds, phases, count, range, rng } = layer;
    const speedFactor = layer.speedFactor * (state.dawn > 0.5 ? 0.8 : 1);
    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      positions[i3 + 1] -= speeds[i] * dt * speedFactor;
      positions[i3] += Math.sin(state.time * 0.35 + phases[i]) * 0.045 * dt + 0.02 * dt;
      positions[i3 + 2] += Math.cos(state.time * 0.25 + phases[i]) * 0.02 * dt;
      if (positions[i3 + 1] < -2.2) {
        positions[i3 + 1] = -2.4 + range.y;
        positions[i3] = (rng() * 2 - 1) * range.x;
        positions[i3 + 2] = range.zOffset + (rng() * 2 - 1) * range.z;
      }
    }
    layer.geometry.attributes.position.needsUpdate = true;
  }

  renderer.render(scene, camera);
}

/* ---------- 初始化 ---------- */
function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x030712, 1);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(DEFAULTS.fov, window.innerWidth / window.innerHeight, 0.1, 280);
  clock = new THREE.Clock();

  buildSky();
  buildStars();
  buildMountains();
  buildLights();
  buildMoonAndSun();
  buildGround();
  buildBowl();
  buildOrbit();
  buildSnow();
  layoutScene();
  bindInteraction();

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
  }, false);

  renderer.setAnimationLoop(animate);
  document.dispatchEvent(new CustomEvent('solstice:ready'));
}

try {
  initScene();
} catch (error) {
  console.error('[冬至 3D] 初始化失败，切换到 CSS 长夜背景。', error);
  document.body.classList.add('no-webgl');
  document.dispatchEvent(new CustomEvent('solstice:ready'));
}
