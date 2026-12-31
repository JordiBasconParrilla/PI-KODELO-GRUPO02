import { CARAS } from './kody-caras.js';

const CSS = `
.kody-esc{position:relative;overflow:hidden}
.kody-esc.kody-cursor{cursor:none}
.kody-esc *{transform-box:fill-box}
.kody-esc .k-shadow,.kody-esc .k-bug,.kody-esc .k-kody,.kody-esc .k-cur{position:absolute;left:0;top:0}
.kody-esc .k-shadow{width:60px;height:9px;border-radius:50%;background:rgba(0,0,0,.35);pointer-events:none}
.kody-esc .k-bug{width:26px;height:20px;opacity:0;transform-origin:center;transition:opacity .3s;pointer-events:none}
.kody-esc .k-bug svg,.kody-esc .k-svg{overflow:visible}
.kody-esc .k-kody{width:120px;height:120px;z-index:2}
.kody-esc .k-tilt{transform-origin:center center}
.kody-esc .k-svg{cursor:pointer}
.kody-esc .k-cur{pointer-events:none;opacity:0;z-index:5}
.kody-esc .k-bodyw{transform-origin:center bottom}
.kody-esc .k-hov{animation:k-hov 2.4s ease-in-out infinite}
.kody-esc .k-hov.slow{animation:k-hov 5s ease-in-out infinite}.kody-esc .k-hov.still{animation:none}
.kody-esc .k-bodyw.jump{animation:k-jmp .45s ease-out}
.kody-esc .k-bodyw.dance{animation:k-dnc .5s ease-in-out infinite}
.kody-esc .k-bodyw.squish{animation:k-sq .5s ease-out}.kody-esc .k-bodyw.squishX{animation:k-sqx .5s ease-out}
.kody-esc .k-bodyw.wobble{animation:k-dnc 1.2s ease-in-out infinite}
.kody-esc .k-bodyw.sad{animation:k-hov 5s ease-in-out infinite}
.kody-esc .k-arm{transition:transform .3s cubic-bezier(.3,1.5,.5,1),opacity .2s;opacity:0}
.kody-esc .k-armR{transform:translateX(-14px)}.kody-esc .k-armL{transform:translateX(14px)}
.kody-esc .k-arm.out{transform:none;opacity:1}
.kody-esc .k-swR{transform-origin:left center}.kody-esc .k-swL{transform-origin:right center}
.kody-esc .k-swR.wave{animation:k-wav .28s ease-in-out infinite alternate}
.kody-esc .k-swR.typ{animation:k-typR .14s infinite alternate}.kody-esc .k-swL.typ{animation:k-typL .14s infinite alternate}
.kody-esc .k-swR.grab{transform:rotate(-25deg);transition:transform .2s}
.kody-esc .k-eye{transform-origin:center;transition:transform .09s}
.kody-esc .k-pupils,.kody-esc .k-gl{transition:transform .14s}
.kody-esc .k-star{transform-origin:center;animation:k-twk .35s infinite alternate}
.kody-esc .k-spiral{transform-origin:center;animation:k-rot .6s linear infinite}
.kody-esc .k-flame{transform-origin:center top;animation:k-flk .12s infinite alternate}
.kody-esc .k-jet.boost .k-flame{transform:scaleY(1.8)}.kody-esc .k-jet.off .k-flame{opacity:0}
.kody-esc .k-laptop{opacity:0;transform:translateY(14px) scale(.4);transform-origin:center bottom;transition:all .4s cubic-bezier(.3,1.5,.5,1)}
.kody-esc .k-laptop.on{opacity:1;transform:none}.kody-esc .k-laptop.on .k-led{animation:k-pls .5s infinite alternate}
.kody-esc .k-bulb{opacity:0;transform:translateY(8px) scale(.3);transform-origin:center bottom;transition:all .35s cubic-bezier(.3,1.6,.5,1)}
.kody-esc .k-bulb.on{opacity:1;transform:none}.kody-esc .k-bulb.on .k-ray{animation:k-pls .4s infinite alternate}
.kody-esc .k-zzz{opacity:0;transition:opacity .4s}.kody-esc .k-zzz.on{opacity:1}
.kody-esc .k-zzz text{animation:k-zz 2.4s infinite;fill:#C7C8FA;font-family:'Kodelo Grotesk',sans-serif;font-weight:600}
.kody-esc .k-zzz text:nth-child(2){animation-delay:.8s}.kody-esc .k-zzz text:nth-child(3){animation-delay:1.6s}
.kody-esc .k-ant{transform-origin:center bottom}.kody-esc .k-ant.wig{animation:k-wig .25s 6 alternate}
.kody-esc .k-bug .k-wing{opacity:0;transform-origin:center bottom}
.kody-esc .k-bug.fly .k-wing{opacity:.75;animation:k-flap .05s infinite alternate}
.kody-esc .k-bzz{opacity:0;transition:opacity .2s}.kody-esc .k-bug.fly .k-bzz{opacity:1}
.kody-esc.shake{animation:k-shk .25s}
.kody-esc .k-say{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);white-space:normal;width:max-content;max-width:240px;text-align:center;font:500 13px/1.3 'Kodelo Grotesk',system-ui,sans-serif;color:#E4E7EC;background:#344054;border-radius:12px;padding:5px 12px;opacity:0;transition:opacity .2s;pointer-events:none}
.kody-esc .k-cf{position:absolute;width:7px;height:10px;border-radius:2px;animation:k-cf 1.3s ease-out forwards;pointer-events:none}
.kody-esc .k-cp{position:absolute;font:12px 'JetBrains Mono',monospace;color:#A5F3C4;animation:k-cp 1.6s ease-out forwards;pointer-events:none}
@keyframes k-hov{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes k-flk{from{transform:scaleY(.8);opacity:.85}to{transform:scaleY(1.15);opacity:1}}
@keyframes k-flap{from{transform:scaleY(1)}to{transform:scaleY(.3)}}
@keyframes k-jmp{0%{transform:translateY(0) scaleY(.9)}40%{transform:translateY(-12px) scaleY(1.05)}100%{transform:none}}
@keyframes k-sq{0%{transform:scale(1.15,.75)}60%{transform:scale(.95,1.05)}100%{transform:none}}
@keyframes k-sqx{0%{transform:scale(.75,1.15)}60%{transform:scale(1.05,.95)}100%{transform:none}}
@keyframes k-dnc{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}
@keyframes k-wav{from{transform:rotate(-20deg)}to{transform:rotate(-70deg)}}
@keyframes k-typR{from{transform:rotate(30deg)}to{transform:rotate(40deg)}}
@keyframes k-typL{from{transform:rotate(-30deg)}to{transform:rotate(-40deg)}}
@keyframes k-wig{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}
@keyframes k-twk{from{transform:scale(.75) rotate(0)}to{transform:scale(1.2) rotate(20deg)}}
@keyframes k-rot{to{transform:rotate(360deg)}}
@keyframes k-pls{from{opacity:1}to{opacity:.25}}
@keyframes k-shk{0%,100%{transform:none}25%{transform:translate(3px,2px)}75%{transform:translate(-3px,-1px)}}
@keyframes k-zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(8px,-14px)}}
@keyframes k-cf{to{transform:translate(var(--dx),var(--dy)) rotate(600deg);opacity:0}}
@keyframes k-cp{0%{opacity:0;transform:translate(0,0)}20%{opacity:1}100%{opacity:0;transform:translate(var(--dx),-50px)}}
@media (prefers-reduced-motion:reduce){.kody-esc *{animation-duration:0s!important;transition-duration:0s!important}}`;

