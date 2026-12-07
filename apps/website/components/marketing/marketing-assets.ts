import { sitePath } from "../../lib/site-path";

export function marketingAsset(file: string) {
  return sitePath(`/assets/marketing/${file}`);
}

export function scoreMedia(ideal: boolean) {
  // 两套截图共用静态素材路径，并由 marketingAsset 处理部署子路径。
  // 《理想》保留原始 PNG 和 WebP，默认样谱使用 WebP。
  const image = (file: string, extension = "webp") =>
    marketingAsset(ideal ? `ideal/${file}.${extension}` : `${file}.webp`);

  return {
    title: ideal ? "《理想》" : "《风吹过山谷》",
    workbench: image("editor", "png"),
    // 默认样谱提供两种分辨率的 WebP，评审原图只有一个尺寸。
    workbenchSrcSet: ideal
      ? undefined
      : `${marketingAsset("editor-920.webp")} 920w, ${marketingAsset("editor.webp")} 1440w`,
    tablature: {
      src: image("tab", "png"),
      width: 203,
      height: ideal ? 65 : 75,
    },
    chords: {
      src: image("chords", "png"),
      width: ideal ? 261 : 218,
      height: 51,
    },
    lyrics: {
      src: image("numbered", "png"),
      width: ideal ? 270 : 305,
      height: ideal ? 64 : 61,
    },
    galleryTab: image("gallery-tab"),
    print: image("printed-page"),
    printSrcSet: ideal
      ? undefined
      : `${marketingAsset("printed-page-544.webp")} 544w, ${marketingAsset("printed-page.webp")} 860w`,
  };
}
