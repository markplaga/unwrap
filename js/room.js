// The gift on your own table: through the phone's camera, or anchored for real where the browser can track the room.
import { T, YAW, FOV } from './stage.js';
import { LIGHT } from './scenes.gen.js';

export function setup({ stage, gift, $, framed, layout, isOpen, advance, onopen }) {
  const btn = $('room'), video = $('cam'), me = { on: false }; let stream = null, tilt = null, yaw0 = null, placed = false, seen = 0, probe = null, xrs = null, hits = null, ret = null, saved = null;
  const can = !framed && isSecureContext && !!navigator.mediaDevices?.getUserMedia; let xr = false;
  btn.hidden = !can; navigator.xr?.isSessionSupported?.('immersive-ar').then(v => { xr = v; if (v && !framed) btn.hidden = false; }).catch(() => {});
  const cam = stage.camera, Q = new T.Quaternion(), E = new T.Euler(), flat = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), z = new T.Vector3(0, 0, 1), roll = new T.Quaternion(), rad = Math.PI / 180;
  const label = t => { btn.textContent = t; };
  const look = o => { if (o.beta == null) return; tilt = o; };

  function bare(on) { // take the setting away and let the room show through
    stage.mode = on ? 'room' : 'plate'; stage.back.visible = !on; stage.floor.material.uniforms.solid.value = on ? 1 : 0; if (on) stage.motes.visible = false; else { stage.motes.visible = !!stage.info?.motes; }
  }
  function aim() { for (const l of [...stage.suns, ...stage.fills]) { l.target.position.copy(stage.gift.position).add(new T.Vector3(0, .05, 0)); } stage.lights.forEach((l, i) => { const d = [...stage.suns, ...stage.fills][i]; if (d) d.position.copy(l.dir).add(d.target.position); }); stage.resample(); gift.moving = 4; }
  const DAY = { exposure: -.35, lights: [{ dir: [-.45, .80, .40], color: [2.2, 2.1, 1.95], angle: .55 }, { dir: [.62, .70, -.2], color: [.55, .58, .62], angle: .6 }] };

  function place(px, py) { // put it down where that part of the picture meets a level surface below the phone
    const ray = stage.ray(px, py), drop = .46; let d = ray.direction; if (d.y > -.18) { d = d.clone(); d.y = -.18; d.normalize(); } const t = Math.min(1.7, Math.max(.55, drop / -d.y)); const p = ray.origin.clone().addScaledVector(d, t);
    stage.gift.position.copy(p); stage.gift.rotation.y = YAW + Math.atan2(ray.origin.x - p.x, ray.origin.z - p.z); stage.gift.updateMatrixWorld(true); placed = true; aim();
  }
  me.start = async () => {
    if (me.on) return me.stop(); if (xr) { try { await startXR(); return; } catch { /* fall through to the camera */ } } if (!can) return;
    const D = window.DeviceOrientationEvent; let asked = null; try { asked = D?.requestPermission ? D.requestPermission() : Promise.resolve('granted'); } catch { asked = Promise.resolve('denied'); }
    label('Asking for your camera');
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); } catch { label('No camera here'); setTimeout(() => label('See it in your room'), 2600); return; }
    const ok = await asked.catch(() => 'denied'); if (ok === 'granted') addEventListener('deviceorientation', look);
    if (!isOpen()) { me.stop(); return; }
    video.srcObject = stream; video.hidden = false; await video.play().catch(() => {}); saved = { pos: cam.position.clone(), q: cam.quaternion.clone(), exp: stage.renderer.toneMappingExposure }; me.on = true; bare(true); stage.applyLight(DAY, await stage.loadScene('morning')); placed = false; yaw0 = null; seen = 0; label('Back to the setting');
  };
  me.stop = () => {
    removeEventListener('deviceorientation', look); stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; video.hidden = true; tilt = null; label('See it in your room'); if (xrs) { const s = xrs; xrs = null; s.end().catch(() => {}); } if (!me.on) return; me.on = false;
    bare(false); stage.gift.position.set(0, 0, 0); stage.gift.rotation.y = YAW; stage.gift.scale.setScalar(1); stage.gift.visible = true; cam.fov = FOV; cam.aspect = 1; if (saved) { cam.position.copy(saved.pos); cam.quaternion.copy(saved.q); cam.updateMatrixWorld(); } stage.applyLight(LIGHT[stage.sceneId], stage.env0 || stage.env); stage.loadScene(stage.sceneId).then(s => { stage.applyLight(LIGHT[stage.sceneId], s); aim(); }); layout(true);
  };
  me.update = (dt, frame) => {
    if (!me.on) return; if (xrs) return updateXR(frame);
    cam.aspect = stage.w / stage.h; cam.fov = cam.aspect < 1 ? 62 : 44; cam.position.set(0, 0, 0);
    if (tilt) { const a = (tilt.alpha || 0) * rad, b = tilt.beta * rad, g = tilt.gamma * rad, o = (screen.orientation?.angle ?? window.orientation ?? 0) * rad; E.set(b, a, -g, 'YXZ'); Q.setFromEuler(E).multiply(flat).multiply(roll.setFromAxisAngle(z, -o)); if (yaw0 === null) { const f = new T.Vector3(0, 0, -1).applyQuaternion(Q); yaw0 = Math.atan2(-f.x, -f.z); } cam.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw0).multiply(Q); } else cam.quaternion.setFromEuler(E.set(-34 * rad, 0, 0, 'YXZ'));
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); seen += dt; if (!placed && (tilt || seen > .7)) place(stage.w / 2, stage.h * .58);
    if ((me.t = (me.t || 0) + dt) > .5 && video.videoWidth) { me.t = 0; probe ||= Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d', { willReadFrequently: true }); probe.drawImage(video, 0, 0, 8, 8); const d = probe.getImageData(0, 0, 8, 8).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k] / 255) ** 2.2 / 64; const L = s[0] * .21 + s[1] * .72 + s[2] * .07 + .004, want = 2 ** DAY.exposure * Math.min(1.5, Math.max(.28, (L / .20) ** .55)); const r = stage.renderer; r.toneMappingExposure += (want - r.toneMappingExposure) * .5; stage.suns.forEach((l, i) => { const c = stage.lights[i]?.c; if (c) l.color.setRGB(...c.map((v, k) => v * (.55 + .45 * Math.min(2, s[k] / L)))); }); }
  };
  me.move = (x, y) => { if (me.on && !xrs) place(x, y); };

  async function startXR() {
    const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: { root: document.body } }); xrs = s; const r = stage.renderer; saved = { pos: cam.position.clone(), q: cam.quaternion.clone() }; me.on = true; bare(true); stage.applyLight(DAY, await stage.loadScene('morning')); r.xr.enabled = true; r.xr.setReferenceSpaceType('local'); await r.xr.setSession(s); placed = false; stage.gift.visible = false; label('Back to the setting');
    hits = await s.requestHitTestSource({ space: await s.requestReferenceSpace('viewer') }); s.addEventListener('select', () => { if (!placed) { if (stage.gift.visible) { placed = true; aim(); } } else advance?.(); });
    s.addEventListener('end', () => { hits = null; r.xr.enabled = false; xrs = null; me.stop(); });
  }
  function updateXR(frame) { if (placed || !frame || !hits) return; const h = frame.getHitTestResults(hits)[0], ref = stage.renderer.xr.getReferenceSpace(), p = h?.getPose(ref); if (!p) return; const v = frame.getViewerPose(ref)?.transform.position; stage.gift.visible = true; stage.gift.position.set(p.transform.position.x, p.transform.position.y, p.transform.position.z); if (v) stage.gift.rotation.y = YAW + Math.atan2(v.x - p.transform.position.x, v.z - p.transform.position.z); stage.gift.updateMatrixWorld(true); }
  btn.onclick = me.start; void ret; void onopen; return me;
}