const SVG = `
<g class="k-bulb"><path class="k-ray" d="M92 0v-3M82 5l-3-2M102 5l3-2M80 14h-3M104 14h3" stroke="#FACC15" stroke-width="1.6" stroke-linecap="round"/><circle cx="92" cy="13" r="7.5" fill="#FACC15"/><path d="M89 12q3 3 6 0" fill="none" stroke="#F79009" stroke-width="1.2"/><rect x="88.5" y="19.5" width="7" height="5" rx="1.5" fill="#98A2B3"/></g>
<g class="k-zzz"><text x="86" y="34" font-size="7">z</text><text x="91" y="28" font-size="9">z</text><text x="97" y="21" font-size="11">Z</text></g>
<g class="k-jet"><path class="k-flame" d="M54 100q6 18 12 0z" fill="#F79009"/><path d="M57 100q3 9 6 0z" fill="#FACC15"/><rect x="51" y="96" width="18" height="6" rx="3" fill="#3730A3"/></g>
<g transform="translate(24,38)"><g class="k-bodyw">
<g class="k-arm k-armL"><g class="k-swL"><rect x="1" y="36" width="11" height="4" rx="2" fill="#3730A3"/><circle cx="0" cy="38" r="4.2" fill="#C7C8FA"/></g></g>
<g class="k-arm k-armR"><g class="k-swR"><rect x="60" y="36" width="11" height="4" rx="2" fill="#3730A3"/><circle class="k-handR" cx="72" cy="38" r="4.2" fill="#C7C8FA"/></g></g>
<g class="k-ant"><path d="M36 16V8" stroke="#C7C8FA" stroke-width="3" stroke-linecap="round"/><circle cx="36" cy="7" r="3.5" fill="#F79009"/></g>
<rect x="10" y="16" width="52" height="44" rx="14" fill="#4F46E5"/>
<rect x="18" y="26" width="36" height="20" rx="8" fill="#101828"/>
<g class="k-brows" opacity="0"><path class="k-browP" d="M23 29l8 2.5M49 29l-8 2.5" fill="none" stroke="#A5F3C4" stroke-width="1.6" stroke-linecap="round"/></g>
<g class="k-fOpen"><g class="k-pupils">
<g class="k-eye k-eyeL"><circle class="k-pup" cx="29" cy="37" r="3.5" fill="#A5F3C4"/><circle class="k-gl" cx="30.3" cy="35.6" r="1.1" fill="#fff"/></g>
<g class="k-eye k-eyeR"><circle class="k-pup" cx="43" cy="37" r="3.5" fill="#A5F3C4"/><circle class="k-gl" cx="44.3" cy="35.6" r="1.1" fill="#fff"/></g>
</g></g>
<g class="k-fClosed" opacity="0"><path d="M26 37h6M40 37h6" stroke="#A5F3C4" stroke-width="2" stroke-linecap="round"/></g>
<g class="k-fHappy" opacity="0"><path d="M25.5 39q3.5-5 7 0M39.5 39q3.5-5 7 0" fill="none" stroke="#A5F3C4" stroke-width="2.5" stroke-linecap="round"/></g>
<g class="k-fStar" opacity="0" fill="#FACC15"><path class="k-star" d="M29 32l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"/><path class="k-star" d="M43 32l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"/></g>
<g class="k-fDizzy" opacity="0" fill="none" stroke="#A5F3C4" stroke-width="1.3" stroke-linecap="round"><path class="k-spiral" d="M29 37m-.8 0a.8.8 0 1 1 1.6 0a1.8 1.8 0 1 1-3.6 0a2.8 2.8 0 1 1 5.6 0"/><path class="k-spiral" d="M43 37m-.8 0a.8.8 0 1 1 1.6 0a1.8 1.8 0 1 1-3.6 0a2.8 2.8 0 1 1 5.6 0"/></g>
<path class="k-mouth" d="M30 52h12" fill="none" stroke="#C7C8FA" stroke-width="3" stroke-linecap="round"/>
</g></g>
<g class="k-laptop"><rect x="37" y="77" width="46" height="24" rx="3" fill="#CBD5E1"/><rect x="39" y="79" width="42" height="20" rx="2" fill="#E2E8F0"/><path d="M55 86l-3 3 3 3M65 86l3 3-3 3M61 85l-2 8" fill="none" stroke="#4F46E5" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle class="k-led" cx="60" cy="81.5" r="0.9" fill="#22C55E"/><path d="M31 101h58l-3 4H34z" fill="#94A3B8"/></g>`;

