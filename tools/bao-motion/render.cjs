const { chromium } = require("../../apps/web/node_modules/playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const frames = await page.evaluate(
      async ({ src, track }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 512;
        const c = canvas.getContext("2d"),
          out = [];
        const hand = new Path2D(
          "M75 132 L154 125 L162 168 Q178 148 189 163 L175 201 Q171 229 133 237 L120 232 L75 212 Z",
        );
        for (let i = 0; i < track.length; i++) {
          const t = i / track.length,
            [angle, rise] = track[i];
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.clearRect(0, 0, 512, 512);
          c.translate(0, -rise);
          c.save();
          c.drawImage(img, 0, 0);
          c.save();
          c.clip(hand);
          c.clearRect(0, 0, 512, 512);
          c.save();
          c.clip(new Path2D("M164 151 Q150 197 173 229 L210 209 L205 148Z"));
          c.drawImage(img, 190, 157, 24, 46, 149, 154, 42, 66);
          c.restore();
          c.fillStyle = "#651422";
          c.beginPath();
          c.ellipse(151, 230, 34, 11, -0.42, 0, 7);
          c.fill();
          c.restore();
          c.save();
          c.translate(146, 224);
          c.rotate(angle);
          c.translate(-146, -224);
          c.clip(hand);
          c.drawImage(img, 0, 0);
          c.restore();
          c.restore();
          for (const [x, y, start, r] of [
            [85, 99, 0.04, 20],
            [128, 71, 0.16, 12],
            [51, 165, 0.32, 13],
            [430, 104, 0.48, 18],
          ]) {
            const u = (t - start) / 0.35;
            if (u < 0 || u > 1) continue;
            c.save();
            c.translate(x, y - 20 * u);
            c.rotate(u * 0.6);
            let s = r * Math.sin(Math.PI * u);
            c.scale(s, s);
            c.fillStyle = "#ffb638";
            c.fill(
              new Path2D(
                "M0 -1.3 Q.13 -.12 1 0 Q.13 .12 0 1.3 Q-.13 .12 -1 0 Q-.13 -.12 0 -1.3Z",
              ),
            );
            c.restore();
          }
          out.push(canvas.toDataURL().split(",")[1]);
        }
        return out;
      },
      {
        track: JSON.parse(fs.readFileSync("target/wave.json")),
        src:
          "data:image/webp;base64," +
          fs
            .readFileSync("apps/web/public/bao-assets/stickers/01-wave.webp")
            .toString("base64"),
      },
    );
    frames.forEach((f, i) =>
      fs.writeFileSync("target/baof" + i + ".png", Buffer.from(f, "base64")),
    );
  } finally {
    await browser.close();
  }
})();
