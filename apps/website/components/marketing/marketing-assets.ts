import { sitePath } from "../../lib/site-path";

export function marketingAsset(file: string) {
  return sitePath(`/assets/marketing/${file}`);
}

// 首页和下载页共用《理想》的截图。小尺寸图也来自同一份原图，避免不同像素密度展示不同的谱面。
const image = (file: string) => marketingAsset(`ideal/${file}`);
export const scoreMedia = {
  title: "《理想》",
  workbench: image("editor.png"),
  workbenchSrcSet: `${image("editor-920.webp")} 920w, ${image("editor.png")} 1440w`,
  tablature: { src: image("tab.png"), width: 203, height: 65 },
  chords: { src: image("chords.png"), width: 261, height: 51 },
  lyrics: { src: image("numbered.png"), width: 270, height: 64 },
  galleryTab: image("gallery-tab.webp"),
  print: image("printed-page.webp"),
  printSrcSet: `${image("printed-page-544.webp")} 544w, ${image("printed-page.webp")} 860w`,
};
