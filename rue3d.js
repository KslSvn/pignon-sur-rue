/* Rue isométrique de « Pignon sur rue ».
   Rue3D.create(hote, { n, solo, onPick }) -> { update(donnees), destroy() }
   donnees = { saison, event, look, picked, playing, clients, shops: [{ style, nom, etages, allumees, arbres,
               fleurs, solaire, antenne, pub, decouvert, file, equipe }] }                                     */
window.Rue3D = (() => {
'use strict';
const COUL = ['#2a6fbe', '#d9622b', '#1c8f76', '#d39a1c', '#cf6f95', '#3f8a45']; // mêmes teintes que les équipes, en peinture de devanture
const TON = ['#5b6b7c', '#8c5a48', '#6f7a5e', '#a88a58', '#7a5f72', '#3f4d5c'];
const PANNEAUX = { recrut: 'On recrute', pouvoir: 'Petits budgets', avis: '★ ★ ★ ☆ ☆', prime: 'Prime locale', cookies: 'Cookies : non' };
const CLE = 'pignon-rue-moment';

/* ---------- Jour ou nuit : suit le thème de la page, sauf choix du joueur ---------- */
const mq = matchMedia('(prefers-color-scheme:dark)'), abonnes = new Set();
let choix = null; try { choix = localStorage.getItem(CLE); } catch {}
const nuit = () => { if (choix) return choix === 'nuit'; const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && mq.matches); };
const prevenir = () => abonnes.forEach(f => f());
mq.addEventListener('change', prevenir);
new MutationObserver(prevenir).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

const css = document.createElement('style');
css.textContent = `
.rue3d{position:relative;overflow:hidden;width:100%;height:clamp(330px,50vw,min(660px,76vh));background:var(--ciel,var(--bg,#f4f1ea))}
.rue3d.solo{height:300px}.rue3d.dedans{height:clamp(320px,39vw,500px);background:#101d2e}.rue3d.nuit{background:#101d2e}
.rue3d canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:pan-y}.rue3d canvas:active{cursor:grabbing}
.rue3d .pin{position:absolute;left:0;top:0;display:flex;align-items:center;gap:7px;border:0;background:#c6d0d5;color:#0f4c81;font-weight:700;font-size:14px;line-height:1;letter-spacing:-.01em;padding:7px 9px;white-space:nowrap}
.rue3d button.pin{cursor:pointer}.rue3d span.pin{pointer-events:none}
.rue3d button.pin:hover{background:#cae3e7}
.rue3d .pin::before{content:"";width:10px;height:10px;background:var(--c);flex:none}
.rue3d .pin[aria-pressed=true]{background:#0f4c81;color:#f4f1ea}
.rue3d.nuit .pin{background:#12304e;color:#f4f1ea}.rue3d.nuit .pin[aria-pressed=true]{background:#f4f1ea;color:#0f4c81}
.rue3d .pin em{font-style:normal;color:#a3242b}.rue3d.nuit .pin em,.rue3d .pin[aria-pressed=true] em{color:#ffaaa6}.rue3d.nuit .pin[aria-pressed=true] em{color:#a3242b}
.rue3d .moment{position:absolute;right:8px;bottom:4px;min-height:44px;padding:0 10px;font-size:14px;color:#0f4c81;text-decoration:underline;text-underline-offset:3px}
.rue3d.nuit .moment{color:#a9cbe6}
.rue3d.plein{position:fixed!important;inset:0;z-index:2147483000;width:100vw!important;height:100vh!important;height:100dvh!important;margin:0!important}
.rue3d .plein-b{position:absolute;left:8px;bottom:4px;min-height:44px;padding:0 10px;font-size:14px;color:#0f4c81;background:none;border:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.rue3d.nuit .plein-b,.rue3d.dedans .plein-b{color:#a9cbe6}
.rue3d.plein .pin{font-size:17px;padding:9px 12px}.rue3d.plein .plein-b,.rue3d.plein .moment{font-size:16px;bottom:10px}
.rue3d.plein.fige::after{content:"Image fixe : cet appareil est trop lent pour l’animation en plein écran";position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:90%;padding:7px 10px;font-size:13px;background:#c6d0d5;color:#0f4c81}
@media(max-width:600px){.rue3d.plein.fige::after{bottom:60px}.rue3d .pin{font-size:12.5px;padding:6px 7px;gap:5px}}`;
document.head.append(css);

let possible = null;
function ok() {
  if (possible === null) try { const c = document.createElement('canvas'), g = window.THREE && (c.getContext('webgl2') || c.getContext('webgl')); possible = !!g; g && g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { possible = false; }
  return possible;
}

/* ---------- Néons et halos, communs à la rue de nuit et aux intérieurs ---------- */
const NOMS = ['Le Cabas', 'La Boussole', 'Le Trait d’union', 'La Canopée', 'Le Déclic', 'L’Escale'], embleme = (nom, ty) => { const k = NOMS.indexOf(String(nom).trim().replace(/'/g, '’')); return k < 0 ? ty : k; };
const NEON = ['#2f7dff', '#ff5a1c', '#12e8b0', '#ffb31a', '#ff2fa6', '#43f07a'], FOND = '#101d2e', V = (x, y, z = 0) => new window.THREE.Vector3(x, y, z);
const droites = (pts, ferme) => pts.flatMap((a, i) => { const b = pts[i + 1] || (ferme ? pts[0] : null); return b ? Array.from({ length: 7 }, (_, k) => V(a[0] + (b[0] - a[0]) * k / 7, a[1] + (b[1] - a[1]) * k / 7)) : [V(...a)]; });
const arcs = (cx, cy, r, a, b, n = 20) => Array.from({ length: n + 1 }, (_, k) => V(cx + Math.cos(a + (b - a) * k / n) * r, cy + Math.sin(a + (b - a) * k / n) * r));
const ENSEIGNES = [ // le néon : la signature de chaque maison
  () => [[droites([[-.55, .12], [.55, .12], [.38, -.5], [-.38, -.5]], true), true], [arcs(0, .12, .36, 0, Math.PI), false], [droites([[-.14, -.02], [-.1, -.38]]), false], [droites([[.14, -.02], [.1, -.38]]), false]],
  () => [[arcs(0, 0, .58, 0, Math.PI * 2 * 35 / 36, 35), true], [droites([[0, .42], [.1, .1], [.42, 0], [.1, -.1], [0, -.42], [-.1, -.1], [-.42, 0], [-.1, .1]], true), true]],
  () => [[arcs(-.3, 0, .36, 0, Math.PI * 2 * 29 / 30, 29), true], [arcs(.3, 0, .36, 0, Math.PI * 2 * 29 / 30, 29).map(p => p.setZ(.05)), true]],
  () => { const cote = u => Array.from({ length: 17 }, (_, k) => { const t = k / 16, a = -.42 + t * .98, b = Math.sin(Math.PI * t ** .8) * .3 * u; return V(a - b, a + b); }); return [[cote(1), false], [cote(-1), false], [droites([[-.66, -.66], [.24, .24]]), false], [droites([[-.08, -.08], [-.1, .2]]), false], [droites([[-.08, -.08], [.2, -.1]]), false]]; },
  () => [[droites([[.14, .62], [-.4, -.06], [-.05, -.06], [-.18, -.62], [.4, .12], [.05, .12]], true), true]],
  () => [[droites([[-.6, -.26], [.6, -.26], [.38, -.55], [-.38, -.55]], true), true], [droites([[-.02, -.14], [-.02, .62], [-.48, -.14]], true), true], [droites([[.1, -.14], [.1, .4], [.46, -.14]], true), true]]
];
function boiteRonde(THREE, w, h, d, r, n) { // arêtes rondes et lissées
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new THREE.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, q = V(0, 0), b = [w / 2 - r, h / 2 - r, d / 2 - r], e = .5 / n;
  for (let i = 0; i < P.count; i++) { const s = [P.getX(i), P.getY(i), P.getZ(i)].map(Math.sign); q.set(P.getX(i) - s[0] * e, P.getY(i) - s[1] * e, P.getZ(i) - s[2] * e).normalize(); P.setXYZ(i, b[0] * s[0] + q.x * r, b[1] * s[1] + q.y * r, b[2] * s[2] + q.z * r); N.setXYZ(i, q.x, q.y, q.z); }
  return g;
}
/* ---------- Plein écran : le vrai quand le navigateur l'accorde, sinon toute la fenêtre ---------- */
function pleinEcran(host) {
  const b = document.createElement('button'), racine = document.documentElement; b.type = 'button'; b.className = 'plein-b'; let on = false, vrai = false, avant = '';
  const set = v => {
    if (on === v) return; on = v; host.classList.toggle('plein', v); b.textContent = v ? 'Quitter le plein écran' : 'Plein écran'; b.setAttribute('aria-pressed', v);
    if (v) { avant = racine.style.overflow; racine.style.overflow = 'hidden'; try { host.requestFullscreen?.()?.catch?.(() => {}); } catch {} }
    else { racine.style.overflow = avant; try { if (document.fullscreenElement === host) document.exitFullscreen?.()?.catch?.(() => {}); } catch {} }
  };
  const touche = e => { if (e.key === 'Escape' && on) set(false); }, change = () => { if (document.fullscreenElement === host) vrai = true; else if (vrai) { vrai = false; set(false); } };
  b.textContent = 'Plein écran'; b.setAttribute('aria-pressed', false); b.onclick = () => set(!on); document.addEventListener('keydown', touche); document.addEventListener('fullscreenchange', change); host.append(b);
  return { on: () => on, fin: () => { set(false); document.removeEventListener('keydown', touche); document.removeEventListener('fullscreenchange', change); } };
}
function effets(THREE, R) {
const plein = new THREE.PlaneGeometry(2, 2), camP = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sceneP = new THREE.Scene(), ecran = new THREE.Mesh(plein); ecran.frustumCulled = false; sceneP.add(ecran);
const passe = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(u.map(k => [k, { value: null }])), depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 v;' + f });
const mVif = passe(['a', 'p'], 'uniform sampler2D a;uniform vec2 p;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 c=min(texture2D(a,v+(vec2(float(i),float(j))-1.5)*p).rgb,vec3(12.));float m=max(c.r,max(c.g,c.b));s+=c*smoothstep(1.1,2.2,m);}gl_FragColor=vec4(s/16.,1.);}');
const mFlou = passe(['a', 'p'], 'uniform sampler2D a;uniform vec2 p;void main(){vec3 s=vec3(0.);float t=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/24.);s+=texture2D(a,v+float(i)*p).rgb*w;t+=w;}gl_FragColor=vec4(s/t,1.);}');
const mFin = passe(['a', 'h1', 'h2', 'fond', 'expo'], `uniform sampler2D a,h1,h2;uniform vec3 fond;uniform float expo;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 c=texture2D(a,v);vec3 h=texture2D(h1,v).rgb*.55+texture2D(h2,v).rgb*.75;vec3 x=pow(aces((c.rgb+h)*expo),vec3(1./2.2));float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(x+fond*(1.-min(c.a,1.))+(g-.5)/255.,1.);}`);
const cible = (w, h, type, filtre, prof) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type, format: THREE.RGBAFormat, minFilter: filtre, magFilter: filtre, depthBuffer: prof, stencilBuffer: false });
function calque(m, vers, u) { for (const n in u) m.uniforms[n].value = u[n]; ecran.material = m; R.setRenderTarget(vers); R.render(sceneP, camP); }
function finir(T, image, vers, fond, expo) { // halos autour des sources, puis image finale
  const p = (t, x, y) => new THREE.Vector2(x / t.width, y / t.height), H1 = T.h1, H2 = T.h2;
  calque(mVif, H1[0], { a: image, p: p({ width: H1[0].width * 4, height: H1[0].height * 4 }, 1, 1) }); calque(mFlou, H1[1], { a: H1[0].texture, p: p(H1[0], 1, 0) }); calque(mFlou, H1[0], { a: H1[1].texture, p: p(H1[0], 0, 1) });
  calque(mFlou, H2[1], { a: H1[0].texture, p: p(H2[0], 1.3, 0) }); calque(mFlou, H2[0], { a: H2[1].texture, p: p(H2[0], 0, 1.3) });
  calque(mFin, vers, { a: image, h1: H1[0].texture, h2: H2[0].texture, fond, expo });
}
const halos = (w, h) => ({ h1: [0, 1].map(() => cible(w >> 2, h >> 2, THREE.HalfFloatType, THREE.LinearFilter, false)), h2: [0, 1].map(() => cible(w >> 4, h >> 4, THREE.HalfFloatType, THREE.LinearFilter, false)) });
return { passe, calque, cible, halos, finir };
}

function create(host, { n, solo = false, dedans = false, onPick }) { // dedans : la boutique ouverte, vue de l'intérieur
if (dedans) return createPiece(host);
const THREE = window.THREE, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
host.classList.add('rue3d'); host.classList.toggle('solo', solo);
const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
host.append(cv);
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; // ombres floues
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260), stop = [];
let S = { saison: 1, shops: [] };

/* ---------- Outils ---------- */
const col = h => new THREE.Color(h).convertSRGBToLinear();
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const mats = {}, geos = {}, glow = {};
const mat = h => mats[h] ||= new THREE.MeshStandardMaterial({ color: col(h), roughness: .62 });
const lit = (h, power) => glow[h] ||= Object.assign(new THREE.MeshStandardMaterial({ color: col(h), emissive: col(h), emissiveIntensity: .12, roughness: .8 }), { power });
function arrondi(pts, k = .16) { // adoucit les angles d'un profil, sauf au pied
  return pts.flatMap((b, i) => { if (b[1] <= 0) return [b]; const a = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (la < .3 || lc < .3) return [b];
    const u = Math.min(k, la * .45) / la, v = Math.min(k, lc * .45) / lc, A = [b[0] + (a[0] - b[0]) * u, b[1] + (a[1] - b[1]) * u], C = [b[0] + (c[0] - b[0]) * v, b[1] + (c[1] - b[1]) * v]; return [0, .25, .5, .75, 1].map(t => [0, 1].map(m => (1 - t) ** 2 * A[m] + 2 * t * (1 - t) * b[m] + t * t * C[m])); });
}
function extr(pts, d, r) {
  if (r) { pts = arrondi(pts); r = Math.max(r, .06); }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: d - 2 * r, bevelEnabled: r > 0, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 4 });
  g.translate(0, 0, r - d / 2); return g;
}
const boxG = (w, h, d, r = .04) => geos[[w, h, d, r]] ||= (() => { const m = Math.min(w, h, d); return boiteRonde(THREE, w, h, d, Math.min(m * .49, Math.max(r * 2.2, Math.min(.1, m * .36))), m > .3 ? 5 : 3); })();
const cyl = (a, b, h, k = 14, r = .035) => geos['c' + [a, b, h, k, r]] ||= Math.min(a, b) < .06 || h < .025 ? new THREE.CylinderGeometry(a, b, h, k) : (() => { // rebords adoucis
  r = Math.min(r, h * .45, a * .5, b * .5); const p = [[0, -h / 2], [b - r, -h / 2], [b - r * .3, -h / 2 + r * .3], [b, -h / 2 + r], [a, h / 2 - r], [a - r * .3, h / 2 - r * .3], [a - r, h / 2], [0, h / 2]]; return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), Math.max(14, k)); })();
