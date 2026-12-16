# 卡丁竞速 · Campus Kart

[**武汉大学 · 樱花环线**](https://campusgames.github.io/mode-kart/#play/kart/whu) · [**北京中关村学院 · 学园疾风**](https://campusgames.github.io/mode-kart/#play/kart/zgca) · [离线版](https://campusgames.github.io/mode-kart/campus-games.html) · [校园游戏大厅](https://campusgames.github.io/campus-games/)

Campus Games 的独立竞速玩法。在校园大厅选择「卡丁竞速」，选择学校和车色，点击「开始比赛」。与五位电脑车手同场跑三圈，按冲线顺序排名。浏览器在本机按学校保存最佳总用时。无需账号或计时服务器。

| 校园 | 赛道 | 单圈 | 特点 |
| --- | --- | ---: | --- |
| 武汉大学 | 樱花环线 | 约 1.30 公里 | 樱花大道起跑，经人文路与学府路。窄弯较多 |
| 北京中关村学院 | 学园疾风 | 约 1.26 公里 | 经过校区周边主路，宽直道间有连续弯道 |

| 操作 | 按键 |
| --- | --- |
| 油门、刹车 | W、S 或 ↑、↓ |
| 转向 | A、D 或 ←、→ |
| 漂移 | 转向时按住 Shift，出现火花后松开小喷 |
| 氮气 | 能量满时按空格，青色箭头可加速并补能 |
| 回正 | R，损失速度，里程不变 |
| 暂停、音效 | Esc 或 P、M |

触屏默认自动油门。左手控制方向，右手刹车、漂移和喷射。可同时按住方向和漂移。赛车沿封闭赛道行驶，提供自动跟弯辅助。转向控制走线，弯道速度过高会向外滑，碰护栏会减速。比赛道路经过调整，和现实道路的走向及宽度有差异。

## 从源码运行

使用 Node.js 22.13+、Git 和支持 WebGL 2 的浏览器。在本目录执行以下命令。若已有平台工作区，也可通过环境变量 CAMPUS_GAMES_ROOT 指向它，或放在同级的 campus-games 目录。

```sh
git clone https://github.com/CampusGames/campus-games.git engine
git -C engine checkout --detach ff7b20d2167e5baa7883ae13e79de50f0ee171af
npm ci --prefix engine
npm test
npm start
```

第一次同步时需联网，地图和光圈对决使用平台锁定的版本。后续构建使用通过校验的缓存。启动后在终端列出的网址后加 `#play/kart/whu` 或 `#play/kart/zgca` 即可直达。改完源码需重启预览。

## 测试与发布

```sh
npm run build
(cd engine && npx playwright install chromium)
npm run test:browser
KART_FULL=1 npm run test:browser
```

默认浏览器测试覆盖两校、断网、选色、倒计时、按键和多点触控、漂移、暂停、重开及返回漫游。KART_FULL=1 会加快动画时钟并验证三圈结算和纪录。已安装 Chrome 时可以设置 KART_CHANNEL=chrome。使用平台已有的 Playwright 即可。

只发布生成的 dist-content/。部署配置、版本清单和回退见 [PUBLISH.md](PUBLISH.md)。原创代码使用 [MIT](LICENSE)，另见 [地图、赛道数据与素材署名](src/modes/kart/CREDITS.md)。

## 维护

- [mode.json](src/modes/kart/mode.json) 声明接口版本、支持的校园和操作指南。
- [circuits.js](src/modes/kart/circuits.js) 将每张地图的控制点转换为等距赛道，按地面调整坡度。新地图需要单独设计赛道、检查净空并补充测试。
- [race.js](src/modes/kart/race.js) 在固定时间步内计算抓地、碰撞、对手选线和冲线时间。
- road.js、vehicle.js 和 scene.js 生成赛道、车辆与镜头。hud.js、sound.js 和 index.js 负责交互和资源释放。
