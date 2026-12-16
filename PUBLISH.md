# 卡丁竞速 v1.0.0 发布说明

## 独立站

公开源码仓库建议命名为 mode-kart。根目录保留 package.json、creator.mjs、LICENSE、src、tests、说明文档和 .github 工作流。依赖由固定版本的平台管理。不要提交 engine、node_modules、构建产物或本机覆盖包。

| 组件 | 已验证的版本 |
| --- | --- |
| 平台 CAMPUS_GAMES_REF | ff7b20d2167e5baa7883ae13e79de50f0ee171af |
| 社区清单 | c1079972333dd60530fb09cf206023011ba94d56 |
| 两校与原有玩法 | map-whu 1.0.0、map-zgca 1.1.0、mode-royale 1.0.0 |
| 新玩法 | mode-kart 1.0.0，接口 v1 |

在仓库变量中设置上表中的 CAMPUS_GAMES_REF。将 GitHub Pages 的发布来源设为 GitHub Actions。在 main 分支手动运行 Publish work。工作流会校验平台提交格式、安装依赖、测试并打包，离线检查六种组合后才发布 dist-content/。仓库的 Pages 域名可以包含子路径。

其他静态服务器可直接使用 npm run build 的 dist-content/ 目录，以 index.html 为入口。保留 assets、licenses、版本及兼容性清单。campus-games.html 可单独离线使用。不要把开发收件箱部署到静态站。

## 并入平台主站

1. 审核独立源码和素材来源，在 CampusGames/mode-kart 发布对应的 v1.0.0 标签。发布时核对源码目录 SHA-256 与候选清单一致。
2. 在平台根目录执行以下命令，示例假定平台与 campus-games-content 同级。清单文件名已存在时请复用经过核对的文件，或换用新文件名重新生成。

```sh
works=../campus-games-content
npm run content:lock -- "$works/community/kart-v1.lock.json" "$works/map-whu" "$works/map-zgca" "$works/mode-royale" "$works/mode-kart"
npm run content:build -- "$works/community/kart-v1.lock.json"
npm run test:combinations
```

3. 对照现有 official.lock.json 复核差异，若其他作品已更新则重新生成候选清单，保留已批准的更新。经审核后在 community 仓库提交正式清单，再把平台的 CAMPUS_CONTENT_REF 指向其完整提交号并重新发布。同步更新 official.ref 后新检出的开发环境才会默认含有卡丁竞速。
4. 若需回退，恢复此前通过测试的清单提交号并重新部署。独立站可直接恢复上一版已验证的静态目录。