const sph = r => geos['s' + r] ||= new THREE.SphereGeometry(r, 18, 14);
const tor = (r, t) => geos['t' + [r, t]] ||= new THREE.TorusGeometry(r, t, 6, 20);
function put(p, g, m, x = 0, y = 0, z = 0, shadow = true) { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; p.add(o); return o; }
const box = (p, w, h, d, m, x, y, z, r) => put(p, boxG(w, h, d, r), m, x, y, z);
const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
// Fusionne les pièces fixes d'un groupe : un seul objet par matière, bien plus léger à dessiner
function bake(g, keep = []) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map();
  (function visit(o) { if (keep.includes(o)) return; if (o.isMesh) { by.has(o.material) || by.set(o.material, []); by.get(o.material).push(o); } o.children.forEach(visit); })(g);
  keep.forEach(o => g.attach(o));
  g.children.filter(o => !keep.includes(o)).forEach(o => g.remove(o));
  by.forEach((list, m) => {
    const parts = list.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)));
    const out = new THREE.BufferGeometry();
    for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = new Float32Array(parts.reduce((t, q) => t + q.attributes[k].array.length, 0)); let at = 0;
      parts.forEach(q => { a.set(q.attributes[k].array, at); at += q.attributes[k].array.length; });
      out.setAttribute(k, new THREE.BufferAttribute(a, w));
    }
    if (m.aLEchelle) { // la maçonnerie tourne avec l'angle arrondi
  const p = out.attributes.position.array, u = out.attributes.uv.array; for (let i = 0; i < u.length / 2; i++) { u[i * 2] = p[i * 3] - p[i * 3 + 2]; u[i * 2 + 1] = p[i * 3 + 1]; } }
    out.baked = true; put(g, out, m).castShadow = list[0].castShadow;
  });
}
const wipe = g => { g.traverse(o => o.geometry?.baked && o.geometry.dispose()); while (g.children.length) g.remove(g.children[0]); };
const ecrits = [], textes = {}, LETTRES = ['italic 700 % Georgia,serif', '700 % "Arial Narrow","Helvetica Neue",Arial,sans-serif', '400 % Didot,"Bodoni MT","Times New Roman",serif', '700 % Futura,"Century Gothic","Trebuchet MS",sans-serif', '900 % Rockwell,"Roboto Slab",Georgia,serif', '700 % "Courier New",monospace'];
function texte(t, fond, encre, ratio, police = '700 % "Helvetica Neue",Helvetica,Arial,sans-serif') {
  return textes[[t, fond, ratio, police]] ||= (() => {
    const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 / ratio); const q = c.getContext('2d');
    q.fillStyle = fond; q.fillRect(0, 0, 768, c.height); q.fillStyle = encre; q.font = police.replace('%', Math.min(150, c.height * .8) + 'px'); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, 384, c.height * .54, 730);
    const x = new THREE.CanvasTexture(c); x.encoding = THREE.sRGBEncoding; x.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: x, roughness: .8, emissive: 0xffffff, emissiveMap: x, emissiveIntensity: 0 }); ecrits.push(m); return m;
  })();
}
// Murs : brique, pierre de taille ou bardage, dessinés une fois puis répétés à l'échelle du bâtiment
function mur(base, joint, bw, bh, decale) {
  return mats['mur' + base] ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), nx = 4, ny = bh ? 8 : 1, w = 256 / nx, h = 256 / ny;
    q.fillStyle = joint; q.fillRect(0, 0, 256, 256);
    for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) { const k = ((i + nx) % nx * 7 + j * 5) % 9 / 9; q.fillStyle = mix(base, k > .5 ? '#ffffff' : '#000000', Math.abs(k - .5) * .16); q.fillRect(i * w + (decale && j % 2 ? w / 2 : 0) + 2, j * h + (bh ? 2 : 0), w - 4, h - (bh ? 4 : 0)); }
    const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(1 / (nx * bw), 1 / (bh ? ny * bh : 1)); x.encoding = THREE.sRGBEncoding; x.anisotropy = 8;
    return Object.assign(new THREE.MeshStandardMaterial({ map: x, roughness: .95 }), { aLEchelle: true });
  })();
}

/* ---------- Plan : une enseigne tous les 4,8 ---------- */
const PV = 4.8, PAS = solo ? PV : 8.9, // PV : pas des maisons voisines ; PAS : d'une boutique à la suivante, une maison ou une rue entre deux
   X0 = -(PAS * n + 1.2) / 2, X1 = -X0, Z0 = -4.6, Z1 = solo ? 3.6 : 7.2;
const SX = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * PAS), PORTE = 1.15;

/* ---------- Lumières ---------- */
const hemi = new THREE.HemisphereLight(0xffffff, 0xe2cfae, .56), sun = new THREE.DirectionalLight(0xffeed2, .68); const contre = new THREE.DirectionalLight(0xb9c4ff, 0); contre.position.set(14, 9, 6); scene.add(hemi, sun, contre);
sun.position.set(-9, 20, 13); sun.castShadow = true; sun.shadow.mapSize.set(solo ? 1024 : 2048, solo ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.normalBias = .03;
const ex = X1 + 9.5; Object.assign(sun.shadow.camera, { left: -ex, right: ex, top: 17, bottom: -17, near: 1, far: 70 });

/* ---------- Socle : une maquette d'architecte sur sa planche bleue ---------- */
const dummy = new THREE.Object3D(), LX = 2 * X1, G = 70; let BX = X1; const RUE = !solo && n >= 3 ? SX[Math.floor((n - 1) / 2)] + PAS / 2 : null; // la rue transversale remplace la maison du milieu
 // G : jusqu'où va le sol ; BX : où la rue sort du cadre
{
  const p = grp(scene), cz = (Z0 + Z1) / 2; box(p, LX + .8, .62, Z1 - Z0 + .8, '#d9cbb8', 0, -.62, cz, .08);
  box(p, LX, .3, 1.2 - Z0, '#cfc6b6', 0, -.2, (1.2 + Z0) / 2, .01); if (!solo) box(p, LX, .3, Z1 - 3.6, '#cfc6b6', 0, -.2, (Z1 + 3.6) / 2, .01);
  box(p, 2 * G, .26, 2.4, '#6c7178', 0, -.22, 2.4, .01); if (RUE === null) box(p, 2 * G, .1, .14, '#f1ece1', 0, 0, 1.13, .02); else {
    const a = RUE - 1.3, b = RUE + 1.3; box(p, G + a, .1, .14, '#f1ece1', (a - G) / 2, 0, 1.13, .02); box(p, G - b, .1, .14, '#f1ece1', (b + G) / 2, 0, 1.13, .02);
    box(p, 2.6, .03, G + 1.2, '#6c7178', RUE, -.011, (1.2 - G) / 2, .005); [-1, 1].forEach(u => box(p, .14, .1, G + 1.06, '#f1ece1', RUE + u * 1.37, 0, (1.06 - G) / 2, .02));
    for (let z = -2; z > -G + 2; z -= 2.4) box(p, .08, .02, 1, '#e9e4d9', RUE, .012, z, .005); for (let i = 0; i < 5; i++) box(p, .3, .02, 1.1, '#e9e4d9', RUE - 1.1 + i * .55, .012, .45, .005);
  } box(p, 2 * G, .1, .14, '#f1ece1', 0, 0, 3.67, .02);
  for (let x = X0 + 1 - 2.4 * 26; x < G - 2; x += 2.4) if (solo || Math.abs(x + .5 - (n % 2 ? 2.4 : 0)) > 2) box(p, 1, .02, .08, '#e9e4d9', x + .5, -.085, 2.4, .005);
  if (!solo) for (let i = 0; i < 5; i++) box(p, .3, .02, 1.9, '#e9e4d9', (n % 2 ? 2.4 : 0) - 1.1 + i * .55, -.085, 2.4, .005);
  bake(p);
}
const DX = .8, DZ = .6, dalles = []; // pavage du trottoir et de la place
for (let z = Z0 + DZ / 2, j = 0; z < Z1; z += DZ, j++) if (z < 1 || z > 3.8) for (let x = X0 + DX / 2 - (j % 2 ? DX / 2 : 0); x < X1 + DX / 2; x += DX) { const a = Math.max(X0, x - DX / 2), b = Math.min(X1, x + DX / 2); (RUE !== null && z < 1 ? [[a, Math.min(b, RUE - 1.44)], [Math.max(a, RUE + 1.44), b]] : [[a, b]]).forEach(([a, b]) => { if (b - a > .1) dalles.push([(a + b) / 2, z, b - a, j]); }); }
const tiles = new THREE.InstancedMesh(boiteRonde(THREE, 1, .1, DZ - .04, .035, 3), new THREE.MeshStandardMaterial({ roughness: .7 }), Math.max(1, dalles.length)); tiles.receiveShadow = true;
dalles.forEach(([x, z, w], i) => { dummy.position.set(x, -.05, z); dummy.scale.set(w - .04, 1, 1); dummy.updateMatrix(); tiles.setMatrixAt(i, dummy.matrix); }); dummy.scale.set(1, 1, 1); scene.add(tiles);
/* Au-delà des dalles en relief, le même pavage en image : il prolonge le trottoir et la place jusqu'aux bords. */
const pave = document.createElement('canvas'); pave.width = 512; pave.height = 384; const paveT = new THREE.CanvasTexture(pave); paveT.flipY = false; paveT.wrapS = paveT.wrapT = THREE.RepeatWrapping; paveT.encoding = THREE.sRGBEncoding; paveT.anisotropy = 8;
const solM = new THREE.MeshStandardMaterial({ map: paveT, roughness: .7 });
const tapis = (x0, x1, z0, z1, loin) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, loin ? -.014 : -.006, (z0 + z1) / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) g.attributes.uv.setXY(i, (q.getX(i) - X0) / (8 * DX), (q.getZ(i) - Z0) / (8 * DZ)); const m = new THREE.Mesh(g, solM); m.receiveShadow = !loin; scene.add(m); }; // au loin, pas d'ombres : elles coûtent cher et ne se voient pas
const PR = 9; tapis(-G, G, -G, 1.06, true); tapis(-G, G, 3.74, G, true);
tapis(X0 - PR, X0, -8, 1.06); tapis(X1, X1 + PR, -8, 1.06); tapis(X0 - PR, X1 + PR, -8, Z0);
if (solo) tapis(X0 - PR, X1 + PR, 3.74, 13); else { tapis(X0 - PR, X0, 3.74, 13); tapis(X1, X1 + PR, 3.74, 13); tapis(X0, X1, 7.4, 13); }
/* La ville autour : la rue continue, d'autres toits derrière et en face. Décor muet, sans enseigne. */
{
  const pres = grp(scene), loin = grp(scene), MURS = ['#e7dccb', '#d8c4b1', '#cdd3cf', '#e2d0b4', '#c8b6a6', '#dcd6c8'], TOITS = ['#8f6f62', '#6f7a86', '#a65a40', '#7d7468'], vitre = lit('#f1e3b4', .28), carreau = new THREE.BoxGeometry(.5, .62, .06), porte = new THREE.BoxGeometry(.7, 1.3, .08), toit = [[-2.05, 0], [2.05, 0], [0, 1.9]];
  const maison = (p, x, z, k, hmax = 9) => { if (p === loin && z < 0 && RUE !== null && Math.abs(x - RUE) < 3.3) return; k = Math.abs(k); const h = Math.min(hmax, 2.9 + (k * 7 % 5) * .42), w = 3.86, d = 3.4, g = grp(p, x, 0, z), rond = p === pres; // formes simples au loin
    rond ? box(g, w, h, d, MURS[k % 6], 0, h / 2, 0, .1) : put(g, geos['m' + h] ||= new THREE.BoxGeometry(w, h, d), MURS[k % 6], 0, h / 2, 0);
    put(g, rond ? (geos.pignon ||= extr(toit, 3.6, .1)) : (geos.pignon0 ||= extr(toit, 3.6, 0)), TOITS[k % 4], 0, h - (rond ? .05 : 0), 0); put(g, porte, '#6b5a49', 0, .65, d / 2, false);
    for (let e = 0; e * 1.15 + 1.6 < h; e++) { [-1.15, 0, 1.15].forEach(u => { if (e || u) put(g, carreau, vitre, u, 1 + e * 1.15, d / 2, false); }); [-.9, .9].forEach(u => put(g, carreau, vitre, w / 2, 1 + e * 1.15, u, false).rotation.y = Math.PI / 2); } };
  for (let k = 1; k <= 8; k++) { maison(k < 3 ? pres : loin, SX[0] - PV * k, -2.4, k); maison(k < 3 ? pres : loin, SX[n - 1] + PV * k, -2.4, k + 3); }
  if (!solo) for (let i = 0; i < n - 1; i++) if (SX[i] + PAS / 2 !== RUE) maison(pres, SX[i] + PAS / 2, -2.4, i * 3 + 2); // entre deux boutiques
  [-11.5, -19.5, -27.5].forEach((z, j) => { for (let i = -15; i <= 15; i++) maison(loin, i * PV + (j % 2 ? PV / 2 : 0), z, i + j * 3 + 50); });
  [17.5, 26].forEach((z, j) => { for (let i = -15; i <= 15; i++) maison(loin, i * PV + (j % 2 ? 0 : PV / 2), z, i + j * 5 + 31, 3.3); });
  bake(pres); bake(loin); loin.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
}
function paintGround() {
  const t = [['#f3f4f3', '#eceeed', '#f7f8f7', '#e7e9e8'], ['#e6dfd1', '#dfd7c8', '#ebe5d8', '#e2dbcd'], ['#efe3c6', '#e8dabb', '#f3e8cf', '#eadfc2'], ['#d8cbb6', '#cfc1ab', '#dccfbb', '#d3c5b0']][S.saison];
  dalles.forEach((d, i) => tiles.setColorAt(i, col(t[(i * 7 + d[3] * 3) % 4]))); tiles.instanceColor.needsUpdate = true;
  const q = pave.getContext('2d'); q.fillStyle = mix(t[1], '#8a8073', .45); q.fillRect(0, 0, 512, 384);
  for (let l = 0; l < 8; l++) for (let c = 0; c <= 8; c++) { q.fillStyle = t[(c % 8 * 7 + l * 3) % 4]; q.fillRect(c * 64 - (l % 2 ? 32 : 0) + 2, l * 48 + 2, 60, 44); } paveT.needsUpdate = true;
}
paintGround(); // avant le premier rendu, sinon les dalles restent blanches

