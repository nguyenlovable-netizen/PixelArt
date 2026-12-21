// Chạy: node test/render_test.js samples/dragon.js out_dir
const fs = require('fs'), path = require('path');
const PX = require('../app/src/main/assets/engine.js');
const GIF = require('../app/src/main/assets/gif.js');
const file = process.argv[2], out = process.argv[3] || '.';
const code = fs.readFileSync(file, 'utf8');
const sc = PX.compile(code), m = sc.meta;
console.log('meta', JSON.stringify(m));
const t0 = Date.now(), frames = [];
for (let f = 0; f < m.frames; f++) frames.push(sc.frame(f));
console.log('render ms', Date.now() - t0);
const t1 = Date.now();
const gif = GIF.encodeGIF(frames, m.ow, m.oh, { fps: m.fps, scale: m.exportScale });
console.log('gif bytes', gif.length, 'ms', Date.now() - t1);
fs.mkdirSync(out, { recursive: true });
const base = path.basename(file, '.js');
fs.writeFileSync(path.join(out, base + '.gif'), gif);
// ghi các khung thô để so sánh với giải mã GIF
fs.writeFileSync(path.join(out, base + '.frames.bin'), Buffer.concat(frames.map(f => Buffer.from(f.buffer))));
fs.writeFileSync(path.join(out, base + '.json'), JSON.stringify(m));
// loop check: khung 0 và khung "frames" phải gần giống
const a = sc.frame(0), b = sc.frame(m.frames); let diff = 0;
for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
console.log('loop mean abs diff per channel', (diff / a.length).toFixed(3));
