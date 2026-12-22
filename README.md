# TripTrace 旅迹

**世界很大，记忆有光。**

Every journey lights up your world.

TripTrace 是一个交互式 3D 旅行相册。把旅行照片拖进浏览器，旅迹会在本机读取拍摄时间和 GPS 坐标，把照片放回你曾到过的地方。从地球放大到一条街，点开一张照片，或沿着时间轴重走那一天。

当前为第一阶段视觉原型，支持桌面和移动浏览器。无需登录，照片和草稿保存在当前浏览器。云端同步、账号和公开分享链接尚未实现。

[快速启动](#本地实时预览) · [记录旅行](#用自己的照片) · [数据与隐私](#联网与隐私) · [技术实现](#实现与地理数据) · [照片署名](#照片署名)

## 从广州开始

启动后点击 **探索广州示例**。先点广州的照片叠图，再打开沙面岛的 6 张照片。想看完整行程时，点 **选择旅行路线**，选择 **广州一日漫游**。

| 09:00 · 沙面岛 | 11:00 · 陈家祠 | 15:00 · 越秀公园 | 19:30 · 广州塔 |
| --- | --- | --- | --- |
| ![沙面岛](photos/Guangzhou_Shamian_2012.11.15_10-02-58.jpg) | ![陈家祠](photos/Guangzhou_Chen_Clan_Ancestral_Hall.jpg) | ![五羊石像](photos/Five_Rams_Statue.jpg) | ![广州塔夜景](photos/Canton_Tower_at_night_Guangzhou_2024_dllu.jpg) |

示例共 4 站、9 张照片。到访时间为演示编排，图片来自 Wikimedia Commons，作者及许可见[照片署名](#照片署名)。

## 体验亮点

- **一颗地球，所有足迹**　缩小时按地区汇总打卡次数、路线数和照片数。放大后，同一位置的多次到访都能分别回看。
- **一次到访，一组照片**　每条路线最多 100 张照片，每次到访最多 6 张。缺失定位时，可以按路线标题中的城市搜索街道或地标，也可以在地图上手动选点。
- **两种回看方式**　默认自由浏览全部地点，选中路线后再显示时间轴和连线。按拍摄时间推算的连线和规划出的公路仅供回顾，不用于导航。
- **云海与星夜**　WebGL 2 和 GLSL 绘制地球、云层、海面与随风摆动的花草。切换主题保留当前视角，设置中可开启低画质或减少动态效果。

## 本地实时预览

在 Mac 上双击项目里的 `TripTrace.command`，会打开 Chrome 并访问 [本机预览](http://127.0.0.1:8080/)。保持终端窗口打开。重复双击会复用同一项目的服务。按 Control+C 可停止预览，再次双击即可重启。

开发时用编辑器打开包含 `package.json` 的 triptrace 目录。需 Node.js 18 或以上，无第三方依赖。在终端也可以运行以下命令。

```sh
npm run dev
```

启动后访问 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。无需安装 npm 依赖或配置地图密钥即可浏览示例。

- 编辑 src、geo 和 photos 内的网页、数据和图片后，预览会自动更新。只改 CSS 时直接更新样式。更改脚本、模板或数据会刷新页面，视角可能重置。编辑照片期间会等到对话框关闭，临时旅行未能写入本地数据库时会暂停整页自动刷新。修改构建工具或预览服务本身后，请重启服务。
- 只监听 127.0.0.1，不向局域网开放。请固定使用同一个浏览器和上方地址。不同域名、端口或本地文件各有独立的浏览器存储。
- 本地版自动请求当前区域的 OpenFreeMap 瓦片，输入地点时会向 Photon 查询候选。断网时回退到内置地图和本地候选。照片留在本机。查询附近地址、驾车路线仍需主动确认。

## 版本管理和构建

使用 triptrace 作为 Git 仓库根目录。源码、示例图片、地理数据、测试与构建脚本保存在仓库中。dist、开发者本地设置、密钥文件、临时预览页和依赖目录均由 .gitignore 排除。photos 只存示例资源，切勿放入私人照片。用户从网页导入的照片存放在浏览器中。

运行 `npm test` 验证构建、坐标、地址筛选、文件变更和刷新保护。运行 `npm run build` 生成可独立托管的 dist 目录。生产构建不包含开发服务器或自动刷新脚本。将源码推送到 GitHub 与将网页上线是两项独立操作。

## 从地球到旅行

1. 首页轻点地球、滚轮放大或双指张开，沿地球表面进入局部地图。拖动旋转或平移。缩小回到地球，继续缩小回到首页。也可以用准星复位。
2. 远处按省级或同级行政区聚合照片，叠图锚定在该地区的一处打卡坐标。继续放大，叠图拆成各次打卡的照片。使用「市」「区县」「街道」快捷调整比例，联网后可查看道路、建筑和地名。它们表示缩放尺度，不表示划定行政区边界。示例与个人足迹分开展示。
3. 地区叠图汇总所有路线的打卡次数、路线数和照片数，一次到访的多张照片计一次打卡。点叠图展开该地区的所有记录，点地点直接浏览照片。点「选择旅行路线」或照片卡片的「查看路线」才进入单条路线，点「全部足迹」可退出筛选。同位置照片叠放，点开可选具体照片。时间轴按到访记录展示，重复到访会保留。
4. 点照片或日期切换记忆，点大图放大。左右方向键换站，Home 复位，Esc 逐级返回。设置中有低画质、减少动态效果、自动旋转或轨迹开关。声音默认关，Web Audio 合成提示音。
5. 「广州一日漫游」依次经过沙面岛、陈家祠、越秀公园和广州塔。时间与站点为演示编排，坐标为代表位置，不声称是照片原始 EXIF。金色公路参考线由 OSRM 根据四个点规划，里程约 20.4 公里，离线可看。

## 用自己的照片

- 「记录我的旅程」填写打卡路线名称，导入最多 100 张 JPEG、PNG 或 WebP。另建路线需使用新名称。全角、英文大小写及空格差异按同名处理。每条路线有独立 ID，可以重复走同一段路，也可以跨路线使用同一张照片。
- JPEG 在本机读取常见 EXIF 拍摄时间和 GPS。时间按原始相机本地时间排序，跨时区照片请手动校正。没有坐标的照片保留在时间轴中。只有同时具备时间和位置的记录才参与自动连线。未支持 HEIC 和图像内容识别。

### 地点相册

- 「同一地点上传」可一次选择 1 至 6 张照片，共用一个地点，默认使用首个有效 GPS。可在照片行调整地址。「同地点加图」可补充照片。每条路线最多 100 张。
- 点缩略图切换照片。点时间栏可选日期、编辑时分秒，点「确定」应用到当前照片，也可以清除时间。多图时，点缩略图右上角的 × 只删除这一张。点地址栏右侧的 × 并确认，将删除整次到访的信息和照片，设备原图不受影响。不同拍摄日期分别记录，日期不明的照片留在选中的相册。普通上传保存时会合并同一天、同坐标、名称和地址相符的连续记录。更换地点后再次返回会保留为另一站。
- 广州示例共 4 站 9 张，沙面岛含 6 张。点缩略图或左右滑动照片可在原地换图，放大后可用左右箭头。卡片底部的上一站、下一站用于移动地图。

### 补充或修正拍摄地址

1. 标题写「广州一日游」，在照片旁输入「北京路」。下拉列表只显示与广州和关键词相符的候选。「不限城市」可解除当前筛选。输入了明确城市的地址优先采用该城市。标题包含多个识别到的城市时保持中立。
2. 点击候选，或用上下方向键选中后按 Enter，自动填写地点、地址和经纬度。已确认位置仅在重新选择后更新。「撤销」放弃尚未确认的修改。参考点只代表地名或街道的大致位置，可用「地图微调」校准，「更多」可改地点名、手填坐标或清除位置。内置广州北京路步行街代表点来自 [Wikimedia Commons 的北京路地理标注](https://commons.wikimedia.org/wiki/Category:Beijing_Road,_Guangzhou)。
3. 点「点亮世界」才会保存。「我的旅行」中点照片加号可修改记录、追加照片或给旧照片补点。浏览器 IndexedDB 保存最长边 1440 像素的 JPEG 副本、路线、拍摄时间和位置。记录只在当前浏览器、当前来源中可用。请保留原图，切换域名、移动本地文件、清空浏览器数据或隐私模式可能使记录不可用。


### 国内地点检索

本地预览默认结合内置数据、以前确认的旅行地址、已浏览的街道图标注和 Photon。按城市与名称过滤，结果不匹配时会带城市名重试。支持「在高德核对」跳转及粘贴带明确坐标的高德标记长链接，无法从短链接或纯地点 ID 推断坐标。链接在浏览器内解析，不提交给搜索接口。用于大陆高德 GCJ-02 坐标的近似换算仅供原型评审。需要更精确的落点时，可用「地图微调」。

可选的 [高德 Web 服务地点搜索](https://lbs.amap.com/api/webservice/guide/api-advanced/newpoisearch) 通过本机服务端调用。开发者需要自己的 Web 服务类型 Key，在项目根目录的 `.env.local` 中配置 `AMAP_WEB_SERVICE_KEY` 后重启本地服务，刷新页面。密钥只在本机服务端使用。浏览器提示「高德地图与 Photon」代表已配置，高德真实返回的地点标注「高德地图」。未配置、配额用完或请求失败时，其他来源仍可使用。高德只接收查询词和所在城市。仅部署静态文件时不具备此代理，线上需另配后端。不要将真实 Key 提交到 GitHub 或发在对话中。

[荔湾区融媒体中心的敬梓里地址](https://static.nfnews.com/content/202606/04/c12495390.html?enterColumnId=25502)区分一期与二期。选择任一期地址即可直接填入照片，内置的两个地址共用中山七路一带的街区参考点，不能精确到门牌。如需调整落点，可主动点击「地图微调」。其他广州参考点取自维基百科地标条目的公开地理标注与地图公开地点信息。用于原型核对，正式上线前需核实授权与坐标系统。

### 联网与隐私

- 本地预览默认联网。输入至少两个字符并暂停约 420 毫秒后，查询词和识别出的城市中心坐标会发给 [Photon](https://photon.komoot.io/)。完整路线标题、照片和文件名不参与查询。打开街道地图会请求 OpenFreeMap 的当前区域瓦片。对已有坐标的照片主动查询附近地址时，确认后发送该点经纬度，仅供比对，不改坐标。照片始终在本机处理。断网时可以选择本地地名、手动选点或填经纬度。
- 个人路线默认离线按拍摄时间连线。点右上角「时间连线 ⇄ 公路」确认后向 OSRM 发送按时间排序的经纬度，返回驾车规划参考线，成功后在本机保留。公共服务可能受网络、点数、距离、跨海或道路可达性限制。两种连线都不能证明当时走了哪条路，不提供实时导航。
- 「街道地图」按可视区域向 OpenFreeMap 请求矢量瓦片，地图服务能获知所浏览区域。地图请求不发送照片、标题或拍摄时间。在线调用失败会回到离线地图或保留时间连线。本版无登录、云存储、真实公开发布与分享。

## 实现与地理数据

src/camera.js 以 WGS84 经纬度和统一镜头衔接球面与局部地图。WebGL 2 和 GLSL 解析球面求交、渲染天空海洋和前景网格。云雾和散射使用程序噪声及多层视差近似，光点用同一旋转矩阵投影。地球材质与山色为美术化处理。地图使用 Canvas 2D 和 SVG 绘制，自定义昼夜配色、标记、流光与镜头。这样能保持照片与地理位置一致，并独立控制各级地图的标注密度。未引入 Google Maps SDK。无 WebGL 2 时使用简化的 CPU 球面，仍可放大查看地图。

- src/atlas.js 与 geo/ 使用 [Natural Earth](https://www.naturalearthdata.com/) 的 1:10m 海陆轮廓、湖泊、一级行政区、河流、道路、城市及 SR_LR 晕渲地形。数据按显示尺度简化。球面放大到局部范围后，以切平面近似并按当地纬度修正比例。离线公路只含中国及周边部分主路。小岛、近海或边界附近可能缺省或误分组。无法归入行政区时按坐标保留。离线图不具备街巷精度。
- src/locations.js 处理地名检索、地址解析、附近地址与缩放层级，src/picker.js 管理选点及确认。geo/names.json 从 [GeoNames 中国地名库](https://download.geonames.org/export/dump/CN.zip) 提取中文别名、层级和代表坐标，合并去重并压缩，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。覆盖部分市、区县、街道和乡镇，非完整门牌库。要更新索引，在项目目录运行 `python3 geo/names.py /path/to/CN.zip`，再重新构建。
- src/cartography.js 绘制地形，src/map.js 管理摄像机、地区聚合、路线和时间轴。src/streets.js 根据 Web Mercator 坐标解码及绘制 [OpenFreeMap](https://openfreemap.org/) 的 [OpenMapTiles](https://openmaptiles.org/) 矢量图层。道路规划使用 [OSRM](https://project-osrm.org/)。街道与公路参考线含 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 数据。示例规划输入依次为 113.23943,23.10976 / 113.2405,23.129758 / 113.2575,23.1407 / 113.319147,23.1092。
- src/collection.js 负责本地照片与草稿。src/trips.js 配置示例和主题。src/sky.js、meadow.js、render.js、effects.js 负责三维画面和动画。src/app.js 协调交互、音效和渲染。页面隐藏时暂停绘制，按设备及帧耗时调整分辨率。
- 本版供原型评审。面向中国大陆发布前仍需核验地图来源与授权、坐标转换、审图与备案、地理数据处理和国内网络可用性。公共演示服务不作为生产后端。

## 构建与回归

用 Node.js 18 或以上版本执行，无需 npm install。

```sh
npm test
node qa/smoke.mjs
```

第一条重建 `dist/index.html` 并检查 EXIF、坐标投影、区域识别、地点检索、照片聚合、实时预览和密钥隔离。第二条生成 `preview.html`，用 Chrome 打开，查看 1380 × 825 与 390 × 844 两个视口的 QA 行。使用独立测试数据库，测试图来自内置示例。桌面视口会联网请求广州示例街道瓦片。两端均模拟断网回退。这些检查不能替代手机真机测试。

geo 目录已含处理后的数据。仅在更新地理底图时需要 geo/prepare.py。其参数为包含 Natural Earth 原始 ZIP 的目录以及 OSRM 完整 GeoJSON 路线响应文件路径。图层名见脚本末尾，地形晕渲单独使用 4096 × 2048 的 geo/relief.jpg。

## 照片署名

示例照片由 Wikimedia Commons 提供。打包的是原站 960 像素缩略图，页面按容器裁切显示。各图分别遵循原许可。

- [沙面岛](https://commons.wikimedia.org/wiki/File:Guangzhou_Shamian_2012.11.15_10-02-58.jpg) · Zhangzhugang · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [陈家祠](https://commons.wikimedia.org/wiki/File:Guangzhou_Chen_Clan_Ancestral_Hall.jpg) · 钉钉 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [越秀公园五羊石像](https://commons.wikimedia.org/wiki/File:Five_Rams_Statue.jpg) · Chinatravelsavvy · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [广州塔夜景](https://commons.wikimedia.org/wiki/File:Canton_Tower_at_night_Guangzhou_2024_dllu.jpg) · Daniel Lu (dllu) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [沙面教堂](https://commons.wikimedia.org/wiki/File:Shamian_Church_of_Our_Lady_of_Lourdes_Chapel_20221223-A.jpg) · 善行者无疆 · [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/)
- [沙面公园](https://commons.wikimedia.org/wiki/File:GZ_ShaMian_Park_1.jpg) · ShaMianRen · [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)
- [沙面岛街景](https://commons.wikimedia.org/wiki/File:Guangzhou_Shamian_2012.11.15_09-51-26.jpg) · Zhangzhugang · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [沙面岛街角](https://commons.wikimedia.org/wiki/File:Shamian_Island,_Guangzhou_(5928582517).jpg) · Eduardo M. C. · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- [沙面岛风景](https://commons.wikimedia.org/wiki/File:Guangzhou_Shamian_2012.11.15_10-13-46.jpg) · Zhangzhugang · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