/* ---------- Mobilier et platanes ---------- */
const deco = grp(scene), swayers = [], ico = r => geos['i' + r] ||= r > .15 ? new THREE.SphereGeometry(r, 20, 14) : new THREE.SphereGeometry(r, 9, 7), FONTE = '#2f3a36';
function tree(p, x, z, s = 1, k = 0) {
  const t = grp(p, x, 0, z), se = S.saison; t.scale.setScalar(s); t.rotation.y = k * 1.7 % 1.4; // sous 90°, sinon le balancement retourne la couronne
   put(t, cyl(.085, .13, 1.3, 12), '#8d6a4e', 0, .65); const top = grp(t, 0, 1.2);
  const br = (rx, rz, h) => { const g = grp(top); g.rotation.set(rx, 0, rz); put(g, cyl(.035, .06, h, 8), '#8d6a4e', 0, h / 2); se || put(g, sph(.036), '#8d6a4e', 0, h); };
  [[.5, .3, .9], [-.45, .5, .8], [.2, -.6, .95], [-.5, -.3, .85], [.05, .05, 1.15]].forEach(([a, b, h]) => br(a, b, se ? h * .6 : h));
  if (se) { const c = [['', '#f0b9c6', '#5f8f45', '#cf7a2c'], ['', '#f8dfe3', '#4f7d3c', '#dba33a'], ['', '#b9cc84', '#6f9c4c', '#a84f2d']], vol = se === 2 ? 1.14 : se === 3 ? .92 : 1; [[0, .85, 0, .5], [.42, .6, .12, .4], [-.4, .62, .16, .42], [.08, .55, .45, .38], [-.1, .6, -.42, .4], [.25, 1.1, -.15, .34], [-.28, 1.05, .1, .32]].forEach(([a, b, d, e], i) => { const o = put(top, ico(e), c[(i + k) % 3][se], a, b, d); o.scale.set(vol, .82 * vol, vol); o.rotation.set(i, i * 2, 0); }); }
  if (!se) [[0, .75, 0, .2], [.3, .62, .1, .13], [-.3, .6, .12, .14]].forEach(([a, b, d, e]) => put(top, sph(e), '#f5f8f9', a, b, d).scale.y = .5); // neige sur les branches
  swayers.push(top); return t;
}
const lampe = (x, z, s) => { const l = grp(deco, x, 0, z); put(l, cyl(.12, .17, .26, 16), FONTE, 0, .13); put(l, cyl(.06, .065, 2.1, 12), FONTE, 0, 1.05); box(l, .1, .1, .46, FONTE, 0, 2.08, .16 * s, .04); put(l, sph(.15), lit('#ffe2a0', 1.6), 0, 1.9, .32 * s); put(l, cyl(.08, .2, .12, 16), FONTE, 0, 2.05, .32 * s); };
const banc = (x, z) => { const b = grp(deco, x, 0, z); [0, .14, .28].forEach(u => box(b, 1.3, .04, .11, '#7a5a3c', 0, .34, u - .1, .01)); [.5, .62].forEach(y => box(b, 1.3, .09, .04, '#7a5a3c', 0, y, .26, .01)); [-.5, .5].forEach(u => { box(b, .05, .34, .36, FONTE, u, .17, .04, .01); box(b, .05, .36, .05, FONTE, u, .5, .3, .01); }); };
SX.forEach((x, i) => { lampe(x - 2.15, .95, 1); if (!solo && i % 2) lampe(x, 4, -1); if (!solo && i) banc(x, 6.1); });
[-1, 1].forEach(u => SX.forEach(x => { for (let k = 0; k < 2; k++) put(deco, cyl(.07, .08, .4, 12), FONTE, x + u * (.5 + k * .55), .21, 1); }));
if (!solo) {
  // terrasse de café
  [[-.75, 0], [.35, .5], [1.35, -.1]].forEach(([x, z], k) => { const g = grp(deco, SX[0] + x, 0, 6 + z); put(g, cyl(.27, .27, .03, 20), '#d9d3c6', 0, .5); put(g, cyl(.025, .025, .5, 6), FONTE, 0, .25); [[-.4, .1], [.4, -.05]].forEach(([u, v]) => { box(g, .24, .03, .24, '#a8743f', u, .3, v, .01); box(g, .03, .3, .24, '#a8743f', u * 1.3, .44, v, .01); [-.09, .09].forEach(w => box(g, .02, .3, .2, FONTE, u + w, .15, v, .005)); }); });
  // colonne Morris
  const m = grp(deco, SX[0] - 2, 0, 4.3); put(m, cyl(.4, .44, .3, 20), FONTE, 0, .15); put(m, cyl(.34, .34, 1.35, 24), '#d8ceb9', 0, .95); put(m, cyl(.46, .4, .14, 20), FONTE, 0, 1.68); put(m, sph(.36), FONTE, 0, 1.74).scale.y = .75; put(m, cyl(.01, .06, .3, 8), FONTE, 0, 2.1);
  [[.2, '#0f4c81'], [1.25, '#a3432f'], [2.3, '#d39a1c'], [3.6, '#1c8f76'], [5, '#2f3a36']].forEach(([a, c]) => { const q = grp(m, 0, .95); q.rotation.y = a; box(q, .32, .85, .03, c, 0, 0, .335, .005); box(q, .2, .06, .03, '#f4f1ea', 0, .2, .342, .005); box(q, .14, .04, .03, '#f4f1ea', 0, .08, .342, .005); });
  // abribus
  const a = grp(deco, SX[n - 1] + .7, 0, 4.25); box(a, 2, .07, .9, '#4a535c', 0, 1.6, 0, .01); [[-.92, -.36], [.92, -.36], [-.92, .36], [.92, .36]].forEach(([x, z]) => box(a, .06, 1.6, .06, '#4a535c', x, .8, z, .005)); box(a, 1.75, 1.1, .03, '#b9cdd3', 0, .85, .36, .005); box(a, 1.2, .05, .28, '#7a5a3c', 0, .4, .15, .01);
}
for (let k = 1; k <= 8; k++) { lampe(SX[0] - PV * k - 2.15, .95, 1); lampe(SX[n - 1] + PV * k - 2.15, .95, 1); }
if (!solo) for (let i = 0; i < n - 1; i++) lampe(SX[i] + PAS / 2 - 2.15, .95, 1);
bake(deco);
const green = grp(scene), FL = ['#d8473f', '#f0b429', '#e98bab', '#f7efe0', '#8f6bb0'];
const semis = (p, x, z, nb, r, f) => { for (let k = 0; k < nb; k++) { const a = k * 2.4, d = r * Math.sqrt((k + .5) / nb); f(p, x + Math.cos(a) * d, z + Math.sin(a) * d, k); } };
const tulipe = (p, x, z, k) => { put(p, cyl(.012, .012, .2, 5), '#6f8f4e', x, .1, z); put(p, ico(.055), FL[k % 5], x, .23, z).scale.y = 1.3; };
const feuille = (p, x, z, k) => { box(p, .13, .012, .09, ['#cf7a2c', '#dba33a', '#a84f2d'][k % 3], x, .012 + k % 3 * .004, z, .003).rotation.y = k; };
/* Un étal par saison, à la même place : fleurs, glaces, marrons chauds, puis un bonhomme de neige */
function etal(p, x, z) {
  const g = grp(p, x, 0, z), se = S.saison;
  if (!se) {
    [[.42, .36], [.3, .92], [.21, 1.32]].forEach(([q, y]) => put(g, sph(q), '#f5f8f9', 0, y)); const nez = put(g, cyl(.005, .045, .24, 8), '#e0782f', 0, 1.33, .28); nez.rotation.x = Math.PI / 2;
    [-.07, .07].forEach(u => put(g, sph(.025), '#232021', u, 1.4, .19)); [.8, .95, 1.08].forEach(y => put(g, sph(.03), '#232021', 0, y, .3)); put(g, cyl(.23, .25, .1, 18), '#a3432f', 0, 1.14); box(g, .1, .34, .05, '#a3432f', .13, .98, .27, .01);
    put(g, cyl(.24, .24, .03, 18), '#232021', 0, 1.5); put(g, cyl(.15, .15, .24, 18), '#232021', 0, 1.62); [-1, 1].forEach(u => put(g, cyl(.015, .02, .6, 5), '#6a4a35', u * .45, 1.02).rotation.z = -u * 1.1); return;
  }
  const c = ['', '#6f8f4e', '#cae3e7', '#8c4a2f'][se];
  box(g, 1.5, .62, .7, c, 0, .45, 0, .03); box(g, 1.6, .06, .8, '#f4efe2', 0, .79, 0, .01); [-.55, .55].forEach(u => { const o = put(g, cyl(.17, .17, .07, 18), FONTE, u, .17, .38); o.rotation.x = Math.PI / 2; });
  [-.68, .68].forEach(u => put(g, cyl(.02, .02, 1.05, 6), FONTE, u, 1.3, -.3)); const t = grp(g, 0, 1.86, 0); t.rotation.x = .2; for (let k = 0; k < 8; k++) box(t, .215, .04, 1, k % 2 ? '#f4efe2' : ['', '#d9738f', '#0f4c81', '#cf7a2c'][se], -.75 + k * .215, 0, 0, .004);
  if (se === 1) [-.55, -.18, .18, .55].forEach((u, i) => { put(g, cyl(.13, .1, .2, 12), '#9aa3a8', u, .92, .05); semis(g, u, .05, 6, .11, (q, a, b, k) => { put(q, cyl(.01, .01, .2, 5), '#6f8f4e', a, 1.08, b); put(q, ico(.055), FL[(i + k % 2) % 5], a, 1.2, b); }); });
  if (se === 2) { [-.45, -.15, .15, .45].forEach((u, i) => put(g, cyl(.1, .1, .08, 16), ['#f7efe0', '#e98bab', '#7a4a30', '#b9cc84'][i], u, .85, .1)); const q = grp(g, 1, 0, .1); put(q, cyl(.16, .02, .5, 12), '#d9a566', 0, .75); [['#f7efe0', 0], ['#e98bab', .17]].forEach(([h, y]) => put(q, sph(.18), h, 0, 1.08 + y)); put(q, cyl(.02, .02, .55, 6), FONTE, 0, .27); }
  if (se === 3) { put(g, cyl(.3, .24, .16, 18), FONTE, 0, .88); put(g, cyl(.25, .25, .03, 18), lit('#f08a3c', 1.4), 0, .97); semis(g, 0, 0, 12, .23, (q, a, b) => put(q, sph(.045), '#5b2f1d', a, 1, b)); [-.55, .55].forEach(u => put(g, cyl(.09, .06, .2, 8), '#f4efe2', u, .92, .05)); }
}
function saisonRue() { // tout ce qui change avec la saison, au sol et sur le mobilier
  const se = S.saison, parterre = (x, z, r) => se === 1 ? semis(green, x, z, 11, r, tulipe) : se === 2 ? semis(green, x, z, 10, r, (p, a, b, k) => { put(p, ico(.09), '#4f7d3c', a, .07, b); put(p, ico(.05), k % 2 ? '#8f6bb0' : '#f0b429', a, .17, b); }) : se === 3 ? semis(green, x, z, 16, r * 1.7, feuille) : put(green, sph(r), '#f5f8f9', x, 0, z).scale.y = .3;
  if (!solo) {
    for (let i = 0; i <= n; i++) parterre(i === n ? X1 - .7 : i ? SX[i] - 2.4 : X0 + .7, i % 2 ? 6.4 : 5.9, .42);
    etal(green, SX[0] + 2.5, 4.95);
    [[-.75, 0], [.35, .5], [1.35, -.1]].forEach(([x, z], k) => { const X = SX[0] + x, Z = 6 + z;
      if (se === 1 || se === 2) { if (k !== 1 || se === 2) { put(green, cyl(.02, .02, 1.5, 6), '#8d7a66', X, .75, Z); put(green, cyl(.03, se === 2 ? .9 : .75, .28, 8), se === 2 ? ['#f0b429', '#0f4c81', '#d8473f'][k] : ['#e9dfc9', '', '#e98bab'][k], X, 1.55, Z); } }
      else put(green, cyl(.25, .27, .06, 18), se ? '#cf7a2c' : '#f5f8f9', X, .54, Z).scale.y = se ? .3 : 1; });
    SX.forEach((x, i) => { if (!i) return; if (!se) box(green, 1.26, .06, .36, '#f5f8f9', x, .39, 6.05, .02); if (se === 3) semis(green, x, 6.05, 5, .5, (p, a, b, k) => box(p, .13, .012, .09, '#cf7a2c', a, .37, 6.02 + (k % 3 - 1) * .1, .003)); });
  }
  if (!se) { // congères le long du trottoir, guirlandes d'hiver
    for (let x = X0 + .5, k = 0; x < X1 - .4; x += .9, k++) if (k % 3 !== 1) put(green, sph(.3), '#eef3f5', x, 0, 1.02).scale.set(1.5, .35, .5);
    SX.forEach((x, i) => { for (let k = 0; k < 13; k++) { const u = k / 12, X = x - 2.15 + u * (i < n - 1 ? PAS : 3.9); if (X < X1 - .1) put(green, sph(.05), lit(['#ffd98a', '#f08a6a', '#a9d3ec'][k % 3], 1.6), X, 2.45 - 1.6 * u * (1 - u), .98, false); } put(green, cyl(.02, .19, .08, 8), '#f5f8f9', x - 2.15, 2.14, 1.27); });
  }
  if (se === 3) { const q = Math.round((X1 - X0) * 5); for (let k = 0; k < q; k++) { const a = k * .618 % 1, b = k * .7549 % 1, z = solo ? .1 + b * .9 : k % 3 ? 4 + b * 3 : .1 + b * .9; feuille(green, X0 + .2 + a * (LX - .4), z, k); } }
  if (se === 1) SX.forEach((x, i) => { [-1.75, .2].forEach(u => { box(green, .62, .2, .24, '#8a5a40', x + u, .1, .78, .01); [-.2, -.07, .07, .2].forEach((a, k) => { put(green, cyl(.01, .01, .16, 5), '#6f8f4e', x + u + a, .26, .78); put(green, ico(.05), FL[(k + i) % 5], x + u + a, .36, .78); }); }); });
}
function plant() {
  wipe(green); swayers.length = 0; saisonRue();
  if (!solo) for (let i = 0; i <= n; i++) { const x = i === n ? X1 - .7 : i ? SX[i] - 2.4 : X0 + .7, z = i % 2 ? 6.4 : 5.9; box(green, .8, .02, .8, '#8b7f70', x, .005, z, .005); tree(green, x, z, .95 + i % 3 * .1, i); }
  if (!solo) { // les platanes continuent le long de la rue et sur la place, sans balancement
    for (let k = 1; k <= 5; k++) [-1, 1].forEach(u => { tree(green, u * (X1 - .7 + PV * k), k % 2 ? 6.4 : 5.9, 1, k); swayers.pop(); });
    for (let i = 0; i < n - 1; i++) { tree(green, SX[i] + 2.05, 6.15, 1, i + 4); swayers.pop(); }
    for (let i = -9; i <= 9; i++) { tree(green, i * PV + 1.2, 11.4, 1.05, i + 9); swayers.pop(); }
  }
  swayers.forEach(t => bake(t)); bake(green, swayers);
}

/* ---------- Personnages ---------- */
function perso(p, c, k) {
  const g = grp(p), corps = grp(g), legs = [-.08, .08].map(x => { const l = box(g, .125, .3, .15, k % 3 ? '#2f3a48' : '#6b5a49', x, .16, 0, .06); l.castShadow = false; return l; }), peau = ['#eab893', '#7d4b30', '#f2cdb0', '#b27a50'][k % 4];
  put(corps, cyl(.13, .185, .42, 18, .09), c, 0, .47); [-1, 1].forEach(u => { const b = box(corps, .085, .28, .1, c, u * .195, .5, .02, .04); b.rotation.z = u * .24; put(corps, sph(.045), peau, u * .235, .355, .03); });
  put(corps, sph(.165), peau, 0, .84); put(corps, sph(.176), ['#3b261b', '#1d1a1c', '#a5652e', '#8f8a86'][k % 4], 0, .882, -.032).scale.y = .88; if (k % 3 === 1) box(corps, .08, .2, .2, '#8a4a2a', .3, .3, 0, .04);
  bake(corps); return { g, legs, k };
}
const marche = (p, t) => p.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 9 + p.k + i * Math.PI) * .55);

/* ---------- La nuit : néons, réverbères et reflets au sol. Rien de tout cela n'existe le jour. ---------- */
const nuitee = grp(scene), neons = SX.map(x => grp(nuitee, x, 0, -2.4)), fixe = grp(nuitee), vifs = {}, chauds = []; nuitee.visible = false;
const vif = (h, p) => vifs[h + p] ||= new THREE.MeshBasicMaterial({ color: col(h).multiplyScalar(p) });
const flaques = {}, flaque = (p, h, force, x, y, z, w, d) => { // lueur posée au sol
  const m = flaques[h + force] ||= new THREE.MeshBasicMaterial({ map: flaques.map ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), k = q.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.25, .62], [.5, .26], [.75, .07], [1, 0]].forEach(([a, b]) => k.addColorStop(a, `rgb(${Array(3).fill(Math.round(255 * b)).join()})`)); q.fillStyle = k; q.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), color: col(h).multiplyScalar(force), blending: THREE.CustomBlending, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false });
  const o = put(p, geos.flaque ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, x, y, z, false); o.receiveShadow = false; o.scale.set(w, 1, d); return o;
};
function trait(p, pts, ferme, r, m) { (ferme ? [...pts, pts[0]] : pts).forEach((a, i, l) => { put(p, geos['j' + r] ||= new THREE.SphereGeometry(r, 8, 6), m, a.x, a.y, a.z, false); const b = l[i + 1]; if (!b || a.distanceTo(b) < .001) return; const o = put(p, cyl(r, r, 1, 8), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, false); o.scale.y = a.distanceTo(b); o.quaternion.setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize()); }); }
{
  const reverb = (x, z) => { flaque(fixe, '#ffb765', .3, x, .02, z, 3.4, 3); };
  SX.forEach((x, i) => { reverb(x - 2.15, 1.27); if (!solo && i % 2) reverb(x, 3.68); });
  SX.forEach(x => { const l = new THREE.PointLight(0xffb765, .95, 4.4, 1.8); l.position.set(x - 2.15, 1.75, 1.45); nuitee.add(l); chauds.push(l); });
  if (!solo) {
    [[-.75, 0], [.35, .5], [1.35, -.1]].forEach(([x, z]) => { put(fixe, sph(.05), vif('#ffa63a', 6), SX[0] + x, .62, 6 + z, false); flaque(fixe, '#ff9a3c', .25, SX[0] + x, .03, 6 + z, 1.7, 1.7); }); // bougies de la terrasse
    trait(fixe, [V(SX[n - 1] - .15, 1.53, 4.62), V(SX[n - 1] + 1.55, 1.53, 4.62)], false, .025, vif('#a9dcff', 4)); flaque(fixe, '#7fc4ff', .2, SX[n - 1] + .7, .03, 4.4, 3, 2.2); // abribus
  }
}
const ombrage = (p, x, z, w, d, f) => { const o = flaque(p, '#ffffff', f, x, .012, z, w, d); o.material.blendSrc = THREE.ZeroFactor; o.material.blendDst = THREE.OneMinusSrcColorFactor; }; // ombre de contact, douce
const contact = grp(scene); SX.forEach(x => { ombrage(contact, x, -2.2, 6.2, 5.6, .8); ombrage(contact, x + 2.05, -2.4, 1.5, 5, .45); }); SX.forEach(x => ombrage(contact, x - 2.15, .95, .9, .9, .7));
if (!solo) for (let i = 0; i <= n; i++) ombrage(contact, i === n ? X1 - .7 : i ? SX[i] - 2.4 : X0 + .7, i % 2 ? 6.4 : 5.9, 2.2, 2.2, .6);
const lueurs = SX.map(x => { const l = new THREE.PointLight(0xffffff, 1.25, 7, 1.7); l.position.set(x + .2, 2.7, .75); nuitee.add(l); return l; });
function neon(i, ty, h, zf, em) { // le pignon souligné d'un trait, l'emblème au milieu
  const g = neons[i], c = NEON[ty], m = vif(c, 3.4), P = MAISONS[ty].doux, l = P[0][0] < 0 ? [...P.slice(1), P[0]] : P, z = zf + (ty ? .07 : .26); wipe(g); lueurs[i].color.copy(col(c)); lueurs[i].position.y = h * .62;
  trait(g, l.map(([x, y]) => V(x, h + y, z)), false, .032, m);
  const [x, y, k] = [[0, .66, .66], [0, .95, .8], [0, .95, .8], [0, 1, .85], [0, .66, .8], [.55, .55, .62]][ty], e = grp(g, x, h + y, zf + .15); if (ty && ty !== 5) put(e, cyl(.62, .62, .04, 36), '#1b2433', 0, 0, -.045, false).rotation.x = Math.PI / 2; e.scale.setScalar(k);
  ENSEIGNES[em]().forEach(([p, f]) => trait(e, p, f, .05, m));
  trait(g, [V(-HW + .06, GF + .16, zf + .26), V(HW - .06, GF + .16, zf + .26)], false, .022, m); // liseré au-dessus de l'enseigne
  bake(g); flaque(g, c, .24, .1, .025, 3.3, 5.4, 4.6); flaque(g, '#ffd9a0', .2, -.5, .022, 2.35, 3.4, 1.7);
}

