// GAS版（gas/爆唱王）の演出の素材を、そのままこのフォルダへ写す。
// 見た目・音・炎を GAS 版と同じに保つため、手で直さずにこのスクリプトで写し直す。
// 使い方：node bakusho-o/make-assets.js
const fs = require("fs");
const path = require("path");
const gas = path.join(__dirname, "..", "gas", "爆唱王");
const read = (f) => fs.readFileSync(path.join(gas, f), "utf8");
const inner = (s, tag) => {
  const a = s.indexOf("<" + tag + ">"), b = s.lastIndexOf("</" + tag + ">");
  if (a < 0 || b < 0) throw new Error(tag + " が見つかりません");
  return s.slice(a + tag.length + 2, b);
};
const out = (f, s) => fs.writeFileSync(path.join(__dirname, f), s.replace(/\r\n/g, "\n"));
out("stage.css", inner(read("Styles.html"), "style"));
const sp = read("SparkleStyles.html");
out("sparkle.css", inner(sp, "style"));
out("sparkle.js", inner(sp.slice(sp.indexOf("<script>")), "script"));
out("audio.js", inner(read("AudioData.html"), "script"));
console.log("写しました");
