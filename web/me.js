// The student's own figure in 3D. The page draws it flat first and works without this, so a bad connection never waits for it.
import * as T from './vendor/three.js';
import { person } from './people.js';
import { daylight, lights } from './hall.js';
import { clamp, lerp, Spring } from './util.js';

export function stage(look) {
  const ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), dom = ren.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(17, 1, 1, 40), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.toneMapping = T.NeutralToneMapping; dom.setAttribute('role', 'img'); dom.setAttribute('aria-label', 'Your character. Drag to turn it.');
  lights(scene, daylight(ren), 512)(1, 1);
  const g = document.createElement('canvas'), pen = g.getContext('2d'); g.width = g.height = 128; const fade = pen.createRadialGradient(64, 64, 8, 64, 64, 62); fade.addColorStop(0, '#1a203066'); fade.addColorStop(1, '#1a203000'); pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
  const floor = new T.Mesh(new T.PlaneGeometry(1.3, .8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(g), transparent: true, depthWrite: false })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const p = person({ ...look }), sq = new Spring(1, 420, 12), turn = new Spring(0, 60, 9), wave = new Spring(0, 160, 16); scene.add(p.root);
  let joy = false, vy = 0, y = 0, waving = 0, t = 0, last = 0, held = null, dragged = false, w = 0, h = 0, still = true;
  const size = () => { const b = dom.parentNode; if (!b || !b.clientHeight) return false; if (b.clientWidth !== w || b.clientHeight !== h) { w = b.clientWidth; h = b.clientHeight; ren.setSize(w, h, false); cam.aspect = w / h; still = false; const far = Math.max(2.35, 1.5 / cam.aspect) / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 1.25, far); cam.lookAt(0, .99, 0); cam.updateProjectionMatrix(); } return true; };
  dom.onpointerdown = (e) => { held = e.clientX; dragged = false; dom.setPointerCapture(e.pointerId); };
  dom.onpointermove = (e) => { if (held === null) return; const d = e.clientX - held; if (Math.abs(d) > 4) dragged = true; if (dragged) { turn.set(turn.v + d * .012); turn.to = turn.v; held = e.clientX; still = false; } };
  dom.onpointerup = dom.onpointercancel = () => { held = null; turn.v = Math.atan2(Math.sin(turn.v), Math.cos(turn.v)); turn.to = 0; };
  dom.addEventListener('click', (e) => { if (dragged) e.stopPropagation(); }); // turning it is not a tap
  const frame = (now) => {
    requestAnimationFrame(frame); if (document.hidden || now - last < 15 || !size()) return; const dt = Math.min(.04, (now - last) / 1000); last = now; if (calm && still && held === null && Math.abs(turn.v) < .01) return; still = true; t += calm ? 0 : dt;
    for (let k = 0; k < 4; k++) { const d = dt / 4; sq.step(d); wave.step(d); if (held === null) turn.step(d); if (vy || y > 0) { y += vy * d; vy -= 15 * d; if (y <= 0) { y = vy = 0; sq.v = .9; } } }
    if (waving > 0) waving -= dt; wave.to = waving > 0 ? 1 : 0; const up = clamp(wave.v, 0, 1.1), air = clamp(y * 3);
    p.root.rotation.y = turn.v; p.body.position.y = y; p.body.scale.set(2 - sq.v, sq.v * (1 + Math.sin(t * 2) * .006), 2 - sq.v); p.head.rotation.set(0, Math.sin(t * .6) * .1, Math.sin(t * .8) * .03 + up * .08);
    p.armL.rotation.z = lerp(-.2 + Math.sin(t * 2) * .02, -2.5, air); p.armR.rotation.z = lerp(lerp(.2 - Math.sin(t * 2) * .02, 2.5, air), 2.55 + Math.sin(t * 13) * .28, up); floor.material.opacity = 1 - clamp(y * 1.4) * .6;
    const c = t % 4.3; p.mood(joy || y > .02 || up > .2, c < .16 ? Math.sin(c / .16 * Math.PI) : 0); ren.render(scene, cam);
  };
  requestAnimationFrame(frame);
  return { dom, wear(l) { p.wear(l); still = false; }, put(box, happy) { if (dom.parentNode !== box) box.replaceChildren(dom); joy = happy; still = false; }, play(what) { if (calm) return; if (what === 'pop') sq.v = .82; if (what === 'hop' && y <= 0) { vy = 3.6; sq.v = .85; } if (what === 'wave') waving = 1.5; } };
}