/* ---------- Boutiques ---------- */
const W = 3.86, D = 3.4, GF = 1.55, FH = .98, roots = SX.map(x => grp(scene, x, 0, -2.4)), gens = SX.map(x => grp(scene, x, 0, 0)), pop = SX.map(() => 1), tops = SX.map(() => 5), keys = [], keys2 = [];
function bike(p, x, z, c) {
  const b = grp(p, x, .24, z), rod = (x1, y1, x2, y2) => { const o = put(b, cyl(.032, .032, 1, 8), c, (x1 + x2) / 2, (y1 + y2) / 2); o.scale.y = Math.hypot(x2 - x1, y2 - y1); o.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2; };
  [-.3, .3].forEach(u => put(b, tor(.2, .042), '#2b2f38', u));
  [[-.3, 0, -.12, .28], [-.12, .28, .2, .28], [-.12, .28, .02, 0], [.02, 0, .2, .28], [.3, 0, .18, .38], [-.3, 0, .02, 0]].forEach(a => rod(...a));
  box(b, .19, .07, .12, '#8a4a2a', -.13, .35, 0, .03); box(b, .07, .06, .3, '#2b2f38', .18, .41, 0, .03);
}
function vitrine(g, z, c, look) {
  if (look === 'velo') { bike(g, -1.15, z, c); bike(g, -.1, z, '#f4ede0'); }
  else if (look === 'tiers-lieu') [-1.2, -.1].forEach((x, i) => { put(g, cyl(.3, .3, .05, 24), '#fffaf0', x, .5, z); put(g, cyl(.04, .04, .5), '#5a5f66', x, .25, z); [-.42, .42].forEach(u => put(g, cyl(.12, .12, .28), i ? '#f4ede0' : c, x + u, .14, z)); box(g, .22, .02, .16, '#5a5f66', x, .54, z, .005); box(g, .22, .15, .02, '#5a5f66', x, .61, z - .08, .005); });
  else if (look === 'formation') { const b = grp(g, -1.1, .55, z); b.rotation.x = -.18; box(b, .95, .62, .05, '#fffaf0', 0, .1, 0, .02); box(b, .85, .52, .03, '#2f6f62', 0, .1, .03, .01); [[-.2, -.02], [0, .1], [.2, .2]].forEach(([x, y]) => box(b, .12, .04, .02, '#fffaf0', x, y + .02, .05, .005)); [-.38, .38].forEach(u => box(b, .05, .75, .05, '#c98d58', u, -.18, -.03, .01)); [-.2, .25].forEach(x => put(g, cyl(.14, .14, .3), c, x, .15, z)); }
  else [[-1.35, .19, .38, c], [-.9, .16, .32, '#d9b98f'], [-1.15, .5, .26, '#d9b98f'], [-.3, .2, .4, '#d9b98f'], [.12, .14, .28, c]].forEach(([x, y, s, k]) => { box(g, s, s * .95, s, k, x, y, z, .02); box(g, .05, s * .97, s + .01, '#fffaf0', x, y, z, .004); });
}

/* Avoir pignon sur rue : chaque maison tourne son pignon vers les clients. Le nom de l'équipe et sa couleur
   ne sont portés que par la devanture ; la forme du pignon suffit à reconnaître la maison de loin.        */
const HW = W / 2, ARDOISE = '#5a6570', TUILE = '#a65a41', ZINC = '#98a4ab', BOIS = '#6a4a35';
const MAISONS = [
  { mur: () => mat('#efe5d0'), cadre: '#efe5d0', toit: TUILE, haut: 2, fen: [.44, .62], volet: '#7d8f86', profil: [[-HW, 0], [HW, 0], [0, 2]] },                                                  // colombages
  { mur: () => mur('#a9573f', '#c9a48d', .3, .11, true), cadre: '#efe6d6', toit: ARDOISE, haut: 2.25, fen: [.42, .68], linteau: true, profil: redents() },                                       // redents flamands
  { mur: () => mur('#dfcfae', '#cbb98f', .62, .3, true), cadre: '#f3e9d2', toit: ARDOISE, haut: 2.05, fen: [.42, .74], arc: true, profil: cloche() },                                              // pignon chantourné
  { mur: () => mat('#e4ddd0'), cadre: '#f4efe6', toit: ZINC, haut: 1.95, fen: [.4, .78], balcon: true, profil: [[-HW, 0], [HW, 0], [HW - .42, 1.25], [0, 1.95], [-HW + .42, 1.25]] },            // comble brisé
  { mur: () => mur('#cbb087', '#e2d2b4', .3, .11, true), cadre: '#46545c', toit: ZINC, haut: 1.5, fen: [.62, .6], meneau: true, profil: arche() },                                                // halle à arche
  { mur: () => mur('#77857f', '#59665f', .16, 0), cadre: '#efe9dc', toit: ARDOISE, haut: 1.45, fen: [.6, .5], meneau: true, profil: [[-HW, 0], [HW, 0], [HW, .45], [0, 1.45], [0, .45], [-HW, 1.45]] } // atelier à sheds
];
MAISONS.forEach(M => M.doux = arrondi(M.profil));
function redents() { const p = [], m = 5, dx = HW / (m + .4), dy = 2.25 / m; for (let k = 0; k < m; k++) p.push([HW - k * dx, k * dy], [HW - k * dx, (k + 1) * dy]); return [...p, ...p.map(([x, y]) => [-x, y]).reverse()]; }
function cloche() { const p = [[HW, 0], [HW, .3], [HW - .18, .3]]; for (let k = 0; k <= 10; k++) { const t = k / 10; p.push([(HW - .3) - t * (HW - .95), .42 + 1.05 * t * t]); } for (let k = 0; k <= 7; k++) { const a = Math.PI / 2 * k / 7; p.push([Math.cos(a) * .65, 1.5 + Math.sin(a) * .55]); } return [...p, ...p.slice(0, -1).map(([x, y]) => [-x, y]).reverse()]; }
function arche() { return Array.from({ length: 25 }, (_, k) => { const a = Math.PI * k / 24; return [Math.cos(a) * HW, (k % 24 ? .25 : 0) + Math.sin(a) * 1.25]; }); }
function buildShop(i) {
  const s = S.shops[i], g = roots[i], ty = s.style % 6, M = MAISONS[ty], c = COUL[ty], fonce = mix(c, '#101820', .42), h = GF + s.etages * FH, zf = D / 2, neige = !S.saison; wipe(g); const sw = swayers.length;
  const mu = M.mur(), cadre = M.cadre, toit = neige ? '#eef1f1' : M.toit, sombre = '#46535d';
  box(g, W, h, D, mu, 0, h / 2, 0, .05); box(g, W + .12, .3, D + .1, '#b9ae9c', 0, .15, 0, .04);

  // étages
  const pane = f => f ? lit('#f7cf86', 1.1) : mat('#7f97a3'), [fw, fh] = M.fen;
  for (let f = 0; f < s.etages; f++) for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * .9, y = GF + f * FH + .56, z = zf + .02;
    box(g, fw + .13, fh + .13, .07, cadre, x, y, z, .01); box(g, fw, fh, .05, pane(f * 4 + k < s.allumees), x, y, z + .02, .005); box(g, .03, fh, .03, cadre, x, y, z + .045, .003); box(g, fw, .025, .03, cadre, x, y + fh * .16, z + .045, .003); box(g, fw + .2, .05, .13, cadre, x, y - fh / 2 - .08, z + .04, .01);
    if (M.meneau) [-.17, .17].forEach(u => box(g, .02, fh, .03, cadre, x + u * fw * 1.5, y, z + .045, .003));
    if (M.linteau) box(g, fw + .3, .11, .1, '#efe6d6', x, y + fh / 2 + .1, z + .01, .01);
    if (M.arc) put(g, cyl(fw / 2 + .06, fw / 2 + .06, .08, 20), cadre, x, y + fh / 2 + .02, z).rotation.x = Math.PI / 2;
    if (M.volet) [-1, 1].forEach(u => box(g, .15, fh + .04, .04, M.volet, x + u * (fw / 2 + .15), y, z + .02, .005));
    if (!f && k % 2 === 0 && s.fleurs) { box(g, fw + .16, .11, .14, '#8a5a40', x, y - fh / 2 - .02, z + .1, .01); [-.17, -.05, .07, .18].forEach((u, m) => put(g, ico(.075), m % 2 ? '#b8433f' : '#6f8f4e', x + u, y - fh / 2 + .08, z + .1)); }
    if (k < 3) { const zc = (k - 1) * 1.05; box(g, .06, fh + .13, fw + .13, cadre, HW + .01, y, zc, .01); box(g, .05, fh, fw, pane(f * 4 + k + 1 < s.allumees), HW + .025, y, zc, .005); box(g, .03, fh, .03, cadre, HW + .05, y, zc, .003); }
  }
  if (ty === 0) { // pans de bois
    for (let f = 0; f <= s.etages; f++) box(g, W + .04, .1, .06, BOIS, 0, GF + f * FH + .02, zf + .02, .01);
    for (let f = 0; f < s.etages; f++) [-HW + .06, -.9, 0, .9, HW - .06].forEach(x => box(g, .08, FH, .05, BOIS, x, GF + (f + .5) * FH, zf + .02, .01));
  }
  if (M.balcon) { const y = GF + (s.etages - 1) * FH + .16; box(g, W - .1, .06, .36, '#cfc7b8', 0, y, zf + .18, .01); box(g, W - .14, .03, .03, FONTE, 0, y + .36, zf + .34, .005); for (let k = 0; k < 19; k++) box(g, .018, .34, .018, FONTE, -HW + .12 + k * .2, y + .19, zf + .34, .003); for (let f = 1; f <= s.etages; f++) box(g, W + .06, .06, .1, cadre, 0, GF + f * FH - .02, zf + .03, .01); }
  if (ty === 2 || ty === 4) box(g, W + .1, .1, .16, cadre === '#46545c' ? '#e2d2b4' : cadre, 0, h - .02, zf + .04, .01);

  // le pignon et le toit derrière lui
  const pg = geos['pg' + ty] ||= extr(M.profil, .26, .01); put(g, pg, mu, 0, h - .01, zf - .13); put(g, pg, mu, 0, h - .01, -zf + .13);
  const prisme = (pts, d, k) => put(g, geos['to' + ty + (k || '')] ||= extr(pts, d, .01), toit, 0, h, 0);
  if (ty < 3) prisme(ty ? [[-HW - .04, 0], [HW + .04, 0], [0, 1.65]] : [[-HW, 0], [HW, 0], [0, 1.98]], D - .5);
  if (ty === 3) prisme(M.profil.map(([x, y]) => [x * 1.02, y + (y ? .06 : 0)]), D - .3);
  if (ty === 4) prisme(M.profil.map(([x, y]) => [x * .98, y * .94]), D - .5);
  if (ty === 5) { prisme([[-HW, 0], [HW, 0], [HW, .42], [.03, 1.42], [.03, .42], [-HW + .02, 1.42]], D - .5); box(g, .04, .8, D - .6, lit('#d8ecf0', .5), .02, h + .92, 0, .005); }
  if (ty === 0) { const a = Math.atan2(2, HW), L = Math.hypot(2, HW) + .22; [-1, 1].forEach(u => { const p = grp(g, u * (HW / 2 + .05), h + 1.02, 0); p.rotation.z = -u * a; box(p, L, .17, D + .4, toit, 0, 0, 0, .03); }); [[-.62, .95], [.62, .95]].forEach(([x, l]) => { const b = grp(g, x, h + .5, zf + .02); b.rotation.z = -Math.sign(x) * .75; box(b, .07, l, .05, BOIS, 0, 0, 0, .01); }); box(g, 2.1, .08, .05, BOIS, 0, h + .85, zf + .02, .01); box(g, .08, 1.7, .05, BOIS, 0, h + .95, zf + .02, .01); }
  if (ty === 1) { M.profil.filter((_, k) => k % 2 && k < 10).forEach(([x, y]) => [-1, 1].forEach(u => box(g, .4, .06, .34, neige ? '#f5f7f7' : '#efe6d6', u * (x - .15), h + y, zf - .13, .01))); }
  if (ty !== 0 && ty !== 5) { const y = h + (ty === 4 ? .72 : ty === 3 ? 1.05 : .95), q = ty === 4 ? .38 : .24; const o = put(g, cyl(q + .07, q + .07, .06, 28), cadre, 0, y, zf + .02); o.rotation.x = Math.PI / 2; put(g, cyl(q, q, .07, 28), lit('#f7cf86', 1.1), 0, y, zf + .03).rotation.x = Math.PI / 2; box(g, .03, q * 2, .03, cadre, 0, y, zf + .075, .003); box(g, q * 2, .03, .03, cadre, 0, y, zf + .075, .003); }
  if (ty !== 5) { const x = -1.05, y = h + (ty === 4 ? 1.1 : 1.35); box(g, .5, 1.3, .34, ty === 1 || ty === 4 ? mu : '#cdb79c', x, y, -.85, .01); box(g, .58, .07, .42, '#b9ae9c', x, y + .65, -.85, .01); [-.13, .13].forEach(u => put(g, cyl(.06, .075, .22, 10), '#b0623f', x + u, y + .78, -.85)); }

  // devanture peinte
  box(g, W - .06, GF - .06, .1, c, 0, GF / 2, zf + .03, .01); [-HW + .12, .66, HW - .12].forEach(x => box(g, .13, GF - .5, .05, fonce, x, .56, zf + .09, .01));
  box(g, 2.2, .78, .05, lit('#cfdadb', .5), -.63, .74, zf + .07, .005); [-.73, 0, .73].forEach(u => box(g, .035, .78, .04, c, -.63 + u, .74, zf + .095, .005)); box(g, 2.2, .04, .04, c, -.63, .98, zf + .095, .005); box(g, 2.2, .2, .04, fonce, -.63, .2, zf + .08, .01);
  box(g, .74, 1.12, .05, fonce, PORTE, .56, zf + .07, .005); box(g, .5, .66, .04, lit('#cfdadb', .5), PORTE, .74, zf + .09, .005); put(g, sph(.035), '#d8b767', PORTE + .27, .52, zf + .13); box(g, .9, .06, .26, '#cfc6b6', PORTE, .03, zf + .16, .01);
  box(g, W + .06, .5, .2, fonce, 0, GF - .17, zf + .1, .035); box(g, W + .14, .13, .3, fonce, 0, GF + .07, zf + .1, .03); put(g, geos.sign ||= new THREE.PlaneGeometry(3.4, .36), texte(s.nom, fonce, '#fbf3df', 9.4, LETTRES[ty]), 0, GF - .17, zf + .206, false);
  const st = grp(g, -.63, GF - .4, zf + .1); st.rotation.x = .42; if (ty % 3 === 1) for (let k = 0; k < 10; k++) box(st, .235, .07, .72, k % 2 ? '#f1eadb' : c, -1.035 + k * .23, 0, .35, .004); else box(st, 2.3, .08, .72, ty === 3 ? '#efe6d2' : mix(c, '#ffffff', .1), 0, 0, .35, .004); // store
  vitrine(g, zf + .5, c, S.look);
  if (neige) { box(st, 2.34, .09, .74, '#f5f8f9', 0, .06, .35, .02); box(g, W + .1, .06, .26, '#f5f8f9', 0, GF + .11, zf + .1, .02); for (let f = 0; f < s.etages; f++) for (let k = 0; k < 4; k++) box(g, fw + .2, .045, .14, '#f5f8f9', (k - 1.5) * .9, GF + f * FH + .56 - fh / 2 - .04, zf + .06, .015); const o = put(g, tor(.17, .05), '#4f7d3c', PORTE, .82, zf + .13); o.scale.z = .8; put(g, ico(.05), '#d8473f', PORTE, .66, zf + .17); }

  // ce que l'équipe a construit
  if (s.solaire) { const pente = [[HW / 2 + .12, 1, Math.atan2(2, HW)], [HW / 2, .87, Math.atan2(1.65, HW)], [HW / 2, .87, Math.atan2(1.65, HW)], [.78, 1.7, Math.atan2(.7, HW - .42)], [.75, 1.36, .42], [HW / 2, .98, Math.atan2(1, HW)]][ty]; for (let k = 0; k < 3; k++) { const p = grp(g, pente[0], h + pente[1] + .08, -.95 + k * .82); p.rotation.z = -pente[2]; box(p, 1.1, .05, .74, '#27405a', 0, 0, 0, .005); [-.28, 0, .28].forEach(u => box(p, .015, .055, .7, '#9fb4c2', u, .003, 0, .002)); } }
  if (s.antenne) { const a = grp(g, -.45, h + M.haut * .75, -1.2); put(a, cyl(.022, .022, 1.5, 6), sombre, 0, .5); [.75, .95, 1.15].forEach((y, k) => box(a, .5 - k * .1, .025, .025, sombre, 0, y, 0, .004)); put(a, geos.dish ||= new THREE.SphereGeometry(.24, 18, 8, 0, 6.3, 0, 1.1), mats.dish ||= new THREE.MeshStandardMaterial({ color: col('#e9e6df'), side: THREE.DoubleSide }), .05, .45, .05).rotation.set(-2.1, 0, -.5); }
  if (s.pub) { const b = grp(g, HW - .1, GF + .95, zf); box(b, .05, .05, .75, FONTE, 0, .5, .36, .01); box(b, .07, .8, .56, fonce, 0, .05, .42, .01); const o = put(b, cyl(.19, .19, .09, 24), lit('#fbe9c0', 1.2), 0, .12, .42); o.rotation.z = Math.PI / 2; box(b, .09, .07, .38, '#fbf3df', 0, -.2, .42, .005); }
  [[2.38, 2.7, .8], [2.38, .9, .62], [2.38, -.7, .62]].slice(0, s.arbres).forEach((a, k) => box(tree(g, ...a, k + i), .5, .34, .5, '#8a5a40', 0, .17, 0, .01));
  tops[i] = h + M.haut; swayers.length = sw; bake(g); neon(i, ty, h, zf, embleme(s.nom, ty));
}
function buildGens(i) { // clients refusés qui attendent, ou équipe devant sa boutique
  const s = S.shops[i], g = gens[i]; wipe(g);
  for (let k = 0; k < s.file; k++) { const p = perso(g, TON[(k + i) % 6], k); p.g.position.set(PORTE - k * .42, 0, .72 + k % 2 * .1); p.g.rotation.y = 2.4; }
  for (let k = 0; k < s.equipe; k++) { const p = perso(g, COUL[s.style % 6], k); p.g.position.set(-1.6 + k * .5, 0, .62 + k % 2 * .22); p.g.rotation.y = .5; }
  if (g.children.length) bake(g);
}

