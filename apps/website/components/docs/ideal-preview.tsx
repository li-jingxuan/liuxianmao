import { Download } from "lucide-react";
import ideal from "../../../../packages/lxm-editor/example/ideal-score.lxm.json";
import { sitePath } from "../../lib/site-path";
import { IdealPlayer } from "./ideal-preview.player";
import styles from "./ideal-preview.module.scss";

// 保持普通模块，服务端正文也能直接复用 href。只有播放器需要客户端交互，
// 整谱、解析器和编辑器会话均不作为卡片属性传给浏览器。
export const idealDownloadUrl = sitePath("/docs/ideal.lxm");

export function IdealPreview() {
  // 服务端从下载用的原谱读取速度，只把速度传给播放器，避免客户端提前加载整谱。
  const bpm = ideal.score.tempoBpm;
  return (
    <figure className={styles.card}>
      <figcaption>
        <div className={styles.caption}>
          <h2>示例曲谱</h2>
          <a
            href={idealDownloadUrl}
            download="理想.lxm"
            aria-label="下载完整曲谱《理想》.lxm"
          >
            <Download aria-hidden="true" size={16} />
            下载 .lxm
          </a>
        </div>
        《理想》第一小节 · 4/4 · {bpm} BPM
      </figcaption>
      <IdealPlayer src={`${idealDownloadUrl}?preview=1`} bpm={bpm} />
    </figure>
  );
}
