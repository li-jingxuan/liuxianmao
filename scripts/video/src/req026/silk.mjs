/**
 * 原创背景「泛音」。在 scripts/video 下用 Node 24 执行一次即可生成透明的三层缎面。
 * 将一片起伏的织物绕轴折回，沿相机射线找最靠前的褶皱，按切面法线计算软箱倒影。
 * 烘焙到透明 PNG 后再在合成中移动各层，避免逐帧用浏览器软件光栅器计算千万次采样。
 * 背景仅使用这里的数学曲面和颜色，无外部纹理、模型或字体。生成物可独立下载使用。
 */
import { deflateSync, crc32 } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
const dest = new URL("../../public/req026/", import.meta.url);
mkdirSync(dest, { recursive: true });
const W = 2560,
  H = 1440;
// 直接写标准 RGBA PNG，保留透明边缘。每行用 Sub 预测，只编码相邻像素的差异。
const uint = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
function chunk(tag, buf) {
  const block = Buffer.concat([Buffer.from(tag), buf]);
  return Buffer.concat([uint(buf.length), block, uint(crc32(block))]);
}
const clamp = (t) => Math.max(0, Math.min(1, t));
const mix = (x, y, t) => x + (y - x) * clamp(t);
const gaussian = (x) => Math.exp(-x * x);
const rgb = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function surface(layer, x, y) {
  const u = (x - W * 0.82) / H,
    v = (y - H * 1.48) / H;
  const r = Math.hypot(u, v),
    a = Math.atan2(u, -v),
    phase = layer * 0.22;
  // 从里到外逐层改变偏心率和折返角。每层的六个波峰呼应琴弦。
  const t = a + phase;
  const radius =
    1.08 -
    layer * 0.194 +
    0.27 * Math.sin(3 * t + 0.43) +
    0.105 * Math.cos(6 * t + 0.87) +
    0.047 * Math.sin(9 * t);
  const slope =
    0.81 * Math.cos(3 * t + 0.43) -
    0.63 * Math.sin(6 * t + 0.87) +
    0.423 * Math.cos(9 * t);
  const d = (radius - r) / Math.hypot(1, slope);
  if (d < -0.003) return [0, 0, 0, 0];
  const angle =
    a -
    Math.atan2(slope, radius) +
    0.73 * Math.sqrt(Math.max(0, d)) +
    0.11 * layer;
  const light = 0.5 + 0.5 * Math.cos(2.95 * angle + 0.82);
  const mirror =
    gaussian((angle - 0.06) / 0.19) + 0.54 * gaussian((angle + 1.65) / 0.34);
  const edge = gaussian(d / 0.007),
    sheen = gaussian(d / 0.074),
    diffuse = gaussian(d / 0.26);
  const weave = (0.5 + 0.5 * Math.cos(2200 * d)) * 0.015 * sheen;
  const base = rgb([4, 19, 100], [39, 87, 239], 0.18 + 0.78 * light);
  const tint = rgb(
    [40, 108, 252],
    [123, 226, 255],
    0.27 + 0.63 * Math.sin(4 * a - 0.6 + phase),
  );
  const body = rgb(base, tint, 0.13 + 0.48 * diffuse + 0.31 * mirror);
  const lit = rgb(
    body,
    [220, 245, 255],
    0.08 * light + 0.49 * mirror + 0.24 * sheen + 0.37 * edge + weave,
  );
  const highlight = rgb(
    lit,
    [251, 255, 255],
    0.9 * gaussian(d / 0.00165) + 0.06 * gaussian((d - 0.013) / 0.002),
  );
  return [...highlight, 255 * clamp(0.5 + d * H)];
}
for (let layer = 0; layer < 3; layer++) {
  const buf = Buffer.alloc((4 * W + 1) * H);
  let p = 0;
  for (let y = 0; y < H; y++) {
    buf[p++] = 1;
    let last = [0, 0, 0, 0];
    for (let x = 0; x < W; x++) {
      const current = surface(layer, x, y).map(Math.round);
      for (let k = 0; k < 4; k++) buf[p++] = current[k] - last[k];
      last = current;
    }
  }
  writeFileSync(
    new URL(`silk${layer}.png`, dest),
    Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      chunk(
        "IHDR",
        Buffer.concat([uint(W), uint(H), Buffer.from([8, 6, 0, 0, 0])]),
      ),
      chunk("IDAT", deflateSync(buf, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}