/* ---------- Événements ---------- */
const fete = grp(scene), van = grp(scene, X0 + 5, -.06, 3); let evCle;
if (!solo) {
  box(van, 1.7, 1, .95, '#fffaf0', -.25, .78, 0, .1); box(van, .75, .66, .92, '#fffaf0', .85, .6, 0, .1); box(van, .3, .3, .8, '#9cc3d8', 1, .84, 0, .05); box(van, 1.72, .16, .97, '#3f86d9', -.25, .42, 0, .03); box(van, .06, .12, .7, lit('#ffe2a0', 1.6), 1.22, .42, 0, .02);
  [[-.7, .45], [.75, .45], [-.7, -.45], [.75, -.45]].forEach(([x, z]) => { put(van, cyl(.23, .23, .16, 20), '#3f454d', x, .23, z).rotation.x = Math.PI / 2; put(van, cyl(.1, .1, .18), '#e8e2d6', x, .23, z).rotation.x = Math.PI / 2; });
  bake(van);
}
const pub = solo ? null : put(van, new THREE.PlaneGeometry(1.5, .5), mat('#fffaf0'), -.25, .82, .485, false);
function evenement(e) {
  if (solo || evCle === e) return; evCle = e; wipe(fete);
  const liv = { enligne: 'en ligne', couts: '+ 25 %' }[e]; pub.visible = !!liv; if (liv) pub.material = texte(liv, '#fffaf0', '#0f4c81', 3);
  if (e === 'fete') for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) {
    const u = k / 11, x = SX[i] - 2.1 + u * PAS; if (x > X1 - .2) break;
    const f = put(fete, geos.fanion ||= extr([[-.13, 0], [.13, 0], [0, -.3]], .03, 0), COUL[(k + i) % 6], x, 2.05 - 2 * u * (1 - u), .95); f.castShadow = true;
  }
  if (e === 'fete') SX.forEach(x => put(fete, cyl(.03, .03, .5), '#3f454d', x - 2.1, 2, .95));
  if (e === 'travaux') SX.filter((_, i) => i % 2 === 0).forEach(x => { const b = grp(fete, x + 1, -.05, 1.75); [-.5, .5].forEach(u => box(b, .06, .7, .06, '#5a5f66', u, .35, 0, .01)); for (let k = 0; k < 6; k++) box(b, .22, .2, .07, k % 2 ? '#fffaf0' : '#ef7a45', -.55 + k * .22, .6, 0, .01); [-1, 1].forEach(u => { put(b, cyl(.03, .16, .45), '#ef7a45', u, .24, .1); box(b, .36, .04, .36, '#ef7a45', u, .02, .1, .01); put(b, cyl(.075, .11, .1), '#fffaf0', u, .27, .1); }); });
  if (PANNEAUX[e]) { const x = n % 2 ? -2.4 : n === 2 ? -1.7 : n === 6 ? 0 : 1.6, b = grp(fete, x, 0, 4.15); [-1, 1].forEach(u => put(b, cyl(.045, .045, 1.5), '#5a5f66', u, .75)); box(b, 2.7, .72, .1, '#0f4c81', 0, 1.45, 0, .03); put(b, geos.pan ||= new THREE.PlaneGeometry(2.55, .6), texte(PANNEAUX[e], '#fffaf0', '#0f4c81', 4.25), 0, 1.45, .056, false); }
  if (fete.children.length) bake(fete);
}

/* ---------- Passants d'ambiance, puis vrais clients pendant l'ouverture ---------- */
const folk = Array.from({ length: solo ? 0 : 2 * n + 5 }, (_, i) => Object.assign(perso(scene, TON[i % 6], i), { wait: i * 1.1, i })); folk.forEach((p, i) => {
  p.g.scale.setScalar(.0001); const c = COUL[i % 6];
  p.tenue = [g => { put(g, sph(.186), c, 0, .905, -.015).scale.y = .82; put(g, sph(.055), '#f5f8f9', 0, 1.075); put(g, cyl(.145, .165, .1, 16), c, 0, .675); },
    null, g => { if (i % 2) { put(g, cyl(.3, .3, .03, 22), '#e3c78c', 0, .955); put(g, cyl(.15, .17, .13, 18), '#e3c78c', 0, 1.02); } },
    g => { if (i % 3 !== 2) { put(g, cyl(.016, .016, .9, 6), '#3f454d', .24, .92, .1); put(g, cyl(.06, .5, .22, 20), c, .24, 1.4, .1); } }].map(f => { const g = grp(p.g); f && f(g); g.children.length && bake(g); g.visible = false; return g; });
});
function start(p) {
  const side = Math.random() < .5 ? -1 : 1, parc = p.i % 4 === 3, z = parc ? 4.9 : .3 + Math.random() * .45, w = S.shops.map(s => 1 + s.allumees); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  const x = SX[Math.max(0, w.findIndex(v => (r -= v) < 0))] + PORTE, b = BX;
  p.path = parc ? [[side * b, z], [-side * b, z]] : [[side * b, z], [x, z], [x, -.72]]; p.k0 = 0; p.d = 0; p.v = .75 + Math.random() * .4; p.live = true; p.age = 0;
}
function walk(p, dt, t) {
  if (!p.live) { if (p.i >= actifs) return; p.wait -= dt; if (p.wait <= 0) start(p); else return; }
  const a = p.path[p.k0], b = p.path[p.k0 + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01; p.d += dt * p.v; p.age += dt;
  const u = Math.min(1, p.d / L), last = p.k0 === p.path.length - 2;
  p.g.position.set(a[0] + (b[0] - a[0]) * u, Math.abs(Math.sin(t * 9 + p.i)) * .03, a[1] + (b[1] - a[1]) * u); p.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  p.g.scale.setScalar(Math.max(.0001, Math.min(1, p.age * 2.5, (last ? L - p.d : 9) * 2.5)) * 1.12); marche(p, t);
  if (u >= 1) { if (last) { p.live = false; p.wait = .5 + Math.random() * 3; p.g.scale.setScalar(.0001); } else { p.k0++; p.d = 0; } }
}
const ACTIVITE = { velo: [70, 110, 125, 95], 'tiers-lieu': [100, 105, 80, 115], formation: [100, 110, 70, 120] }; let actifs = 0; // hiver, printemps, été, automne
const affluence = () => { const a = ACTIVITE[S.look] || ACTIVITE.velo; actifs = Math.max(2, Math.round(folk.length * Math.pow(a[S.saison] / Math.max(...a), 1.5))); };

/* ---------- Cyclistes sur la chaussée : aucun l'hiver, quelques-uns au printemps et à l'automne, beaucoup l'été ---------- */
const CYCLO = [0, .5, 1, .3], NV = solo ? 1 : n + 1, velos = Array.from({ length: NV }, (_, i) => {
  const g = grp(scene), f = grp(g), c = COUL[(i * 5 + 2) % 6], peau = ['#eab893', '#7d4b30', '#f2cdb0', '#b27a50'][i % 4], bas = i % 2 ? '#2f3a48' : '#6b5a49';
  bike(f, 0, 0, ['#f4ede0', '#2f3a48', '#c9452f', '#3f86d9'][i % 4]);
  const buste = put(f, cyl(.1, .14, .36, 16, .07), c, -.06, .8); buste.rotation.z = -.38;
  put(f, sph(.13), peau, .06, 1.07); put(f, sph(.142), i % 3 ? c : '#f4ede0', .055, 1.115).scale.y = .72; // le casque
  [-.13, .13].forEach(z => { const b = box(f, .06, .3, .07, c, .12, .8, z, .03); b.rotation.z = .62; put(f, sph(.04), peau, .2, .67, z); });
  put(f, sph(.035), lit('#ffe2a0', 1.6), .33, .6, 0);
  bake(f); g.visible = false;
  const legs = [-.09, .09].map(z => { const j = box(g, .085, .3, .1, bas, -.04, .44, z, .04); j.castShadow = false; return j; });
  return { g, legs, ph: (i + (i * .37 % .3)) / NV };
});
let nVelos = 0, tVelo = 0;
function rouler(dt) {
  tVelo += dt; const b = BX, chantier = S.event === 'travaux';
  velos.forEach((v, i) => {
    v.g.visible = i < nVelos; if (!v.g.visible) return;
    const x = b - (v.ph + tVelo * 2.6 / (2 * b)) % 1 * 2 * b; // ils remontent la rue, à contresens de la camionnette
    v.g.position.set(x, -.09, chantier ? 2.2 : i % 2 ? 2.02 : 1.55); v.g.rotation.y = Math.PI; v.g.scale.setScalar(1.3 * Math.max(.001, Math.min(1, (b - Math.abs(x)) * 1.1)));
    v.legs.forEach((j, k) => { const a = tVelo * 9 + i + k * Math.PI; j.position.y = .44 + Math.sin(a) * .07; j.rotation.z = Math.cos(a) * .45; });
  });
}
const foule = new Map();
function clients(liste) { // positions calculées par le jeu, dans le repère de l'ancienne rue (250 par enseigne)
  const vus = new Set();
  for (const c of liste) {
    if (!SX[c.i] && SX[c.i] !== 0) continue;
    let p = foule.get(c.cle); vus.add(c.cle);
    if (!p) { p = perso(scene, c.refuse ? '#a9aeb5' : COUL[S.shops[c.i].style % 6], foule.size); p.croix = grp(p.g, 0, 1.3); [.8, -.8].forEach(r => box(p.croix, .36, .1, .08, '#d3392f', 0, 0, 0, .01).rotation.z = r); bake(p.croix); foule.set(c.cle, p); }
    const dx = (c.x - (250 * c.i + 164)) / 250 * PAS, x = SX[c.i] + PORTE + dx, pres = Math.max(0, 1 - Math.abs(dx) / .9), z = .15 + c.voie / 24 * .8, bord = BX - Math.abs(x);
    p.g.visible = bord > 0; p.g.position.set(x, 0, z + ((c.refuse ? -.35 : -.8) - z) * pres);
    p.g.rotation.y = pres > .3 && !c.refuse ? Math.PI : (c.gauche ? -1 : 1) * Math.PI / 2; p.g.scale.setScalar(1.12 * Math.max(.001, Math.min(1, bord * 2, c.refuse ? 1 : Math.abs(dx) * 5)));
    p.croix.visible = c.triste; p.croix.rotation.y = az - p.g.rotation.y;
  }
  foule.forEach((p, k) => { if (!vus.has(k)) p.g.visible = false; });
}
const viderFoule = () => { foule.forEach(p => { wipe(p.g); scene.remove(p.g); }); foule.clear(); };

/* ---------- Neige et feuilles ---------- */
const NF = solo ? 0 : 22 * n + 130, fall = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 6, 5), new THREE.MeshStandardMaterial(), Math.max(1, NF)), fp = Array.from({ length: NF }, () => [(Math.random() * 2 - 1) * (X1 + 10), Math.random() * 9, Math.random() * 24 - 10]);
fall.visible = false; fall.frustumCulled = false; scene.add(fall);

/* ---------- Caméra ---------- */
let az = solo ? .7 : n > 4 ? .62 : Math.PI / 4, azT = az, VW = 1, VH = 1, haut = 7; const EL = .6155, v3 = new THREE.Vector3(), cz = (Z0 + Z1) / 2;
function frame() {
  cam.position.set(Math.sin(az) * Math.cos(EL), Math.sin(EL), Math.cos(az) * Math.cos(EL)).multiplyScalar(120); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (x, y, z) => { v3.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); };
  for (const x of [X0 + .5, X1 - .5]) for (const z of [Z0 + .6, solo ? 3.3 : 4.7]) { see(x, 0, z); see(x, .8, z); } SX.forEach((x, i) => see(x, Math.max(5.5, tops[i]) + (solo ? .7 : n > 4 ? 1.8 : 1.1), -3.9));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.max((x1 - x0) / VW, (y1 - y0) * 1.02 / VH);
  cam.left = cx - VW * k / 2; cam.right = cx + VW * k / 2; cam.top = cy + VH * k / 2; cam.bottom = cy - VH * k / 2; cam.updateProjectionMatrix();
  const a = v3.set(0, 0, 2.4).project(cam).clone(), d = v3.set(1, 0, 2.4).project(cam).sub(a); let lo = -G, hi = G; // où la chaussée quitte l'image
  for (const c of ['x', 'y']) if (Math.abs(d[c]) > 1e-6) { const u = (-1 - a[c]) / d[c], w = (1 - a[c]) / d[c]; lo = Math.max(lo, Math.min(u, w)); hi = Math.min(hi, Math.max(u, w)); }
  BX = Math.min(G - 8, Math.max(X1, -lo, hi) + 1.6);
}
let fx = null, TN = null, lent = false; const fondN = new THREE.Color(FOND), lireFond = () => { try { fondN.set(getComputedStyle(host).backgroundColor); } catch {} };
function calques() { // l'image de nuit garde les fortes lumières, pour en tirer les halos
  if (TN) [TN.a, ...TN.h1, ...TN.h2].forEach(t => t.dispose()); TN = null; if (!R.capabilities.isWebGL2 || !R.extensions.get('EXT_color_buffer_float')) return;
  fx ||= effets(THREE, R); const r = R.getPixelRatio(), w = Math.max(16, Math.round(VW * r)), h = Math.max(16, Math.round(VH * r)), a = new THREE.WebGLMultisampleRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false }); a.samples = lent ? 2 : 4; TN = { a, ...fx.halos(w, h) };
}
function size() { VW = host.clientWidth || 1; VH = host.clientHeight || 1; R.setPixelRatio(lent ? 1 : Math.min(devicePixelRatio, 2, Math.max(.75, Math.sqrt(3.2e6 / (VW * VH))))); R.setSize(VW, VH, false); calques(); frame(); draw(); }

