# 冬至 · 夜至长，一阳生

一个用 **HTML + CSS + Three.js + Python** 做的冬至主题 3D 动态网页。

- 3D 长夜：月亮、极光、远山、飘雪、星光
- 3D 一碗热汤圆：陶瓷碗、7 颗带光泽的汤圆、暖汤、蒸汽、星球轨道
- 可交互：鼠标视差、拖动旋转镜头、“点亮一阳”昼夜切换、滚动镜头
- 实时倒计时：距离下一个冬至还有多少天
- Python：
  - `build_data.py` 生成 `js/data.js`（2025—2027 精确北京时间 + 其余年份 Meeus 近似）
  - `app.py` 本地标准库服务器，提供 `/api/solstice` 与 `/api/blessing`
  - 页面内嵌 **Skulpt** Python 解释器，可在浏览器里运行 `py/demo.py`
- 部署：静态站点，直接上 GitHub Pages

## 本地运行

环境：Python 3.9+（本项目在 Windows / Python 3.14 下测试）。

```bash
python build_data.py      # 重新生成 js/data.js
python app.py             # 打开 http://127.0.0.1:8000/
# 或者不自动打开浏览器：
python app.py --no-browser --port 8000
```

也可以直接使用静态服务器：

```bash
python -m http.server 8000
```

然后访问 <http://127.0.0.1:8000/>。请使用 HTTP 访问，不要双击 `index.html`（ES module 在 `file://` 下可能受到 CORS 限制）。

### Python API

```bash
curl http://127.0.0.1:8000/api/solstice
curl http://127.0.0.1:8000/api/blessing
```

- `/api/solstice`：返回当前年份冬至、下一个冬至以及 2024—2040 年数据。
- `/api/blessing`：返回一句冬至祝福。

## 目录

```
winter-solstice-3d/
├── index.html              页面结构
├── css/style.css           视觉与响应式样式
├── js/main.js              Three.js 场景、倒计时、交互
├── js/data.js              由 Python 生成的冬至数据
├── py/demo.py              浏览器内 Python 示例 / 可独立运行
├── build_data.py           数据生成脚本
├── app.py                  Python 本地服务器 + API
├── vendor/                 Three.js、Skulpt 及许可证
├── favicon.svg
├── .nojekyll
└── README.md
```

## 部署到 GitHub Pages

仓库根目录就是可部署的静态站点根目录。在 GitHub 仓库 -> Settings -> Pages 中：

- Source: **Deploy from a branch**
- Branch: **main** / **/(root)**

保存后等待 Pages 构建完成，即可访问：

`https://<你的 GitHub 用户名>.github.io/<仓库名>/`

本次部署地址：<https://baige070130.github.io/winter-solstice-3d/>

## 天文数据说明

- 2025 年：2025-12-21 23:03（北京时间）
- 2026 年：2026-12-22 04:50（北京时间）
- 2027 年：2027-12-22 10:42（北京时间）
- 其余年份由 Meeus 12 月冬至多项式估算，页面与数据中标记为 `approx`（“约”）；若需科研级精度请使用 VSOP87 / 天文年历数据。

参考资料：

- <https://www.timeanddate.com/calendar/seasons.html?n=1440>
- <https://www.travelchinaguide.com/essential/holidays/when-is-the-winter-solstice.htm>

## 第三方库

- Three.js 0.170.0 — MIT License，见 `vendor/THREE-LICENSE.txt`
- Skulpt 1.2.0 — MIT License，见 `vendor/SKULPT-LICENSE.txt`

## 交互说明

- 在首页空白处按住拖拽：旋转 3D 镜头
- 点击“点亮一阳”：让太阳从山后升起，天空变暖
- 向下滚动：镜头缓缓后退，进入信息面板
- 在 Python 面板点击“在浏览器运行 Python”：由 Skulpt 在浏览器内执行并打印结果

---

愿你有一碗热汤暖胃，有一盏灯火照路。冬至安康。
