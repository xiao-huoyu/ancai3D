# ancai3D 原创说明

《雪落安财》以安徽财经大学龙湖东校区为场景。本项目原作者及相应权利人仅就依法享有权利的原创部分作出声明。项目使用了 AI 辅助开发，也采用了公开地图数据、第三方工具和已有素材。

## 项目中完成的创作

- **校园与建筑**　根据校园空间关系，编写校门、图书馆和教学楼的几何生成逻辑，组织明湖岸线、日月桥、台阶和植被。可从 [校园场景](src/world/campus.ts)、[图书馆](src/world/library.ts) 和 [明湖](src/world/minghu.ts) 查看具体实现。
- **光影与天气**　围绕同一校园组织日景、夜景和雪景，调整不同材质的明暗、积雪覆盖及水面反射。可查看 [光照](src/world/daylight.ts)、[天气切换](src/world/weather.ts) 和 [着色器](src/shaders/)。
- **漫游与交互**　设计地点选择、自动漫游路线、环看和飞行视角，编写地面碰撞、人物步态与单车骑行动作的衔接逻辑。可查看 [导览控制](src/engine/tour.ts)、[骑行控制](src/riders/) 和 [交互界面](src/ui/hud.ts)。

这些说明记录本项目的具体实现。校园原貌、现实建筑本身、地理事实、通用技术和他人的作品不在本项目的原创主张之内。

## 地图与数据获取

地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。OpenStreetMap 数据及本项目基于它形成的衍生数据库按照 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供，允许遵守该许可的商业和非商业使用。项目原创内容的非商业条款不限制这些数据库。

可从仓库的 [data 目录](data/) 免费下载机器可读的地理数据，包括 [校园范围内的 OSM 摘录](data/osm-inside-summary.json) 和 [校园地点与建筑对应表](data/campus-mvp-data.json)。[坐标转换与要素整理](src/data/survey.ts) 和 [校园数据打包程序](scripts/campus-pack.mjs) 展示了原始记录如何进入浏览器场景。公开使用时，请按 ODbL 保留来源与许可说明，并按适用条件提供衍生数据库或完整的变更信息。

## 模型、动作和第三方代码

| 材料 | 来源与使用条件 |
| --- | --- |
| 旧版人物与动画 | Quaternius 的原始模型和动画采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。原始资源、裁剪与冬装改动见 [人物素材说明](public/assets/characters/LICENSE.txt)。 |
| 四套骑行人物及自行车 | 模型由项目方提供。单车原始基模的生成器信息标有「CC0 Source」，项目许可不限制原基模的既有使用权。骨骼、蒙皮和动作针对本项目制作。步行、跑步、摆臂和跳跃参考 [CMU Graphics Lab 动作捕捉数据库](https://mocap.cs.cmu.edu/)。原始动作数据按该库的使用条件提供，详见 [模型与动作来源](public/assets/riders/LICENSE.txt)。 |
| 渲染与图标 | Three.js 采用 MIT 许可。Lucide 采用 ISC 许可，其中源自 Feather 的图标保留 MIT 许可。许可文本见 [第三方声明](public/THIRD_PARTY.txt)。 |

校名、标识、单车品牌和其他商标的相关权利归各自权利人。本项目为非官方示意导览，无意表示学校或任何品牌参与、授权或背书。

## 展示与分享

请遵守 [非商业使用许可](LICENSE)。公开展示或分享时，请标明项目名称 ancai3D、原仓库链接及许可条件，改编版本还应概述改动。第三方材料须另行遵守其适用条件。仓库的公开记录可供核对作品内容和版本，不代表已完成著作权登记。