/* ---------- Étiquettes, clic, rotation, jour ou nuit ---------- */
const pins = solo ? [] : SX.map((_, i) => { const b = document.createElement(onPick ? 'button' : 'span'); b.className = 'pin'; if (onPick) { b.type = 'button'; b.onclick = () => onPick(i); } b.append(document.createElement('span'), document.createElement('em')); host.append(b); return b; });
function place() {
  const P = pins.map((b, i) => { v3.set(SX[i], tops[i] + .8, -3.9).project(cam); const w = b.offsetWidth, h = b.offsetHeight; return { b, w, h, x: Math.max(6, Math.min(VW - w - 6, (v3.x + 1) / 2 * VW - w / 2)), y: (1 - v3.y) / 2 * VH - h / 2 }; });
  for (let i = n - 2; i >= 0 && P.length; i--) for (let j = i + 1; j < n; j++) { const a = P[i], c = P[j]; if (a.x < c.x + c.w + 4 && c.x < a.x + a.w + 4 && Math.abs(a.y - c.y) < a.h + 4) a.y = c.y - a.h - 4; }
  // plus de place en haut : l'étiquette se range à gauche de sa voisine
  for (let i = n - 2; i >= 0 && P.length; i--) { const a = P[i], c = P[i + 1]; a.y = Math.max(4, a.y); if (Math.abs(a.y - Math.max(4, c.y)) < a.h + 2 && a.x + a.w + 4 > c.x) a.x = Math.max(6, c.x - a.w - 6); }
  P.forEach(p => p.b.style.transform = `translate(${p.x}px,${Math.max(4, p.y)}px)`);
}
const ray = new THREE.Raycaster(); let drag = null;
cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, a: azT, m: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag) return; const d = e.clientX - drag.x; drag.m = Math.max(drag.m, Math.abs(d)); azT = Math.max(.25, Math.min(1.25, drag.a - d * .004)); if (calm) { az = azT; frame(); draw(); } });
cv.addEventListener('pointercancel', () => drag = null);
cv.addEventListener('pointerup', e => {
  if (drag && drag.m < 5 && onPick) { const r = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam); const h = ray.intersectObjects(roots, true)[0], i = h ? roots.findIndex(g => h.object.parent === g) : -1; if (i >= 0) onPick(i); }
  drag = null;
});
const plein = solo ? { on: () => false } : pleinEcran(host); plein.fin && stop.push(plein.fin);
let bouton = null;
if (!solo) { bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'moment'; bouton.onclick = () => { choix = nuit() ? 'jour' : 'nuit'; try { localStorage.setItem(CLE, choix); } catch {} prevenir(); }; host.append(bouton); }
function lumiere() {
  const N = nuit(); host.classList.toggle('nuit', N); if (bouton) bouton.textContent = N ? 'Voir de jour' : 'Voir de nuit';
  hemi.intensity = N ? .13 : .4; contre.intensity = N ? 0 : .16; hemi.color.set(N ? 0x8f9bff : 0xffffff); hemi.groundColor.set(N ? 0x4a3a78 : 0xe8c2a6); const q = Math.max(0, S.saison); sun.intensity = N ? .13 : [.72, .98, 1.1, 1][q]; sun.color.set(N ? 0x9fb8ff : [0xdfe9ff, 0xffe3bd, 0xffe6a8, 0xffc27e][q]); if (!N) hemi.color.set([0xdfeaff, 0xf1ecff, 0xe6f5ff, 0xffeeda][q]);
  if (!solo) host.style.setProperty('--ciel', N ? FOND : ['#dfe8ed', '#eef1e4', '#dcecf1', '#efe3d1'][q]);
  for (const h in glow) { const g = glow[h]; g.emissiveIntensity = N ? g.power * (g.power > 1.3 ? 2.6 : g.power > 1 ? .85 : .9) : .12; g.emissive.copy(col(N && h === '#cfdadb' ? '#ffd9a0' : h)); }
  ecrits.forEach(m => m.emissiveIntensity = N ? .8 : 0); nuitee.visible = N; tiles.material.roughness = N ? .55 : .7; tiles.material.color.set(N ? 0xffffff : 0xe2d3c4); solM.color.copy(tiles.material.color); solM.roughness = tiles.material.roughness; mat('#6c7178').roughness = N ? .38 : .7; // chaussée mouillée
  lireFond();
}
const surTheme = () => { lumiere(); draw(); }; abonnes.add(surTheme); stop.push(() => abonnes.delete(surTheme));

/* ---------- Mise à jour depuis le jeu ---------- */
let sais = -1;
function update(d) {
  S = d;
  if (sais !== S.saison) { sais = S.saison; paintGround(); plant(); fall.visible = !solo && !calm && sais !== 2; fall.material.color.copy(col(['#ffffff', '#f3b6c6', '', '#d9822f'][sais] || '#ffffff')); folk.forEach(p => p.tenue.forEach((g, i) => g.visible = i === sais)); lumiere(); }
  let neuf = false;
  S.shops.forEach((s, i) => {
    const k = [s.style, s.nom, s.etages, s.allumees, s.arbres, s.fleurs, s.solaire, s.antenne, s.pub, S.saison, S.look].join('|'), k2 = [s.style, s.file, s.equipe].join('|');
    if (k !== keys[i]) { if (keys[i] && !calm) pop[i] = 0; keys[i] = k; buildShop(i); neuf = true; }
    if (k2 !== keys2[i]) { keys2[i] = k2; buildGens(i); neuf = true; }
    const b = pins[i]; if (b) { b.style.setProperty('--c', COUL[s.style % 6]); b.firstChild.textContent = s.nom; b.lastChild.textContent = s.decouvert ? 'à découvert' : ''; if (onPick) { b.setAttribute('aria-label', 'Voir ' + s.nom + (s.decouvert ? ', à découvert' : '')); b.setAttribute('aria-pressed', S.picked === i); } }
  });
  evenement(S.event); folk.forEach(p => p.g.visible = !S.playing); affluence(); nVelos = Math.round(velos.length * CYCLO[S.saison]); rouler(0);
  if (S.playing) clients(S.clients); else if (foule.size) viderFoule();
  if (neuf) { lumiere(); frame(); }
  if (calm) draw();
}

/* ---------- Boucle ---------- */
let last = 0, lentes = 0, fige = false, vu = 0, seen = true, vivant = true;
function draw() { if (!vivant) return; place(); if (!TN) { R.setRenderTarget(null); return R.render(scene, cam); } R.setRenderTarget(TN.a); R.render(scene, cam); fx.finir(TN, TN.a.texture, null, fondN, nuit() ? 1.1 : .98); }
const io = new IntersectionObserver(e => seen = e[e.length - 1].isIntersecting); io.observe(host);
function loop(ms) {
  if (!vivant) return; requestAnimationFrame(loop);
  const t = ms / 1000, ecart = t - last, dt = Math.min(.05, Math.max(0, ecart)); last = t; if (!seen || host.closest('[inert]')) return;
  if (TN && !lent && ecart < 1 && (lentes = ecart > .045 ? lentes + 1 : 0) > 24) { lent = true; lentes = 0; chauds.forEach(l => l.visible = false); size(); } // machine lente : image allégée
  if (!plein.on()) fige = false; // on retente l'animation à chaque ouverture
  if (lent && !fige && plein.on() && ecart < 1 && (lentes = ecart > .07 ? lentes + 1 : 0) > 24) fige = true; // toujours trop lent en plein écran : image fixe, rafraîchie de temps en temps
  host.classList.toggle('fige', fige); if (fige && plein.on() && !drag && Math.abs(azT - az) < .0005) { if (t - vu < (S.playing ? .12 : 1)) return; vu = t; }
  if (Math.abs(azT - az) > .0005) { az += (azT - az) * Math.min(1, dt * 9); frame(); }
  roots.forEach((g, i) => { if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 2.2); g.scale.y = 1 + Math.sin(pop[i] * 9) * (1 - pop[i]) * .07; } else g.scale.y = 1; neons[i].scale.y = g.scale.y; });
  swayers.forEach((o, i) => o.rotation.z = Math.sin(t * 1.1 + i) * .025);
  if (S.playing) foule.forEach(p => p.g.visible && marche(p, t)); else folk.forEach(p => walk(p, dt, t));
  if (!solo) { const b = BX; van.position.x += dt * 1.9; if (van.position.x > b) van.position.x = -b; van.scale.setScalar(Math.max(.001, Math.min(1, (b - Math.abs(van.position.x)) * 1.1))); }
  rouler(dt);
  if (fall.visible) { fp.forEach((p, i) => { p[1] -= dt * [1.1, .45, 1, .7][S.saison]; if (p[1] < .05) p[1] = 9; dummy.position.set(p[0] + Math.sin(t + i) * .25, p[1], p[2]); dummy.updateMatrix(); fall.setMatrixAt(i, dummy.matrix); }); fall.instanceMatrix.needsUpdate = true; }
  draw();
}
const ro = new ResizeObserver(size); ro.observe(host); lumiere(); size();
if (!calm) requestAnimationFrame(loop);
function destroy() { vivant = false; ro.disconnect(); io.disconnect(); stop.forEach(f => f()); R.dispose(); R.forceContextLoss(); host.replaceChildren(); }
return { update, destroy, infos: () => R.info.render };
}

/* ========== L'intérieur d'une boutique ==========
   Une petite pièce le soir, comme une maquette. L'image s'affine sur une centaine de passes : à chaque passe, la
   lumière part d'un autre point du ciel, de la fenêtre ou d'un néon, et la moyenne donne des ombres douces.
   Ensuite plus rien n'est recalculé, jusqu'à la prochaine décision.                                        */
const PASSES = 110;
const DECORS = [ // mur, boiseries, sol, bois, assise, néon
  { mur: '#27305a', bord: '#c6cce4', sol: '#b98a78', bois: '#a5683a', cuir: '#2f62b4', neon: '#2f7dff', fen: 'grille', pose: 'carreaux' },
  { mur: '#54262a', bord: '#e2c9bd', sol: '#8c5f49', bois: '#7a4527', cuir: '#c9562a', neon: '#ff5a1c', fen: 'grille', pose: 'lames' },
  { mur: '#17413f', bord: '#c3dcd3', sol: '#a9b3a6', bois: '#b07b46', cuir: '#1c8f76', neon: '#12e8b0', fen: 'arche', pose: 'dalles' },
  { mur: '#45381f', bord: '#e6dcc0', sol: '#c39a68', bois: '#c08a4e', cuir: '#c98f1a', neon: '#ffb31a', fen: 'grille', pose: 'lames' },
  { mur: '#35204a', bord: '#cbc3dd', sol: '#b7aec6', bois: '#a3572e', cuir: '#b5583a', neon: '#ff2fa6', fen: 'grille', pose: 'lames' },
  { mur: '#173a4c', bord: '#dfe5dc', sol: '#a58560', bois: '#8a5a34', cuir: '#3f8a45', neon: '#43f07a', fen: 'hublot', pose: 'lames' }
];
const CIELS = ['#a9cdf2', '#f3a9c4', '#7fc4ee', '#f2a45c']; // hiver, printemps, été, automne

function createPiece(host) {
const THREE = window.THREE, cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
host.classList.add('rue3d', 'dedans');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); host.append(cv);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.physicallyCorrectLights = true; R.autoClear = false; R.setClearColor(0, 0); R.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80), piece = new THREE.Group(); scene.add(piece);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), col = h => new THREE.Color(h).convertSRGBToLinear();
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/* ---------- Formes arrondies ---------- */
const mats = {}, geos = {};
const mat = (h, rough = .5, metal = 0) => mats[[h, rough, metal]] ||= new THREE.MeshStandardMaterial({ color: col(h), roughness: rough, metalness: metal });
const lum = (h, p) => mats[['lum', h, p]] ||= Object.assign(new THREE.MeshBasicMaterial({ color: col(h).multiplyScalar(p) }), { lum: true });
const rond = (w, h, d, r = .06) => geos[['b', w, h, d, r]] ||= boiteRonde(THREE, w, h, d, r, 5);
const put = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = !o.material.lum; o.receiveShadow = true; p.add(o); return o; };
const box = (p, w, h, d, m, x, y, z, r) => put(p, rond(w, h, d, r), m, x, y, z);
const boule = (p, r, m, x, y, z) => put(p, geos['s' + r] ||= new THREE.SphereGeometry(r, 24, 18), m, x, y, z);
const anneau = (p, r, t, m, x, y, z, arc = Math.PI * 2) => put(p, geos[['t', r, t, arc]] ||= new THREE.TorusGeometry(r, t, 12, 36, arc), m, x, y, z);
const grp = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
// cylindre aux arêtes adoucies, éventuellement évasé
const pot = (p, a, b, h, m, x, y, z, r = .03) => put(p, geos[['p', a, b, h, r]] ||= (() => { r = Math.min(r, h / 2, a, b); const pts = [[0, -h / 2], [b - r, -h / 2], [b - r * .3, -h / 2 + r * .3], [b, -h / 2 + r], [a, h / 2 - r], [a - r * .3, h / 2 - r * .3], [a - r, h / 2], [0, h / 2]]; return new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 28); })(), m, x, y, z);
const tube = (p, pts, r, m, ferme = false) => put(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, ferme, 'catmullrom', .5), Math.max(12, pts.length * 5), r, 10, ferme), m);
const barre = (p, a, b, r, m) => { const o = pot(p, r, r, a.distanceTo(b), m, 0, 0, 0, r * .4); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize()); return o; };
const mM = new THREE.Matrix4(), mN = new THREE.Matrix3();
function fondre(g) { // une seule pièce par matière
  g.updateMatrixWorld(true); const par = new Map(), inv = g.matrixWorld.clone().invert();
  g.traverse(o => { if (o.isMesh) { par.has(o.material) || par.set(o.material, []); par.get(o.material).push(o); } });
  while (g.children.length) g.remove(g.children[0]);
  par.forEach((l, m) => {
    const n = l.reduce((t, o) => t + (o.geometry.index || o.geometry.attributes.position).count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), out = new THREE.BufferGeometry(); let k = 0;
    l.forEach(o => {
      const e = mM.multiplyMatrices(inv, o.matrixWorld).elements, w = mN.getNormalMatrix(mM).elements, ix = o.geometry.index?.array, p = o.geometry.attributes.position.array, q = o.geometry.attributes.normal.array, c = (o.geometry.index || o.geometry.attributes.position).count;
      for (let i = 0; i < c; i++, k += 3) {
        const v = (ix ? ix[i] : i) * 3, x = p[v], y = p[v + 1], z = p[v + 2], a = q[v], b = q[v + 1], d = q[v + 2], A = w[0] * a + w[3] * b + w[6] * d, B = w[1] * a + w[4] * b + w[7] * d, C = w[2] * a + w[5] * b + w[8] * d, L = Math.sqrt(A * A + B * B + C * C) || 1;
        P[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; N[k] = A / L; N[k + 1] = B / L; N[k + 2] = C / L;
      }
      Object.values(geos).includes(o.geometry) || o.geometry.dispose();
    });
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); put(g, out, m);
  });
}

/* ---------- Lumières : une passe, un tirage ---------- */
const dome = new THREE.DirectionalLight(0xffffff, 1), jour = new THREE.SpotLight(0xffffff, 1, 0, 1.35, 1, 2), feu = new THREE.PointLight(0xffffff, 1, 0, 2);
[[dome, 1024], [jour, 512], [feu, 512]].forEach(([l, t]) => { l.castShadow = true; l.shadow.mapSize.set(t, t); l.shadow.normalBias = .025; l.shadow.bias = -.0008; l.shadow.radius = 2; scene.add(l); });
Object.assign(dome.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 }); jour.shadow.camera.near = .05; feu.shadow.camera.near = .04; feu.shadow.camera.far = 14; scene.add(jour.target);
const HL = 2.5, H = 3.9, EP = .32; let foyers = [], fenetre = { y: 2, z: .9, w: 1.5, h: 2.6 }, D = DECORS[0], S = null, miroir = false; // une boutique sur deux est retournée : fenêtre à droite, établi à gauche
const cA = new THREE.Color(), cB = new THREE.Color();
function tirage(k) {
  const f = a => (.5 + k * a) % 1, u = f(.7548776662), a = f(.569840291) * Math.PI * 2, r = Math.sqrt(u);
  dome.position.set(r * Math.cos(a), Math.max(.12, Math.sqrt(1 - u)), r * Math.sin(a)).multiplyScalar(18);
  dome.color.copy(cA).lerp(cB, r * Math.cos(a) * .5 + .5); dome.intensity = 2.5;
  jour.position.set(-HL + .12, fenetre.y + (f(.618034) - .5) * fenetre.h, fenetre.z + (f(.4142136) - .5) * fenetre.w); jour.target.position.set(1.2, 0, fenetre.z * .4); jour.color.copy(col(CIELS[S.saison])); jour.intensity = 26;
  const e = foyers[k % foyers.length], p = e.pts[Math.floor(f(.2360679) * e.pts.length)]; feu.position.set(p.x + (f(.3247) - .5) * e.flou, p.y + (f(.7071) - .5) * e.flou, p.z + (f(.1803) - .5) * e.flou); feu.color.copy(col(e.c)); feu.intensity = e.p * foyers.length;
  if (miroir) [jour.position, jour.target.position, feu.position].forEach(p => p.set(p.z, p.y, p.x));
}