const BUG = `<svg width="26" height="20" viewBox="0 0 26 20"><text class="k-bzz" x="16" y="-4" font-size="9" fill="#86EFAC" font-family="sans-serif">bzz</text><ellipse class="k-wing" cx="8" cy="6" rx="6" ry="4" fill="#E0F2FE"/><ellipse class="k-wing" cx="18" cy="6" rx="6" ry="4" fill="#E0F2FE"/><path d="M7 11l-5-3M7 15l-5 2M19 11l5-3M19 15l5 2" stroke="#16A34A" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="13" cy="13" rx="7" ry="6" fill="#22C55E"/><circle cx="13" cy="6.5" r="3.2" fill="#15803D"/><circle cx="11.8" cy="6" r=".9" fill="#fff"/><circle cx="14.2" cy="6" r=".9" fill="#fff"/><path d="M13 8v11" stroke="#15803D" stroke-width="1"/></svg>`;
const CURSOR = `<svg width="18" height="22" viewBox="0 0 18 22"><path d="M1 1v17l4.5-4 3 6.5 3-1.4-3-6.3h6z" fill="#fff" stroke="#101828" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

const ACCIONES = {
  deriva: { nombre: 'Deriva', desc: 'Pequeños desplazamientos entre acción y acción', peso: 4 },
  volar: { nombre: 'Volar', desc: 'Cruza el escenario volando a otro sitio', peso: 5 },
  mirar: { nombre: 'Mirar a todos lados', desc: 'Echa un vistazo alrededor con cejas y párpados', peso: 3 },
  saludar: { nombre: 'Saludar', desc: 'Se acerca y saluda con una mano', peso: 2 },
  idea: { nombre: 'Idea', desc: 'Le sale la bombilla y suelta un consejo', peso: 3 },
  programar: { nombre: 'Programar', desc: 'Saca el portátil y teclea con las dos manos', peso: 3 },
  bug: { nombre: 'Cazar bug', desc: 'Un bug entra volando, se posa y KODY salta encima', peso: 3 },
  asomarse: { nombre: 'Asomarse', desc: 'Sale por un borde y se asoma: «¡Bu!»', peso: 2 },
  bailar: { nombre: 'Bailar', desc: 'Se balancea de lado a lado', peso: 2 },
  voltereta: { nombre: 'Voltereta', desc: 'Da una vuelta completa y se marea', peso: 2 },
  perseguir: { nombre: 'Perseguir el ratón', desc: 'Persigue el cursor y, si lo pilla, se lo lleva', peso: 2 }
};
const CFG_BASE = () => ({ actividad: 75, dormir: true, minutosDormir: 1, sonido: true, volumen: 40, sonidoArena: false, activas: Object.fromEntries(Object.keys(ACCIONES).map(k => [k, true])), pesos: Object.fromEntries(Object.entries(ACCIONES).map(([k, v]) => [k, v.peso])) });
const CLAVE_PREFERENCIAS = 'kodelo.kody';
function cargarPreferencias(base) {
  try { const guardado = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS) || '{}'); if (typeof guardado.sonido === 'boolean') base.sonido = guardado.sonido; } catch (e) { }
  return base;
}
function guardarPreferencias() {
  try { localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify({ sonido: CFG.sonido })); } catch (e) { }
}
let CFG = cargarPreferencias(CFG_BASE());
const oyentes = [], STATS = {};
function ajustar(o) {
  if (o === null) CFG = CFG_BASE();
  else if (o) { CFG = Object.assign({}, CFG, o, { activas: Object.assign({}, CFG.activas, o.activas || {}), pesos: Object.assign({}, CFG.pesos, o.pesos || {}) }); }
  guardarPreferencias();
  oyentes.forEach(f => { try { f({ tipo: 'config', config: CFG }); } catch (e) { } });
  return CFG;
}
function avisar(ev) { oyentes.forEach(f => { try { f(ev); } catch (e) { } }); }
function probabilidades(permitidas) {
  const ks = Object.keys(ACCIONES).filter(k => (!permitidas || permitidas.includes(k)) && CFG.activas[k] && CFG.pesos[k] > 0);
  const tot = ks.reduce((a, k) => a + CFG.pesos[k], 0) || 1;
  return Object.fromEntries(Object.keys(ACCIONES).map(k => [k, ks.includes(k) ? CFG.pesos[k] / tot : 0]));
}

let AC = null, MASTER = null;
function audio() {
  if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); MASTER = AC.createGain(); MASTER.connect(AC.destination); }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
let escuchaAudio = false;
function prepararAudio() {
  if (escuchaAudio) return;
  escuchaAudio = true;
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => audio(), { capture: true }));
}
const R = (a, b) => a + Math.random() * (b - a);
function tono(f0, f1, dur, o) {
  o = o || {}; const t = AC.currentTime + (o.at || 0), osc = AC.createOscillator(), g = AC.createGain();
  osc.type = o.tipo || 'square'; osc.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (o.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * .06; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .02); }
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .6, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  osc.connect(g); g.connect(MASTER); osc.start(t); osc.stop(t + dur + .03);
}
const SONIDOS = {
  hablar: n => { for (let i = 0; i < n; i++) tono(R(480, 1150), R(480, 1150), R(.035, .06), { at: i * .075, vol: .45 }); },
  deriva: () => tono(700, 950, .05, { vol: .25 }),
  volar: () => tono(240, 640, .3, { tipo: 'sawtooth', vol: .2 }),
  mirar: () => { tono(660, 660, .05, { vol: .4 }); tono(990, 990, .05, { at: .09, vol: .4 }); },
  saludar: () => { tono(600, 600, .07); tono(880, 1050, .12, { at: .09 }); },
  idea: () => { tono(1320, 1320, .55, { tipo: 'sine', vol: .8 }); tono(1980, 1980, .35, { tipo: 'sine', vol: .3 }); },
  tecla: () => tono(R(1700, 2600), 0, .022, { vol: .25 }),
  bzz: () => tono(165, 195, .7, { tipo: 'sawtooth', vol: .15, vib: 38 }),
  golpe: () => tono(240, 55, .2, { vol: .8 }),
  pillado: () => [784, 988, 1319].forEach((f, i) => tono(f, f, .09, { at: .05 + i * .09, vol: .5 })),
  bu: () => { tono(260, 260, .08); tono(920, 920, .13, { at: .1 }); },
  bailar: () => [523, 659, 784, 659, 880].forEach((f, i) => tono(f, f, .1, { at: i * .13, tipo: 'triangle', vol: .7 })),
  voltereta: () => { tono(300, 1250, .6, { tipo: 'triangle', vol: .6 }); tono(700, 300, .9, { at: .65, tipo: 'sine', vib: 9, vol: .5 }); },
  alerta: () => { tono(1050, 1050, .06, { vol: .45 }); tono(1050, 1050, .06, { at: .1, vol: .45 }); },
  celebrar: () => { [523, 659, 784, 1047].forEach((f, i) => tono(f, f, .12, { at: i * .1, tipo: 'triangle', vol: .7 })); tono(1047, 1047, .45, { at: .42, tipo: 'sine', vol: .6 }); },
  derrota: () => [392, 349, 294].forEach((f, i) => tono(f, f * .96, .24, { at: i * .25, tipo: 'triangle', vol: .7 })),
  risa: () => { for (let i = 0; i < 5; i++) tono(i % 2 ? 1150 : 860, 0, .05, { at: i * .07, vol: .45 }); },
  dormir: () => tono(150, 110, 1.3, { tipo: 'sine', vol: .45, vib: 3 }),
  despertar: () => tono(280, 1400, .25, { vol: .5 }),
  pista: () => { tono(988, 988, .08, { tipo: 'sine' }); tono(1480, 1480, .3, { at: .09, tipo: 'sine' }); }
};

const IDEAS = ['¡Ya sé! Usa un diccionario.', '¡Idea! Divide el problema en partes.', '¡Lo tengo! Revisa el caso vacío.', '¡Eureka! Ordena primero la lista.', '¿Y si lo recorres solo una vez?'];
const SALUDOS = ['¡Hola! ¿Qué tal?', '¡Ey! ¿Echamos un duelo?', '¡Bienvenido de nuevo!'];
const MO = { flat: 'M30 52h12', smile: 'M29 51q7 5 14 0', o: 'M34 51q2-3 4 0q-2 3-4 0', small: 'M33 52h6', grin: 'M28 50q8 8 16 0', wavy: 'M29 52q2-2 3.5 0t3.5 0t3.5 0t3.5 0', side: 'M31 52q6 2 10-2', sad: 'M30 54q6-4 12 0' };
const BR = { mad: 'M23 29l8 2.5M49 29l-8 2.5', up: 'M24 30q4-3 8 0M40 30q4-3 8 0', sad: 'M23 31.5l8-2M49 31.5l-8-2', one: 'M24 30q4-3 8 0M40 31h8' };

let hoja = null;

function estilos() {
  if (hoja) return;
  hoja = new CSSStyleSheet();
  hoja.replaceSync(CSS);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
}

function montar(st, opciones) {
  estilos();
  prepararAudio();
  const op = Object.assign({ modo: 'libre', escala: 1, perseguir: true, mudo: false, zonaIzq: 0, zonaArr: 0, acciones: null, esArena: false, botonSonido: null, evitar: null }, opciones || {});
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  st.classList.add('kody-esc');
  const cont = document.createElement('div');
  cont.innerHTML = `<div class="k-shadow"></div>
