"use client";

import type { ReactNode } from "react";
import type { ParsedMarkdown } from "../../lib/docs/markdown";
import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./guide.module.scss";

// 热区相对完整的工作台截图定位，不随正文列宽裁切。图注和详情链接共用可分享的 pin-章节名。
const positions = [
  [25, 3.5],
  [56.5, 8.8],
  [31, 32],
  [93, 23],
];

export function GuideMap({
  pins,
  children,
}: {
  pins: ParsedMarkdown["sections"];
  children: ReactNode;
}) {
  // 服务端和首次水合均展示四段正文。浏览器接管后才折叠，直接打开片段时优先显示命中的区域。
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    function sync() {
      const index = pins.findIndex(
        (pin) => `#${pin.id}` === window.location.hash,
      );
      setSelected((current) => (index >= 0 ? index : (current ?? 0)));
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pins]);

  return (
    <div className={styles.map}>
      <div className={styles.scene}>
        {children}
        {pins.map(({ id, title }, i) => (
          <button
            key={id}
            id={id}
            className={styles.pin}
            aria-label={`${i + 1} ${title}`}
            title={title}
            aria-pressed={selected === i}
            style={{ left: `${positions[i][0]}%`, top: `${positions[i][1]}%` }}
            onClick={() => {
              // 切换图注不重复写入历史。刷新、从详情返回和搜索均可还原当前编号。
              window.history.replaceState(null, "", `#${id}`);
              setSelected(i);
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {pins.map((pin, i) => (
          <div
            className={styles.caption}
            key={pin.id}
            hidden={selected !== null && selected !== i}
          >
            <span className={styles.number}>{i + 1}</span>
            <strong>{pin.title}</strong>
            <span>{pin.text}</span>
            <Link href={`/docs/help/basics#${pin.id.slice(4)}`}>
              查看详解 →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