/* ---------- Calques : moyenne des passes, halo des sources, puis image finale ---------- */
const { passe, calque, cible, halos, finir } = effets(THREE, R);
const mMoy = passe(['a', 'b', 'k'], 'uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,v),texture2D(b,v),k);}');
let T = null, VW = 1, VH = 1, k = 0, vivant = true, visible = true;
const flottant = R.capabilities.isWebGL2 && R.extensions.get('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
function une() {
  tirage(k); const w = T.brut.width, h = T.brut.height; cam.setViewOffset(w, h, (k * .7548776662) % 1 - .5, (k * .569840291) % 1 - .5, w, h);
  R.setRenderTarget(T.brut); R.clear(); R.render(scene, cam); k++;
  calque(mMoy, T.b, { a: T.a.texture, b: T.brut.texture, k: 1 / k }); [T.a, T.b] = [T.b, T.a];
}
const fond = new THREE.Color('#101d2e');
const montrer = () => finir(T, T.a.texture, null, fond, 1.15);
const debut = () => lent ? foyers.length : foyers.length * 2;
function refaire() { k = 0; if (!vivant || !S || !T) return; R.info.reset(); for (let i = 0; i < debut(); i++) une(); montrer(); lancer(); }
let boucle = 0, avant = 0, lentes = 0, lent = false; // machine lente : une passe par image et une définition réduite
function lancer() { if (!boucle && vivant) boucle = requestAnimationFrame(tour); }
function tour(ms) {
  boucle = 0; if (!vivant || !S || !visible) return;
  const dt = ms - avant; avant = ms; if (!lent && dt < 1000 && (lentes = dt > 70 ? lentes + 1 : 0) > 5) { lent = true; taille(); return; }
  if (Math.abs(azT - az) > .002) { az += (azT - az) * .3; cadrer(); refaire(); return; }
  if (k >= PASSES) return; if (!host.closest('[inert]')) { une(); if (!lent) une(); montrer(); } lancer();
}

/* ---------- Cadrage ---------- */
let az = Math.PI / 4, azT = az; const EL = .56;
function cadrer() {
  cam.position.set(Math.sin(az) * Math.cos(EL), Math.sin(EL), Math.cos(az) * Math.cos(EL)).multiplyScalar(30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9; const A = -HL + .15, B = HL - .15;
  for (const [x, y, z] of [[A, 0, A], [B, 0, A], [A, 0, B], [B, 0, B], [A, H - .45, A], [B, H - .45, A], [A, H - .45, B]]) { const q = V(x, y, z).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  const e = Math.max((x1 - x0) / VW, (y1 - y0) / VH), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; cam.left = cx - VW * e / 2; cam.right = cx + VW * e / 2; cam.top = cy + VH * e / 2; cam.bottom = cy - VH * e / 2; cam.updateProjectionMatrix();
}
function taille() {
  VW = host.clientWidth || 1; VH = host.clientHeight || 1; const r = lent ? 1 : Math.min(devicePixelRatio, 2, Math.max(.75, Math.sqrt(2.2e6 / (VW * VH)))); R.setPixelRatio(r); R.setSize(VW, VH, false); const w = Math.round(VW * r), h = Math.round(VH * r), N = THREE.NearestFilter, F = THREE.HalfFloatType;
  if (T) [T.a, T.b, T.brut, ...T.h1, ...T.h2].forEach(t => t.dispose());
  T = { brut: cible(w, h, F, N, true), a: cible(w, h, flottant, N, false), b: cible(w, h, flottant, N, false), ...halos(w, h) }; cadrer(); refaire();
}
let prise = null; cv.addEventListener('pointerdown', e => { prise = { x: e.clientX, a: azT }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (prise) { azT = Math.max(.42, Math.min(1.15, prise.a - (e.clientX - prise.x) * .004)); lancer(); } }); ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => prise = null));

/* ---------- Objets ---------- */
const NOIR = '#23242e', OR = mat('#c9964a', .3, .7), ACIER = mat('#aeb4c0', .3, .6), VERT = ['#3f8f4a', '#2f6f3f', '#6fae4e'];
const PEAU = ['#eab893', '#7d4b30', '#f2cdb0', '#b27a50'], CHEV = ['#3b261b', '#1d1a1c', '#a5652e', '#8f8a86'];
function figurine(p, x, z, ry, c, i, tablier) { // un pion rond par personne
  const g = grp(p, x, .06, z, ry), peau = PEAU[i % 4]; [-.11, .11].forEach(u => box(g, .17, .3, .2, '#2b3040', u, .15, 0, .07)); pot(g, .2, .27, .58, c, 0, .56, 0, .12);
  if (tablier) box(g, .3, .36, .06, tablier, 0, .5, .23, .03); [-1, 1].forEach(u => { const b = box(g, .12, .4, .14, c, u * .28, .58, .04, .06); b.rotation.z = u * .22; boule(g, .065, peau, u * .33, .37, .06); });
  boule(g, .235, peau, 0, 1.06, 0); const h = boule(g, .25, CHEV[i % 4], 0, 1.12, -.045); h.scale.set(1, .88, .95); if (i % 3 === 1) boule(g, .11, CHEV[i % 4], 0, 1.36, -.08); [-.08, .08].forEach(u => boule(g, .025, NOIR, u, 1.05, .225)); boule(g, .03, mix(peau, '#d9705a', .35), 0, 1, .235);
}
function velo(p, x, y, z, ry, c) {
  const g = grp(p, x, y, z, ry), b = (a, d, e, f, r = .05, m = c) => barre(g, V(a, d), V(e, f), r, m); [-.62, .62].forEach(u => { anneau(g, .4, .065, NOIR, u, .42, 0); anneau(g, .33, .018, ACIER, u, .42, 0); boule(g, .07, ACIER, u, .42, 0); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; barre(g, V(u, .42), V(u + Math.cos(a) * .34, .42 + Math.sin(a) * .34), .009, ACIER); } });
  b(-.62, .42, -.24, .98); b(-.24, .98, .4, 1.02); b(-.3, .85, .02, .4); b(.02, .4, .42, .95); b(.62, .42, .38, 1.16); b(-.62, .42, .02, .4, .035); barre(g, V(.38, 1.16, -.26), V(.38, 1.16, .26), .035, NOIR); [-.26, .26].forEach(u => barre(g, V(.38, 1.16, u), V(.26, 1.18, u), .045, '#8a4a2a')); box(g, .36, .09, .19, '#8a4a2a', -.29, 1.06, 0, .045); anneau(g, .1, .025, OR, .02, .4, .06);
}
function plante(p, x, z, s, i) { const g = grp(p, x, .05, z); g.scale.setScalar(s); pot(g, .26, .19, .4, i % 2 ? '#e7dccb' : '#c06a48', 0, .2, 0, .05); for (let j = 0; j < 7; j++) { const a = j * 2.4, f = boule(g, .2, VERT[j % 3], Math.cos(a) * .17, .62 + j % 3 * .13, Math.sin(a) * .17); f.scale.set(.62, 1.3, .62); f.rotation.set(Math.sin(a) * .6, 0, -Math.cos(a) * .6); } }
function chaise(p, x, z, ry, c) { const g = grp(p, x, .05, z, ry); for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = barre(g, V(0, .13), V(Math.cos(a) * .38, .09, Math.sin(a) * .38), .05, NOIR); b.castShadow = true; boule(g, .06, NOIR, Math.cos(a) * .4, .06, Math.sin(a) * .4); } pot(g, .06, .06, .4, NOIR, 0, .32, 0); [.56, .67].forEach(y => box(g, .74, .14, .7, c, 0, y, 0, .07)); const d = grp(g, 0, 1.08, .36); d.rotation.x = .16; [-.05, .07].forEach((q, i) => box(d, .66 - i * .06, .7, .14, c, 0, 0, q - .05, .07)); }
function caissette(p, x, y, z, s, c) { box(p, s, s * .8, s, c, x, y + s * .4, z, .035); box(p, s * .24, s * .81, s + .01, mix(c, '#ffffff', .55), x, y + s * .405, z, .01); }

const MAITRES = [ // la pièce qu'on ne trouve que dans cette maison
  (g, c) => { for (let i = 0; i < 5; i++) anneau(g, .4 + i * .045, .06, i % 2 ? '#c08a48' : '#d9a862', 0, .1 + i * .11, 0).rotation.x = Math.PI / 2; pot(g, .4, .36, .12, '#a87434', 0, .1, 0); anneau(g, .5, .045, '#c08a48', 0, .56, 0, Math.PI); [['#d8402f', -.2, .1], ['#e8a02c', .18, .16], ['#6fae4e', 0, -.2], ['#d8402f', .22, -.14], ['#8f4fa8', -.24, -.16]].forEach(([h, x, z]) => boule(g, .19, mat(h, .35), x, .6, z)); const b = barre(g, V(-.05, .45, .12), V(.38, 1.25, .2), .085, '#d79a52'); b.castShadow = true; },
  (g, c) => { [0, 2.094, 4.189].forEach(a => barre(g, V(Math.cos(a) * .42, .02, Math.sin(a) * .42), V(Math.cos(a) * .08, .75, Math.sin(a) * .08), .045, D.bois)); pot(g, .16, .12, .14, OR, 0, .74, 0); const s = grp(g, 0, 1.24); s.rotation.z = .4; boule(s, .42, mat('#2f6f9f', .3)); [[.3, .22, .2, .2], [-.05, .1, .39, .17], [.1, -.24, .32, .13], [-.28, .26, .15, .16], [.36, -.08, .1, .12], [-.3, -.18, .22, .13]].forEach(([x, y, z, r]) => boule(s, r, mat('#79a85a', .6), x * .82, y * .82, z * .82)); anneau(s, .5, .03, OR); barre(s, V(0, -.52), V(0, .52), .025, OR); },
  (g, c) => { [-.62, .62].forEach((u, i) => { pot(g, .36, .4, .42, i ? c : D.bord, u, .26, 0, .14); pot(g, .37, .37, .1, i ? D.bord : c, u, .52, 0, .05); }); box(g, 1.5, .1, .42, D.bois, 0, .62, 0, .05); [-.4, .1].forEach((u, i) => { pot(g, .1, .08, .18, i ? c : '#f0e6d6', u, .76, 0, .03); anneau(g, .06, .02, i ? c : '#f0e6d6', u + .12, .76, 0); }); box(g, .34, .05, .24, '#e8a02c', .5, .7, 0, .02); },
  (g, c) => { pot(g, .46, .34, .55, '#e7dccb', 0, .28, 0, .08); pot(g, .4, .4, .04, '#4b3527', 0, .54, 0); tube(g, [V(0, .5), V(.05, .95), V(-.04, 1.35), V(.02, 1.7)], .075, '#7a5436'); [[0, 1.95, 0, .44], [.36, 1.72, .1, .32], [-.36, 1.75, .06, .34], [.05, 1.66, .36, .3], [.02, 1.7, -.34, .3], [.14, 2.28, .02, .28]].forEach(([x, y, z, r], i) => boule(g, r, mat(VERT[i % 3], .6), x, y, z)); },
  (g, c) => { pot(g, .34, .42, .16, NOIR, 0, .08, 0, .05); [.22, .32, .42].forEach(y => anneau(g, .2, .045, ACIER, 0, y, 0).rotation.x = Math.PI / 2); pot(g, .2, .2, .32, ACIER, 0, .32, 0); const b = boule(g, .44, lum('#ffcf70', 1.7), 0, .98, 0); b.scale.y = 1.08; pot(g, .25, .2, .2, lum('#ffcf70', 1.7), 0, .56, 0); foyers.push({ c: '#ffb64a', p: 9, flou: .4, pts: [V(-1.45, 1.05, 1.5)] }); },
  (g, c) => { const b = grp(g, .1, .62, -.1, .35); b.rotation.x = -.22; anneau(b, .44, .15, '#f1ece2'); [0, 1, 2, 3].forEach(i => { const a = anneau(b, .44, .157, '#d8402f', 0, 0, 0, .5); a.rotation.z = i * Math.PI / 2 + .5; }); pot(g, .17, .2, .1, OR, -.62, .06, .25); pot(g, .14, .14, .34, lum('#ffb65a', 2.2), -.62, .28, .25); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + .6; barre(g, V(-.62 + Math.cos(a) * .17, .1, .25 + Math.sin(a) * .17), V(-.62 + Math.cos(a) * .17, .48, .25 + Math.sin(a) * .17), .02, OR); }); pot(g, .06, .19, .14, OR, -.62, .52, .25); anneau(g, .1, .02, OR, -.62, .66, .25); foyers.push({ c: '#ff9a3c', p: 4, flou: .12, pts: [V(-2.02, .36, 1.8)] }); }
];

