// The rat's moves at normal speed, 30 pictures a second: run, sniff, sit up, nibble, look round, off again. Called by rat-view.mjs film.
import { writeFileSync } from 'node:fs';
export default async function film(page, dir) {
  await page.evaluate(() => {
    const V = window.V, T = V.T, r = V.rat; V.size(1280, 720); V.lines.visible = true; r.sit = r.sniff = false; r.food = 0; r.watch = null; r.place(0, -2.6, 0); r.settle();
    let time = 0, speed = 0, turn = 0; const eye = new T.Vector3(1.3, 0.35, -1.2), aim = new T.Vector3(0, 0.07, -2.3); V.camera.fov = 20;
    // [until, speed, turn, sit, sniff, food, camera from the rat (x, y, z), how high it looks, field of view]
    const plan = [[1.7, 1.4, 0, 0, 0, 0, [1.25, .28, .25], .07, 20], [2.0, .25, .5, 0, 1, 0, [1.0, .3, .5], .07, 20], [3.2, .10, .2, 0, 1, 0, [.8, .24, .55], .06, 20], [4.3, 0, 0, 0, 1, 0, [.65, .2, .6], .06, 20], [4.8, 0, 0, 0, 0, 1, [.5, .2, .75], .09, 20], [8.4, 0, 0, 1, 0, 1, [.22, .18, .85], .11, 20], [10.8, 0, 0, 1, 0, 0, [.22, .18, .9], .11, 20], [11.3, 0, -1.2, 0, 0, 0, [.5, .3, 1.1], .09, 22], [13.4, 1.4, -1.3, 0, 0, 0, null, .07, 24]];
    window.next = () => { for (let i = 0; i < 2; i++) { const dt = 1 / 60; time += dt; const p = plan.find((q) => time < q[0]) ?? plan.at(-1); speed += T.MathUtils.clamp(p[1] - speed, -dt * 5, dt * 5); turn = T.MathUtils.damp(turn, p[2], 8, dt); r.sit = !!p[3]; r.sniff = !!p[4]; r.food = p[5] ? Math.max(.35, 1 - Math.max(0, time - 5.4) * .2) : 0; r.watch = time > 8.5 && time < 10.9 ? V.camera.position : null;
      const o = r.root; o.rotation.y += turn * dt; o.position.x += Math.sin(o.rotation.y) * speed * dt; o.position.z += Math.cos(o.rotation.y) * speed * dt; r.update(dt); const k = 1 - Math.exp(-dt * 7); if (p[6]) { eye.lerp(new T.Vector3(...p[6]).add(o.position), k); } aim.lerp(new T.Vector3(o.position.x, p[7], o.position.z), k); V.camera.fov = T.MathUtils.lerp(V.camera.fov, p[8], k); }
      const o = r.root.position; V.camera.position.copy(eye); V.camera.lookAt(aim); V.camera.updateProjectionMatrix(); V.sun.target.position.set(o.x, 0, o.z); V.sun.position.set(o.x + 1.2, 2.4, o.z + 1.1); V.draw(); return V.renderer.domElement.toDataURL('image/jpeg', .9); };
  });
  for (let i = 0; i < 402; i++) writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from((await page.evaluate(() => window.next())).split(',')[1], 'base64'));
}
