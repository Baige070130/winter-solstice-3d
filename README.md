# 冬至 · 夜至长，一阳生

一个用 **HTML + CSS + Three.js** 做的冬至主题 3D 动态网页。

- 3D 长夜：月亮、极光、远山、飘雪、星光
- 3D 一碗热汤圆：陶瓷碗、7 颗带光泽的汤圆、暖汤、蒸汽、星球轨道
- 可交互：鼠标视差、拖动旋转镜头、“点亮一阳”昼夜切换、滚动镜头
- 实时倒计时：距离下一个冬至还有多少天
- 冬至习俗：饺子、汤圆、九九消寒、祭祖贺冬、冬酿与暖食、赠鞋添福
- 冬至关心语：可切换的暖心问候，以及六张写给家人、朋友和自己的关心卡片
- 纯静态站点，可直接部署到 GitHub Pages

## 打开方式

线上地址：<https://baige070130.github.io/winter-solstice-3d/>

本地预览时，用任意静态 HTTP 服务器打开仓库根目录即可（例如 VS Code Live Server），然后访问对应地址。不要直接双击 `index.html`，因为页面使用了 ES Module，`file://` 下可能受到 CORS 限制。

## 目录

```
winter-solstice-3d/
├── index.html              页面结构
├── css/style.css           视觉与响应式样式
├── js/main.js              Three.js 场景、昼夜切换、交互
├── js/ui.js                倒计时、滚动显现、关心语切换
├── js/data.js              冬至时刻数据
├── vendor/                 Three.js 及许可证
├── favicon.svg
├── .nojekyll
└── README.md
```

## 部署到 GitHub Pages

仓库根目录就是静态站点根目录。GitHub 仓库 → Settings → Pages：

- Source: **Deploy from a branch**
- Branch: **main** / **/(root)**

本次部署地址：<https://baige070130.github.io/winter-solstice-3d/>

## 天文数据说明

- 2025 年：2025-12-21 23:03（北京时间）
- 2026 年：2026-12-22 04:50（北京时间）
- 2027 年：2027-12-22 10:42（北京时间）
- 其余年份由 Meeus 12 月冬至多项式估算，数据中标记为 `approx`（“约”）；若需科研级精度请使用 VSOP87 / 天文年历数据。

## 第三方库

- Three.js 0.170.0 — MIT License，见 `vendor/THREE-LICENSE.txt`

## 交互说明

- 在首页空白处按住拖拽：旋转 3D 镜头
- 点击“点亮一阳”：让太阳从山后升起，天空变暖
- 向下滚动：镜头缓缓后退，进入“长夜档案”“冬至人间”“冬至，把关心说出口”等面板
- 在“冬至，把关心说出口”中点击“换一句关心”：切换一句冬至问候

---

愿你有一碗热汤暖胃，有一盏灯火照路。冬至安康。