/* ---------- La pièce ---------- */
function construire(s) {
  piece.traverse(o => o.geometry && !Object.values(geos).includes(o.geometry) && o.geometry.dispose()); while (piece.children.length) piece.remove(piece.children[0]); piece.matrixAutoUpdate = false; piece.matrix.identity(); miroir = s.style % 2 === 1; const sens = miroir ? -1 : 1;
  const ty = s.style % 6, c = COUL[ty], se = S.saison, look = S.look, g = piece; D = DECORS[ty]; foyers = []; const bord = mat(D.bord, .55), paroi = mat(D.mur, .75);
  cA.copy(col(mix(CIELS[se], '#cfcdf0', .6))); cB.copy(col(mix(D.neon, '#c2cdf6', .78)));
  // socle, murs épais, corniche
  const LG = 18, HT = 14; box(g, LG + EP, HT, EP, paroi, -HL - EP + (LG + EP) / 2, HT / 2 - .3, -HL - EP / 2, .04); box(g, EP, HT, LG + EP, paroi, -HL - EP / 2, HT / 2 - .3, -HL - EP + (LG + EP) / 2, .04); box(g, LG, .5, LG, mat(mix(D.sol, '#5a3a4a', .1), .5), -HL + LG / 2, -.205, -HL + LG / 2, .02); // les murs et le sol continuent hors champ
  // sol
  const sol = i => mat(mix(D.sol, i % 2 ? '#ffffff' : '#5a3a4a', i % 3 * .05), .5);
  if (D.pose === 'lames') for (let i = 0; i < 8; i++) { const z = -HL + .3125 + i * .625, q = [-.7, .9, .1, -1.3][i % 4]; [[-HL, q], [q, HL]].forEach(([a, b], j) => box(g, b - a - .025, .12, .6, sol(i + j), (a + b) / 2, 0, z, .025)); }
  else { const n = D.pose === 'carreaux' ? 6 : 4, w = 2 * HL / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) box(g, w - .025, .12, w - .025, sol(D.pose === 'carreaux' ? i + j : i * 2 + j), -HL + w * (i + .5), 0, -HL + w * (j + .5), .025); }

  // la fenêtre : la saison est dehors
  const F = fenetre = D.fen === 'hublot' ? { y: 2.3, z: .85, w: 1.7, h: 1.7 } : D.fen === 'arche' ? { y: 1.75, z: .85, w: 1.7, h: 2.5 } : { y: 1.95, z: .85, w: 1.9, h: 3.1 }, f = grp(g, -HL, F.y, F.z, Math.PI / 2), ciel = lum(CIELS[se], .85), W = F.w / 2, G = F.h / 2, m2 = (h, p = .7) => lum(h, p);
  const vue = (x, y, r, h, p) => { const o = boule(f, r, m2(h, p), x, y, .02); o.scale.z = .06; };
  if (D.fen === 'hublot') { const o = pot(f, .8, .8, .06, ciel, 0, 0, .0); o.rotation.x = Math.PI / 2; anneau(f, .84, .13, OR, 0, 0, .06); for (let i = 0; i < 8; i++) boule(f, .045, NOIR, Math.cos(i * .785 + .39) * .84, Math.sin(i * .785 + .39) * .84, .19); }
  else { box(f, F.w, F.h, .05, ciel, 0, 0, 0, .01); [-W, W].forEach(x => box(f, .15, F.h + .15, .2, bord, x, 0, .05, .05)); box(f, F.w + .3, .16, .3, bord, 0, -G, .09, .06); if (D.fen === 'arche') { const o = pot(f, W, W, .05, ciel, 0, G, 0); o.rotation.x = Math.PI / 2; anneau(f, W, .08, bord, 0, G, .05, Math.PI); box(f, F.w, .09, .12, bord, 0, G, .05, .03); } else box(f, F.w + .26, .2, .26, bord, 0, G, .07, .06); box(f, .1, F.h + (D.fen === 'arche' ? W : 0), .1, bord, 0, D.fen === 'arche' ? W / 2 : 0, .05, .03); [-.17, .17].forEach(y => box(f, F.w, .1, .1, bord, 0, y * F.h, .05, .03)); }
  const bas = D.fen === 'hublot' ? -.45 : -G + .25, e = D.fen === 'hublot' ? .55 : 1;
  if (se === 0) { [[-.4, .36], [.15, .3], [.55, .34]].forEach(([x, r]) => vue(x * e, bas, r * e, '#ffffff', 1)); for (let i = 0; i < 9; i++) vue(((i * .618) % 1 - .5) * F.w * .8 * e, ((i * .381) % 1 - .3) * F.h * .6 * e, .045, '#ffffff', 1.05); }
  if (se === 1) { [[-.5, 0, .34, '#f7d3df'], [-.1, .12, .3, '#ee86ab'], [.4, .02, .36, '#f7d3df'], [.62, .3, .2, '#ee86ab']].forEach(([x, y, r, h]) => vue(x * e, bas + y * e, r * e, h, .85)); }
  if (se === 2) { vue(.35 * e, G * .5 * e, .26 * e, '#fff0a8', 1.5); [[-.45, 0, .38, '#4f9a55'], [.1, -.06, .34, '#3c8147'], [.55, .04, .32, '#5fae5c']].forEach(([x, y, r, h]) => vue(x * e, bas + y * e, r * e, h, .7)); }
  if (se === 3) { [[-.5, .02, .36, '#d8702a'], [0, .1, .32, '#b8442a'], [.5, 0, .36, '#e0952e']].forEach(([x, y, r, h]) => vue(x * e, bas + y * e, r * e, h, .75)); for (let i = 0; i < 5; i++) vue(((i * .618) % 1 - .5) * F.w * .7 * e, ((i * .381) % 1 - .2) * F.h * .55 * e, .06, '#c8562a', .8); }

  // l'échelle à étagères, dans l'angle : la marchandise y monte avec la capacité
  [-2.12, -1.02].forEach(z => tube(g, [V(-1.75, .05, z), V(-1.95, 1.4, z), V(-2.08, 2.75, z), V(-2.2, 2.98, z), V(-2.33, 2.75, z), V(-2.36, 1.4, z), V(-2.38, .05, z)], .06, bord));
  const ET = [.62, 1.4, 2.18]; ET.forEach((y, i) => box(g, .66 - i * .07, .1, 1.24, D.bois, -2.08 - i * .03, y, -1.57, .035));
  const pr = [c, '#d9a862', D.bord, '#c06a48']; for (let i = 0; i < s.expo - 1; i++) { const n = i % 3, y = ET[Math.floor(i / 3)] + .05, z = -1.95 + n * .38; if (i >= 9) break; if (look === 'velo' && i % 2) { boule(g, .17, mat(pr[i % 4], .3), -2.05, y + .1, z).scale.y = .85; } else if (look === 'formation' || (look === 'tiers-lieu' && i % 2)) [0, 1, 2].forEach(q => box(g, .3, .075, .26, pr[(i + q) % 4], -2.05 + q * .012, y + .045 + q * .08, z, .02)); else caissette(g, -2.05, y, z, .29, pr[i % 4]); }
  const bou = grp(g, -2.2, 2.98, -1.57); // bougie : le foyer chaud de l'angle
  pot(g, .24, .2, .08, '#a8402c', -2.05, 2.27, -1.3, .03); pot(g, .12, .13, .34, mat('#f2b48c', .6), -2.05, 2.46, -1.3, .04); const fl = boule(g, .07, lum('#ffa63a', 7), -2.05, 2.75, -1.3); fl.scale.y = 1.7; foyers.push({ c: '#ff7a26', p: 5.5, flou: .1, pts: [V(-2, 2.82, -1.28)] });

  // l'établi
  box(g, 3.5, .17, 1.1, bord, .68, 1.18, -1.86, .06); [-.85, 2.2].forEach(x => { [-2.25, -1.48].forEach(z => box(g, .13, 1.1, .13, NOIR, x, .6, z, .05)); box(g, .13, .13, .9, NOIR, x, .1, -1.86, .05); });
  const cy = lum('#8fe3ff', 1.05); for (let i = 0; i < s.ecrans; i++) { const q = grp(g, .15 + i * .78, 1.27, -2.02, i ? -.1 : .1); pot(q, .17, .19, .05, NOIR, 0, .03, 0); box(q, .08, .3, .08, NOIR, 0, .16, 0, .03); box(q, .74, .52, .08, NOIR, 0, .5, 0, .04); box(q, .64, .42, .02, cy, 0, .5, .045, .01); [.26, .38, .52].forEach((h, j) => box(q, .1, h * .6, .02, lum(j === 2 ? D.neon : '#2f6f9f', 1), (-.18 + j * .18) * sens, .33 + h * .3, .06, .01)); }
  if (s.ecrans) foyers.push({ c: '#6fd0ff', p: 1.6 + s.ecrans * .9, flou: .2, pts: Array.from({ length: s.ecrans }, (_, i) => V(.15 + i * .78, 1.8, -1.78)) });
  const ca = grp(g, -.58, 1.27, -1.95, .35); box(ca, .5, .46, .42, bord, 0, .24, 0, .09); box(ca, .34, .28, .03, lum('#c9f2ff', 1.5), 0, .27, .2, .02); for (let i = 0; i < 3; i++) box(ca, .3, .025, .035, NOIR, 0, .18 + i * .09, .205, .005);
  box(g, .86, .07, .32, bord, .3, 1.3, -1.52, .03); for (let i = 0; i < 24; i++) box(g, .075, .05, .07, [D.bord, D.bord, c, '#d8604a'][i * 7 % 11 % 4], -.05 + i % 8 * .1, 1.35, -1.61 + (i / 8 | 0) * .09, .015); const so = boule(g, .09, bord, .93, 1.31, -1.5); so.scale.set(.8, .55, 1.15);
  box(g, .34, .05, .3, D.bois, 1.55, 1.29, -1.53, .02); pot(g, .15, .11, .24, mat(c, .3), 1.55, 1.43, -1.53, .04); anneau(g, .075, .025, mat(c, .3), 1.72, 1.43, -1.53); pot(g, .12, .12, .02, '#4b2a1c', 1.55, 1.545, -1.53);
  chaise(g, .35, -.78, Math.PI + .5, D.cuir);

  // le néon de la maison
  const ne = grp(g, 1.7, 2.95, -HL + .1), tn = lum(D.neon, 3.2), pn = []; box(ne, .1, .1, .1, NOIR, 0, 0, -.06, .02); ENSEIGNES[embleme(s.nom, ty)]().forEach(([p, q]) => { tube(ne, p, .04, tn, q); p.forEach(a => pn.push(V(a.x + 1.7, a.y + 2.95, -HL + .5))); }); foyers.push({ c: D.neon, p: 12, flou: .08, pts: pn });

  // affiches, guirlande d'ampoules : publicité et qualité
  for (let i = 0; i < s.affiches; i++) { const a = grp(g, -1.62 + i * .62, 2.85 + (i % 2) * .12, -HL + .03), h = [c, '#e8a02c', '#d8604a', '#3f8f9f'][i]; box(a, .52, .72, .05, '#efe6d8', 0, 0, 0, .02); box(a, .42, .36, .03, h, 0, .12, .025, .01); boule(a, .11, '#efe6d8', .04, .12, .03).scale.z = .15; [-.15, -.23].forEach((y, j) => box(a, .36 - j * .12, .04, .03, NOIR, -j * .06, y, .025, .01)); }
  const na = 2 + s.qualite * 2, fil = Array.from({ length: 25 }, (_, i) => V(-HL + .1 + i / 24 * 4.8, 3.62 - Math.abs(Math.sin(i / 24 * Math.PI * 3)) * .26, -HL + .16)), am = []; tube(g, fil, .012, NOIR); for (let i = 0; i < na; i++) { const q = fil[Math.round((i + .5) / na * 24)]; boule(g, .055, lum('#ffc56a', 4), q.x, q.y - .07, q.z); am.push(V(q.x, q.y - .1, q.z + .12)); } foyers.push({ c: '#ffae52', p: 1.5 + s.qualite * 1.1, flou: .05, pts: am });
  if (s.qualite > 2) { pot(g, 1.25, 1.25, .05, mat(mix(c, D.mur, .35), .95), .35, .085, .75, .02); if (s.qualite > 3) anneau(g, 1.08, .025, mat(D.bord, .95), .35, .1, .75).rotation.x = Math.PI / 2; }

  // le métier, au centre
  if (look === 'velo') { velo(g, .75, .42, .95, .62, mat(mix(c, '#ffffff', .12), .3)); pot(g, .34, .4, .07, NOIR, .75, .13, .95); barre(g, V(.7, .12, .97), V(.7, .95, .97), .05, NOIR); box(g, .44, .3, .28, '#d8402f', 2.15, .22, -.2, .05); anneau(g, .1, .025, NOIR, 2.15, .38, -.2, Math.PI); if (s.expo > 5) velo(g, 2.02, .08, -.62, 1.35, D.bord); }
  else if (look === 'tiers-lieu') { pot(g, .72, .72, .1, D.bois, .6, .78, .85, .04); pot(g, .07, .07, .7, NOIR, .6, .42, .85); pot(g, .36, .4, .06, NOIR, .6, .12, .85); box(g, .46, .03, .3, ACIER, .6, .85, .85, .015); const p = box(g, .46, .3, .03, ACIER, .6, 1.01, .69, .015); p.rotation.x = -.2; box(g, .4, .24, .02, cy, .6, 1.01, .712, .005).rotation.x = -.2; pot(g, .09, .07, .15, c, .98, .9, 1, .03); [[1.55, .95], [.5, 1.75]].forEach(([x, z]) => pot(g, .27, .3, .42, D.cuir, x, .26, z, .1)); }
  else if (look === 'formation') { const t = grp(g, .85, 0, .55, .5); [[-.55, .25], [.55, .25], [0, -.4]].forEach(([x, z]) => barre(t, V(x, .06, z), V(x * .55, 1.95, 0), .045, D.bois)); const q = grp(t, 0, 1.3, .12); q.rotation.x = -.13; box(q, 1.35, .95, .08, '#f3eee4', 0, 0, 0, .04); [.3, .5, .72].forEach((h, i) => box(q, .17, h * .7, .03, [D.neon, '#e8a02c', c][i], (-.38 + i * .28) * sens, -.3 + h * .35, .05, .015)); barre(q, V(-.45 * sens, -.1, .06), V(.42 * sens, .34, .06), .018, '#d8402f'); [[1.75, 1.35], [.75, 1.75]].forEach(([x, z]) => pot(g, .26, .29, .42, D.cuir, x, .26, z, .1)); }
  else { [[.55, .8, .62, '#d9a862'], [1.2, .75, .5, c], [.85, 1.35, .44, D.bord]].forEach(([x, z, w, h]) => caissette(g, x, .06, z, w, h)); caissette(g, .6, .56, .8, .42, '#c06a48'); }
  MAITRES[embleme(s.nom, ty)](grp(g, -1.45, .06, 1.5), c);

  // impact, tri, livres
  [[-2.1, 2.2, .95], [2.15, -1, .9], [2.2, 2.2, .7]].slice(0, s.plantes).forEach(([x, z, q], i) => plante(g, x, z, q, i));
  if (s.tri) [['#3f8f4a', 0], ['#e8a02c', .42]].forEach(([h, u]) => { box(g, .36, .5, .36, h, .1 + u, .31, 2.18, .07); box(g, .38, .08, .38, mix(h, '#ffffff', .35), .1 + u, .58, 2.18, .035); });
  for (let i = 0; i < s.livres * 3; i++) { const h = .3 + i * 5 % 3 * .05; box(g, .085, h, .26, [c, '#e8a02c', D.bord, '#d8604a', '#5a7fae'][i % 5], 1.98 - (i % 5) * .095, 1.27 + h / 2 + (i > 4 ? 0 : 0), -2.12 + (i > 4 ? .3 : 0), .015); }

  // la saison entre aussi
  if (se === 1) { pot(g, .1, .08, .26, mat('#cfe6f2', .15), 2.12, 1.4, -1.52); ['#ee5f8a', '#f2b63a', '#ee5f8a'].forEach((h, i) => { const x = 2.12 + (i - 1) * .1; barre(g, V(2.12, 1.45, -1.52), V(x, 1.78 + i % 2 * .08, -1.52), .014, '#3f8f4a'); boule(g, .075, mat(h, .4), x, 1.82 + i % 2 * .08, -1.52).scale.y = 1.25; }); }
  if (se === 2) { const v = grp(g, 2.05, 1.27, -1.5, .4); pot(v, .13, .16, .05, bord, 0, .03, 0); barre(v, V(0, 0), V(0, .3), .025, ACIER); anneau(v, .22, .022, ACIER, 0, .48, .03); [0, 1, 2].forEach(i => { const p = box(v, .19, .1, .02, c, Math.cos(i * 2.09) * .1, .48 + Math.sin(i * 2.09) * .1, .03, .01); p.rotation.z = i * 2.09; }); boule(v, .045, NOIR, 0, .48, .05); }
  if (se === 3) { const v = grp(g, 2.08, 1.36, -1.52); [0, 1.05, 2.1].forEach(a => { const p = boule(v, .15, mat('#e0702a', .45)); p.scale.set(1, .78, .62); p.rotation.y = a; }); pot(v, .02, .03, .1, '#3f6f3a', 0, .15, 0); for (let i = 0; i < 6; i++) { const q = box(g, .16, .02, .1, ['#d8702a', '#e0952e', '#b8442a'][i % 3], -1.7 + (i * .618 % 1) * 3.4, .075 + i * .002, 1.9 + (i * .381 % 1) * .45, .01); q.rotation.y = i * 1.3; } }
  if (!se) { pot(g, .15, .11, .2, '#f3eee4', 2.1, 1.37, -1.52, .04); boule(g, .1, '#ffffff', 2.1, 1.48, -1.52).scale.y = .6; box(g, .06, .3, .06, '#d8402f', 2.16, 1.56, -1.5, .025).rotation.z = -.35; for (let i = 0; i < 3; i++) { const p = box(g, .3 - i * .05, .3 - i * .05, .3 - i * .05, [c, '#d8402f', '#e8a02c'][i], -.95 + i * .36, .21 - i * .025, 2.2, .04); p.rotation.y = i * .5; box(g, .07, .31 - i * .05, .31 - i * .05, '#f3eee4', -.95 + i * .36, .212 - i * .025, 2.2, .01).rotation.y = i * .5; } }

  // l'équipe
  [[-.6, .6, 1.1], [1.8, .5, -.9], [-.45, 1.65, .9], [-1.35, -.2, .5], [.95, -.3, -.1], [-.65, -.75, 2.6]].slice(0, s.staff).forEach(([x, z, a], i) => figurine(g, x, z, a, c, i, D.bord));
  [[1.55, -.95, .2], [2.2, 1.25, -.9], [1.55, 2.15, -2.2]].slice(0, s.vendeurs).forEach(([x, z, a], i) => figurine(g, x, z, a, '#e9e2d6', i + 2, NOIR));
  fondre(g); if (miroir) piece.matrix.set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1); piece.updateMatrixWorld(true);
}
let cle = '', attente = 0;
function batir(d) { S = d; construire(d.shops[0]); refaire(); }
function update(d) { // un curseur qu'on fait glisser ne reconstruit la pièce qu'une fois lâché
  const n = JSON.stringify([d.shops[0], d.saison, d.look]); if (n === cle) return; cle = n; clearTimeout(attente);
  if (S) attente = setTimeout(() => vivant && batir(d), 160); else batir(d);
}
const ro = new ResizeObserver(taille), io = new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; if (visible) lancer(); }); ro.observe(host); io.observe(host); taille();
const plein = pleinEcran(host);
function destroy() { vivant = false; plein.fin(); clearTimeout(attente); cancelAnimationFrame(boucle); ro.disconnect(); io.disconnect(); R.dispose(); R.forceContextLoss(); host.replaceChildren(); }
return { update, destroy, infos: () => ({ passes: k, ...R.info.render }) };
}

return { ok, create };
})();