<div class="k-bug">${BUG}</div>
<div class="k-kody"><div class="k-say">.</div><div class="k-tilt"><div class="k-hov">
<svg class="k-svg" width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="KODY, la mascota de KODELO">${SVG}</svg></div></div></div>
<div class="k-cur">${CURSOR}</div>`;
  while (cont.firstChild) st.appendChild(cont.firstChild);

  const q = c => st.querySelector('.k-' + c), qa = c => st.querySelectorAll('.k-' + c);
  const W = ms => new Promise(r => setTimeout(r, ms)), pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
  const K = q('kody'), T = q('tilt'), SH = q('shadow'), CUR = q('cur'), B = q('bug');
  let lastEnd = 0, X = 0, Y = 0, S = op.escala, L = 0, busy = false, sleeping = false, last = Date.now(), lastMouse = 0, mx = null, my = null, inside = false, captured = false, pending = null, struggle = 0, lidL = 1, lidR = 1, curFace = 'open', vivo = true;
  const SW = () => st.clientWidth, SHt = () => st.clientHeight;
  const yMin = () => Math.max(op.mudo ? 4 - 60 + 17 * S : 40, SHt() * op.zonaArr - 40), yMax = () => SHt() - 64 - 52 * S;
  const HIGH = 40, LOW = () => Math.max(yMin(), yMax() - 20);
  const libre = () => op.modo === 'libre';

  function face(f, m) { curFace = f; ['Open', 'Closed', 'Happy', 'Star', 'Dizzy'].forEach(n => q('f' + n).setAttribute('opacity', n.toLowerCase() == f ? 1 : 0)); if (m) q('mouth').setAttribute('d', MO[m]); }
  function lids(l, r) { lidL = l; lidR = r == null ? l : r; q('eyeL').style.transform = `scaleY(${lidL})`; q('eyeR').style.transform = `scaleY(${lidR})`; }
  function brows(k) { q('brows').setAttribute('opacity', k ? 1 : 0); if (k) q('browP').setAttribute('d', BR[k]); }
  function eyes(x, y, r) { q('pupils').style.transform = `translate(${x}px,${y}px)`; qa('gl').forEach(g => g.style.transform = `translate(${-x * .35}px,${-y * .35}px)`); qa('pup').forEach(p => p.setAttribute('r', r || 3.5)); }
  function lookAt(x, y, r) { const dx = x - (X + 60), dy = y - (Y + 75), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 80); eyes(dx / d * 2.6 * k, dy / d * 2.2 * k, r); }
  function blink() { if (curFace != 'open' || sleeping) return; const a = lidL, b = lidR; q('eyeL').style.transform = 'scaleY(.08)'; q('eyeR').style.transform = 'scaleY(.08)'; setTimeout(() => { q('eyeL').style.transform = `scaleY(${a})`; q('eyeR').style.transform = `scaleY(${b})`; }, 110); }
  function wink() { if (curFace != 'open') return; q('eyeR').style.transform = 'scaleY(.08)'; setTimeout(() => q('eyeR').style.transform = `scaleY(${lidR})`, 320); }
  let ultimoSonido = 0;
  function sonar(n, arg, forzar) {
    if (!AC || !MASTER || (!CFG.sonido && !forzar)) return;
    if (!forzar && (op.esArena && !CFG.sonidoArena || !st.offsetParent || document.hidden)) return;
    MASTER.gain.value = .14 * (CFG.volumen / 100);
    ultimoSonido = performance.now();
    try { SONIDOS[n](arg); } catch (e) { }
  }
  let sayOn = false, placing = false;
  function placeSay() {
    const el = q('say'), kr = K.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    const sr = libre() && st.style.overflow !== 'visible' ? st.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const obs = [...(op.evitar ? op.evitar() : []), btnSon].filter(e => e && e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
    const mid = kr.left + 60, arriba = kr.top + 60 - 17 * S - h - 6, abajo = kr.top + 60 + 50 * S + 4;
    const cl = x => Math.max(sr.left + 6, Math.min(sr.right - 6 - w, x));
    const choca = (x, y) => y < sr.top + 2 || y + h > sr.bottom - 2 || obs.some(r => x < r.right + 6 && x + w > r.left - 6 && y < r.bottom + 6 && y + h > r.top - 6);
    const c = [];
    for (const y of [arriba, abajo]) { c.push([cl(mid - w / 2), y]); obs.forEach(r => { c.push([cl(r.left - w - 10), y]); c.push([cl(r.right + 10), y]); }); }
    const cerca = ([x]) => Math.abs(x + w / 2 - mid) < w / 2 + 70;
    const b = c.find(p => !choca(p[0], p[1]) && cerca(p)) || c.find(p => !choca(p[0], p[1])) || c[0];
    el.style.left = (b[0] - kr.left) + 'px'; el.style.top = (b[1] - kr.top) + 'px'; el.style.bottom = 'auto'; el.style.transform = 'none';
  }
  function sayLoop() { if (!sayOn) { placing = false; return; } placeSay(); requestAnimationFrame(sayLoop); }
  function say(t) {
    if (t && performance.now() - ultimoSonido > 300) sonar('hablar', Math.min(6, 2 + Math.floor(t.length / 12)));
    if (op.mudo) return;
    const el = q('say'); sayOn = !!t; el.style.opacity = t ? 1 : 0; K.style.zIndex = t ? 5 : 2;
    if (t) { el.textContent = t; placeSay(); if (!placing) { placing = true; requestAnimationFrame(sayLoop); } }
  }
  function cls(el, c, ms) { const e = typeof el == 'string' ? q(el) : el; e.classList.remove(c); void e.getBoundingClientRect(); e.classList.add(c); if (ms) setTimeout(() => e.classList.remove(c), ms); }
  function arms(l, r, mode) { q('armL').classList.toggle('out', !!l); q('armR').classList.toggle('out', !!r); ['swL', 'swR'].forEach(s => q(s).setAttribute('class', 'k-' + s + (mode ? ' ' + mode : ''))); }
  function setCur(x, y, ms) { CUR.style.transition = ms ? `transform ${ms}ms ease-out` : 'none'; CUR.style.transform = `translate(${x - 1}px,${y - 1}px)`; }
  function hand() { const r = q('handR').getBoundingClientRect(), s = st.getBoundingClientRect(); return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top }; }
  function place(ms) {
    K.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none'; K.style.transform = `translate(${X}px,${Y}px)`;
    T.style.transition = `transform ${Math.min(ms, 450)}ms ease`; T.style.transform = `rotate(${L}deg) scale(${S})`;
    const gap = SHt() - (Y + 105), h = Math.max(.3, 1 - gap / 300);
    SH.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none'; SH.style.transform = `translate(${X + 30}px,${SHt() - 8}px) scale(${h * S})`;
  }
  const xMin = () => Math.max(10, SW() * op.zonaIzq), cx = x => Math.max(xMin(), Math.min(SW() - 130, x));
  const cy = y => { const a = yMin(), b = yMax(); return b < a ? (a + b) / 2 : Math.max(a, Math.min(b, y)); };
  async function go(x, y, speed, minMs) { const dx = x - X, dy = y - Y, ms = Math.max(minMs || 450, Math.hypot(dx, dy) * (speed || 5)); L = Math.max(-16, Math.min(16, dx / 20)); eyes(Math.sign(dx) * 2.5, dy < -15 ? -2 : dy > 15 ? 2 : 0); q('jet').classList.add('boost'); X = x; Y = y; place(ms); await W(ms); q('jet').classList.remove('boost'); L = 0; place(350); }
  function confetti() { for (let i = 0; i < 34; i++) { const c = document.createElement('span'); c.className = 'k-cf'; c.style.left = (X + 60) + 'px'; c.style.top = (Y + 40) + 'px'; c.style.background = pick(['#4F46E5', '#A5F3C4', '#F79009', '#FACC15', '#C7C8FA']); c.style.setProperty('--dx', rnd(-140, 140) + 'px'); c.style.setProperty('--dy', rnd(-150, 80) + 'px'); st.appendChild(c); setTimeout(() => c.remove(), 1400); } }
  function codeBit() { const c = document.createElement('span'); c.className = 'k-cp'; c.textContent = pick(['{ }', '01', '</>', 'def', 'if', '( )', ';', '=>', '[ ]']); c.style.left = (X + rnd(40, 75)) + 'px'; c.style.top = (Y + 70) + 'px'; c.style.setProperty('--dx', rnd(-25, 25) + 'px'); st.appendChild(c); setTimeout(() => c.remove(), 1700); }
  function carry() { if (!captured) return; const h = hand(); setCur(h.x - 2, h.y - 2); requestAnimationFrame(carry); }
  function bugAt(x, y, r, sx, sy) { B.style.transform = `translate(${x}px,${y}px) rotate(${r || 0}deg) scale(${sx || 1},${sy || 1})`; }
  function flyBug(pts, seg) {
    return new Promise(res => {
      let i = 0, t0 = performance.now(), r0 = 0;
      (function f(now) {
        const k = Math.min(1, (now - t0) / seg), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, a = pts[i], b = pts[i + 1], ls = i == pts.length - 2;
        let x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
        if (!ls) { y += Math.sin(now / 80) * 6; x += Math.cos(now / 110) * 4; }
        const r = ls ? r0 + (b.r - r0) * e : Math.max(-25, Math.min(25, (b.x - a.x) / 12)); if (!ls) r0 = r;
        bugAt(x, y, r); lookAt(x + 13, y + 10, 4.2);
        if (k >= 1) { i++; t0 = now; if (i >= pts.length - 1) return res(); }
        requestAnimationFrame(f);
      })(performance.now());
    });
  }

  const A = {
    async bug() {
      const w = SW(), h = SHt(), fromL = Math.random() < .5;
      const spots = [{ x: rnd(Math.max(70, w * op.zonaIzq + 70), w - 100), y: h - 20, r: 0, side: 'floor' }, { x: w - 23, y: rnd(60, h - 130), r: -90, side: 'right' }]; if (!op.zonaIzq) spots.push({ x: -3, y: rnd(60, h - 130), r: 90, side: 'left' });
      const land = Math.random() < .5 ? spots[0] : pick(spots);
      const pts = [{ x: fromL ? -40 : w + 20, y: rnd(30, h / 2) }]; for (let i = 0; i < 3; i++) pts.push({ x: rnd(Math.max(40, w * op.zonaIzq), w - 60), y: rnd(30, h - 90) }); pts.push(land);
      B.classList.add('fly'); bugAt(pts[0].x, pts[0].y); B.style.opacity = 1;
      sonar('bzz'); setTimeout(() => { face('open', 'o'); lids(1.15); brows('up'); say('¡Un bug!'); }, 500); setTimeout(() => sonar('bzz'), 1300);
      setTimeout(() => { brows('one'); say('Bzzz… ¿dónde vas?'); }, 1800);
      await flyBug(pts, 650); B.classList.remove('fly');
      const bx = land.x + 13, by = land.y + 10; let tx, ty, hx, hy, org;
      if (land.side == 'floor') { tx = bx - 60; ty = land.y + 6 - 102; hx = tx; hy = ty - 70; org = 'center bottom'; }
      else if (land.side == 'left') { tx = bx - 2 - 34; ty = by - 76; hx = tx + 70; hy = ty; org = 'left center'; }
      else { tx = bx + 2 - 86; ty = by - 76; hx = tx - 70; hy = ty; org = 'right center'; }
      face('open', 'side'); lids(.5); brows('mad'); say('Se ha posado… shhh.'); lookAt(bx, by); await W(500);
      q('hov').className = 'k-hov slow'; await go(hx, hy, 8, 1000); q('hov').className = 'k-hov still'; lookAt(bx, by, 4); say('');
      for (let i = 0; i < 4; i++) { L = i % 2 ? 7 : -7; place(130); await W(140); } L = 0; place(100); lids(.3); await W(250);
      q('bodyw').style.transformOrigin = org; X = tx; Y = ty; lids(1.2); face('open', 'o'); place(150); await W(150);
      sonar('golpe'); setTimeout(() => sonar('pillado'), 180); cls('bodyw', land.side == 'floor' ? 'squish' : 'squishX', 500); cls(st, 'shake', 260); bugAt(land.x, land.y, land.r, 1.35, .18);
      face('happy', 'grin'); brows(); lids(1); say('¡PILLADO!'); await W(800);
      q('bodyw').style.transformOrigin = ''; q('hov').className = 'k-hov'; await go(hx, hy, 5, 600); face('star', 'grin'); say('¡Bug aplastado!'); await W(1100);
      B.style.opacity = 0; await go(cx(X), cy(Y), 5); await W(200);
    },
    async perseguir() {
      if (!inside || !op.perseguir) { await A.mirar(); return; }
      sonar('alerta'); face('open', 'o'); lids(1.15); brows('mad'); arms(0, 1); say('¡Te voy a pillar!'); q('jet').classList.add('boost');
      let sp = 2, t0 = performance.now(), caught = false;
      await new Promise(res => {
        (function f() {
          if (!inside && performance.now() - t0 > 800) return res();
          const h = hand(), dx = mx - h.x, dy = my - h.y, d = Math.hypot(dx, dy) || 1;
          if (d < 14) { caught = true; return res(); }
          if (performance.now() - t0 > 10000) return res();
          sp = Math.min(8, sp + .035); const step = Math.min(sp, d);
          X = Math.max(-40, Math.min(SW() - 90, X + dx / d * step)); Y = Math.max(-10, Math.min(SHt() - 116, Y + dy / d * step));
          L = dx / d * 16; eyes(dx / d * 2.6, dy / d * 2.2, d < 60 ? 4.5 : 3.6); lids(d < 60 ? 1.2 : .75); place(0);
          if (performance.now() - t0 > 1500) say(sp > 5 ? '¡Más rápido!' : '¡Vuelve aquí!');
          requestAnimationFrame(f);
        })();
      });
      q('jet').classList.remove('boost'); L = 0; place(200); brows(); lids(1);
      if (!caught) { face('open', 'wavy'); brows('sad'); say(inside ? '¡Uf, qué rápido eres!' : '¡Se ha escapado!'); await W(1300); return; }
      sonar('pillado'); captured = true; struggle = 0; q('swR').setAttribute('class', 'k-swR grab'); face('happy', 'grin'); cls('bodyw', 'jump', 450); say('¡Pillado! Me lo llevo…'); carry(); await W(700);
      const lines = ['¡Esto es mío!', 'Vamos de paseo…', '¡No te resistas!', 'Por aquí se ve mejor.'];
      for (let i = 0; i < 3; i++) { face('open', 'smile'); await go(cx(rnd(10, SW())), cy(rnd(HIGH, LOW() + 20)), 4); wink(); say(pick(lines)); await W(500); }
      face('happy', 'smile'); say('Vale, vale, te lo devuelvo.'); await W(900);
      captured = false; arms(0, 0); if (inside) setCur(mx, my, 350); else CUR.style.opacity = 0; await W(400);
    },
    async deriva() { if (Math.random() < .35) sonar('deriva'); face('open', 'small'); await go(cx(X + rnd(-110, 110)), cy(Y + rnd(-45, 45)), 6, 650); },
    async volar() { sonar('volar'); face('open', 'small'); const n = Math.random() < .5 ? 1 : 2; for (let i = 0; i < n; i++) { await go(cx(rnd(10, SW())), cy(rnd(HIGH, LOW() + 20))); await W(300); if (Math.random() < .5) { eyes(rnd(-2.5, 2.5), rnd(-2, 2)); await W(400); } } },
    async mirar() { sonar('mirar'); face('open', 'small'); for (const [ex, ey, l, lid, br] of [[-2.6, 0, -6, .6, 'one'], [2.6, 0, 6, .6, 'one'], [0, -2.4, 0, 1.15, 'up'], [0, 2.4, 0, .8, null], [-2.2, -2, -4, 1, null], [2.2, -2, 4, 1, 'up'], [2.2, 2, 3, .6, 'mad'], [-2.2, 2, -3, 1, null]]) { eyes(ex, ey, rnd(3.2, 4)); lids(lid); brows(br); L = l; place(300); await W(400); } L = 0; place(300); eyes(0, 0); lids(1); brows(); blink(); say('Todo en orden.'); await W(900); },
    async saludar() { if (libre()) await go(SW() / 2 - 60, cy(SHt() / 2 - 60)); const s0 = S; S = s0 * 1.25; place(500); await W(500); eyes(0, 0, 4.2); brows('up'); face('happy', 'grin'); arms(0, 1); await W(250); sonar('saludar'); q('swR').setAttribute('class', 'k-swR wave'); say((typeof op.saludo == 'function' ? op.saludo() : op.saludo) || pick(SALUDOS)); await W(1200); face('open', 'grin'); brows(); wink(); await W(800); arms(0, 0); await W(300); S = s0; place(500); await W(500); },
    async asomarse() { const left = op.zonaIzq > 0 ? false : Math.random() < .5, y = cy(rnd(HIGH, LOW())); await go(left ? -130 : SW() + 10, y, 3); await W(900); L = left ? 18 : -18; X = left ? -60 : SW() - 60; place(700); eyes(left ? 2.5 : -2.5, 0); face('open', 'small'); lids(.45, 1); brows('one'); say('¿Hola…?'); await W(1500); sonar('bu'); lids(1.2); brows('up'); face('happy', 'grin'); say('¡Bu!'); L = 0; await go(cx(left ? 60 : SW() - 180), y); await W(500); },
    async idea(texto) { eyes(0, -2.4, 4.3); lids(1.15); brows('up'); face('open', 'o'); await W(450); sonar('idea'); q('bulb').classList.add('on'); cls('bodyw', 'jump', 450); cls('ant', 'wig', 1500); face('star', 'grin'); say(texto || pick(IDEAS)); await W(texto ? 3500 : 2500); q('bulb').classList.remove('on'); },
    async pista(texto) { await A.idea(texto || 'Pista: piensa en qué datos repites.'); },
    async bailar() { sonar('bailar'); face('happy', 'grin'); q('bodyw').classList.add('dance'); cls('ant', 'wig', 1500); say('¡A bailar!'); for (let i = 0; i < 4; i++) { await go(cx(X + (i % 2 ? -50 : 50)), cy(Y + (i % 2 ? -25 : 25)), 6); if (i == 1) { face('open', 'grin'); wink(); } } q('bodyw').classList.remove('dance'); },
    async voltereta() { sonar('voltereta'); cls('bodyw', 'jump', 450); q('jet').classList.add('boost'); T.style.transition = 'transform .7s ease-in-out'; T.style.transform = `rotate(360deg) scale(${S})`; face('happy', 'o'); await W(750); T.style.transition = 'none'; T.style.transform = `rotate(0deg) scale(${S})`; q('jet').classList.remove('boost'); face('dizzy', 'wavy'); q('bodyw').classList.add('wobble'); say('¡Uy, qué mareo!'); await W(1600); q('bodyw').classList.remove('wobble'); face('open', 'smile'); blink(); setTimeout(blink, 220); await W(400); },
    async celebrar(texto) { sonar('celebrar'); face('star', 'grin'); cls('bodyw', 'jump', 450); confetti(); say(texto || '¡Victoria!'); await W(500); cls('bodyw', 'jump', 450); await W(1600); },
    async derrota(texto) { sonar('derrota'); face('open', 'sad'); brows('sad'); lids(.7); eyes(0, 2); q('bodyw').classList.add('sad'); say(texto || 'La próxima es nuestra.'); await W(2600); q('bodyw').classList.remove('sad'); },
    async programar() { q('hov').className = 'k-hov slow'; eyes(0, 2.4, 3.3); lids(.7); brows('mad'); face('open', 'small'); q('laptop').classList.add('on'); await W(400); arms(1, 1); await W(250); arms(1, 1, 'typ'); say('</> escribiendo…'); for (let i = 0; i < 10; i++) { codeBit(); sonar('tecla'); setTimeout(() => sonar('tecla'), 120); if (i % 3 == 0) eyes(rnd(-1.5, 1.5), 2.4, 3.3); await W(260); } arms(1, 1); brows('up'); lids(1); face('happy', 'smile'); say('¡Compila a la primera!'); await W(1100); arms(0, 0); await W(250); q('laptop').classList.remove('on'); q('hov').className = 'k-hov'; await W(300); },
    async dormir() { lids(.5); face('open', 'small'); await W(600); lids(.25); await W(600); sleeping = true; q('hov').className = 'k-hov slow'; q('jet').classList.add('off'); face('closed', 'small'); q('zzz').classList.add('on'); say(''); sonar('dormir'); Y = cy(LOW() + 20); place(2500); while (sleeping && vivo) await W(300); q('zzz').classList.remove('on'); q('jet').classList.remove('off'); q('hov').className = 'k-hov'; sonar('despertar'); lids(1.25); brows('up'); eyes(0, 0, 4.6); face('open', 'o'); cls('bodyw', 'jump', 450); say('¡Estoy despierto!'); await go(X, cy(Y - 60), 4); await W(900); },
    async toque() { sonar('risa'); const r = Math.random(); if (r < .4) { face('happy', 'grin'); say('¡Jeje, cosquillas!'); } else if (r < .7) { face('open', 'o'); lids(1.2); brows('up'); say('¡Eh!'); } else { face('open', 'side'); lids(.5); brows('one'); say('¿Qué pasa?'); } cls('bodyw', 'jump', 450); await W(1100); }
  };

  async function hacer(a, arg) {
    if (!A[a] || captured) return;
    if (busy) { if (sleeping) sleeping = false; else pending = [a, arg]; return; }
    busy = true;
    STATS[a] = (STATS[a] || 0) + 1; avisar({ tipo: 'accion', accion: a, nombre: ACCIONES[a] ? ACCIONES[a].nombre : a, id: op.id || '' });
    try { await A[a](arg); } catch (e) { }
    arms(0, 0); q('hov').className = 'k-hov'; q('bodyw').style.transformOrigin = ''; S = op.escala; L = 0; place(300); eyes(0, 0); lids(1); brows(); face('open', 'flat'); say('');
    busy = false; lastEnd = Date.now(); avisar({ tipo: 'fin', accion: a, id: op.id || '' });
    if (pending) { const p = pending; pending = null; hacer(p[0], p[1]); }
  }

  (function blinker() { if (!vivo) return; blink(); if (Math.random() < .2) setTimeout(blink, 230); setTimeout(blinker, 1800 + Math.random() * 3200); })();
  (function eyeLife() {
    if (!vivo) return;
    if (!busy && !sleeping && curFace == 'open' && Date.now() - lastMouse > 1200) {
      const r = Math.random();
      if (r < .5) eyes(rnd(-2.6, 2.6), rnd(-2.2, 2.2), rnd(3.2, 3.9));
      else if (r < .6) { eyes(0, 0, 4.2); lids(1.15); brows('up'); setTimeout(() => { if (!busy) { lids(1); brows(); } }, 700); }
      else if (r < .7) { lids(.55); brows('one'); eyes(rnd(-2, 2), 0); setTimeout(() => { if (!busy) { lids(1); brows(); } }, 900); }
      else if (r < .78) wink();
      else if (r < .86) { eyes(-2.6, 0); setTimeout(() => eyes(2.6, 0), 250); setTimeout(() => eyes(0, 0), 500); }
      else if (r < .93) { q('mouth').setAttribute('d', MO.smile); setTimeout(() => { if (!busy) q('mouth').setAttribute('d', MO.flat); }, 1200); }
      else eyes(rnd(-2, 2), -2.2, 3.6);
    }
    setTimeout(eyeLife, rnd(450, 1500));
  })();
  const reloj = setInterval(() => {
    if (!st.offsetParent || document.hidden) { last = Date.now(); return; }
    if (busy || !libre() || reduce) return;
    if (CFG.dormir && Date.now() - last > CFG.minutosDormir * 60000) return hacer('dormir');
    const act = CFG.actividad;
    if (act <= 0) return;
    const pausa = 250 + 4000 * Math.pow(1 - act / 100, 1.5);
    if (Date.now() - lastEnd < pausa) return;
    const permitidas = op.acciones ? [...new Set(op.acciones)] : null;
    const pr = probabilidades(permitidas);
    if (!(inside && op.perseguir)) pr.perseguir = 0;
    const tot = Object.values(pr).reduce((x, y) => x + y, 0);
    if (!tot) return;
    let r = Math.random() * tot;
    for (const k in pr) { r -= pr[k]; if (r <= 0) { hacer(k); break; } }
  }, 300);

  if (libre() && op.perseguir) st.classList.add('kody-cursor');
  st.addEventListener('mouseenter', () => { inside = true; if (!captured && libre() && op.perseguir) CUR.style.opacity = 1; });
  st.addEventListener('mouseleave', () => { inside = false; if (!captured) CUR.style.opacity = 0; });
  st.addEventListener('mousemove', ev => {
    const r = st.getBoundingClientRect(); mx = ev.clientX - r.left; my = ev.clientY - r.top; last = Date.now(); lastMouse = Date.now();
    if (captured) { if (++struggle % 60 == 0) say(pick(['¡Quieto!', '¡No te resistas!', 'Jeje, no puedes hacer nada.'])); return; }
    inside = true; if (libre() && op.perseguir) { CUR.style.opacity = 1; setCur(mx, my); }
    if (sleeping) { sleeping = false; return; } if (busy) return;
    const d = Math.hypot(mx - (X + 60), my - (Y + 75)); lookAt(mx, my, d < 70 ? 4.3 : 3.5); lids(d < 70 ? 1.12 : 1);
  });
  st.addEventListener('click', e => {
    if (captured) { e.stopPropagation(); e.preventDefault(); return; }
    const r = q('svg').getBoundingClientRect();
    if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { last = Date.now(); if (sleeping) sleeping = false; else hacer('toque'); }
  }, true);

  function colocar() { X = SW() / 2 - 60; Y = libre() ? cy(SHt() / 2 - 60) : SHt() / 2 - (60 + 17 * S); place(0); }
  if (op.botonSonido == null) op.botonSonido = libre();
  let btnSon = null;
  const ICON_ON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
  const ICON_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>';
  function pintarBoton() { if (!btnSon) return; btnSon.innerHTML = CFG.sonido ? ICON_ON : ICON_OFF; btnSon.setAttribute('aria-label', CFG.sonido ? 'Silenciar a KODY' : 'Activar los sonidos de KODY'); btnSon.title = btnSon.getAttribute('aria-label'); }
  if (op.botonSonido) {
    btnSon = document.createElement('button'); btnSon.type = 'button'; btnSon.className = 'k-son';
    btnSon.style.cssText = 'position:absolute;right:12px;bottom:12px;z-index:6;width:32px;height:32px;border-radius:50%;border:1px solid #344054;background:rgba(16,24,40,.75);color:#C7C8FA;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0';
    btnSon.addEventListener('click', e => { e.stopPropagation(); audio(); ajustar({ sonido: !CFG.sonido }); if (CFG.sonido) setTimeout(() => sonar('saludar'), 60); });
    st.appendChild(btnSon); pintarBoton();
    oyentes.push(ev => { if (ev.tipo === 'config') pintarBoton(); });
  }
  if (!libre() && op.escala < 1) { st.style.overflow = 'visible'; SH.style.display = 'none'; }
  colocar();
  let ancho = SW();
  const ro = window.ResizeObserver ? new ResizeObserver(() => { if (!busy && Math.abs(SW() - ancho) > 20) { ancho = SW(); colocar(); } }) : null;
  if (ro) ro.observe(st);

  return {
    hacer, sonar: n => { audio(); sonar(n, 4, true); }, decir: t => { say(t); setTimeout(() => say(''), 2500); },
    configurar: o => { Object.assign(op, o); S = op.escala; st.classList.toggle('kody-cursor', libre() && op.perseguir); if (op.mudo) say(''); if (!busy) colocar(); else { X = cx(X); Y = cy(Y); place(400); } },
    modo: m => { op.modo = m; st.classList.toggle('kody-cursor', libre() && op.perseguir); if (!busy) colocar(); },
    despertar: () => { sleeping = false; last = Date.now(); },
    destruir: () => { vivo = false; clearInterval(reloj); if (ro) ro.disconnect(); }
  };
}

const MOMENTO_MS = 3000;
const CLAVE_MODELO = 'kodelo.kody.modelo';
const MODELOS = {
  'kody-neon': { cuerpo: '#1E1B4B', 'cuerpo-oscuro': '#1E1B4B', borde: '#A5B4FC', ojos: '#67E8F9', antena: '#E879F9' }
};
const COLORES = ['cuerpo', 'cuerpo-oscuro', 'borde', 'ojos', 'antena'];
const estados = new WeakMap();

function dibujo(nombre) {
  const cara = Object.hasOwn(CARAS, nombre) ? nombre : 'feliz';
  return [cara, `<rect class="kc-cuerpo" x="12.2" y="19.6" width="63.6" height="53.7" rx="17"/><rect x="22" y="31.8" width="44" height="24.4" rx="9.8" fill="#101828"/>${CARAS[cara].dibujo}<path d="M44 19.6V9.8" stroke="#C7C8FA" stroke-width="3" stroke-linecap="round"/><circle class="kc-antena" cx="44" cy="8.6" r="4.3"/>`];
}

function cara(nombre, tamano) {
  const [real, trazos] = dibujo(nombre);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '8 2 72 74');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `kody-cara kody-cara--${real}`);
  if (tamano) { svg.setAttribute('width', tamano); svg.setAttribute('height', tamano); }
  svg.innerHTML = trazos;
  return svg;
}

function mostrar(caja, nombre) {
  const estado = estados.get(caja);
  if (estado.vista === nombre) return;
  estado.vista = nombre;
  caja.replaceChildren(cara(nombre));
}

function poner(caja, nombre) {
  if (!caja) return;
  if (!estados.has(caja)) estados.set(caja, { base: 'feliz', vista: null, reloj: null, ocupado: null });
  const estado = estados.get(caja);
  estado.base = nombre;
  if (!estado.reloj) mostrar(caja, estado.ocupado || nombre);
}

function ocupar(caja, nombre) {
  if (!caja) return;
  if (!estados.has(caja)) poner(caja, caja.dataset.kody || 'feliz');
  const estado = estados.get(caja);
  clearTimeout(estado.reloj);
  estado.reloj = null;
  estado.ocupado = nombre;
  mostrar(caja, nombre);
}

function desocupar(caja) {
  const estado = estados.get(caja);
  if (!estado) return;
  estado.ocupado = null;
  if (!estado.reloj) mostrar(caja, estado.base);
}

function momento(caja, nombre, ms = MOMENTO_MS) {
  if (!caja) return;
  if (!estados.has(caja)) poner(caja, caja.dataset.kody || 'feliz');
  const estado = estados.get(caja);
  clearTimeout(estado.reloj);
  mostrar(caja, nombre);
  estado.reloj = setTimeout(() => { estado.reloj = null; mostrar(caja, estado.ocupado || estado.base); }, ms);
}

function aplicarModelo(nombre) {
  const colores = MODELOS[nombre] || {};
  COLORES.forEach(c => (colores[c] ? document.documentElement.style.setProperty(`--kody-${c}`, colores[c]) : document.documentElement.style.removeProperty(`--kody-${c}`)));
}

function modelo(imagen) {
  const nombre = String(imagen || '').split('/').pop().replace(/\.svg$/, '');
  aplicarModelo(nombre);
  try { localStorage.setItem(CLAVE_MODELO, nombre); } catch (e) { }
}

try { aplicarModelo(localStorage.getItem(CLAVE_MODELO)); } catch (e) { }
document.querySelectorAll('[data-kody]').forEach(caja => poner(caja, caja.dataset.kody));

export const KODY = { cara, poner, momento, ocupar, desocupar, modelo, CARAS: Object.keys(CARAS), montar, ACCIONES, ajustar, config: () => CFG, probabilidades, stats: () => Object.assign({}, STATS), escuchar: f => oyentes.push(f) };
