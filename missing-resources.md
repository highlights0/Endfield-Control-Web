# UI 资源缺口

九份根预制体的结构化 JSON、原始 PPtr、外部文件表、84 张内嵌 PNG 与四份 TMP 字形配置已经收到并导入，无需重复提供。范围为主 UI、角色和工业计划，排除背包、地图、角色战斗技能图标与音频。

## 尚缺的实际数据

1. **外部共享图片及其对象元数据**：MainHud 等面板的图片字段仍指向外部 CAB，现有 84 张 PNG 仅覆盖各面板内嵌纹理。`local/ui-external-dependencies.json` 已按 CAB、目标 path ID 和使用字段列出引用；需要相应 Sprite/Texture2D 数据及 PNG，不能只提供同名图片。
2. **字体图集或网页字体文件**：现有 TMP 配置保留字形度量、字符映射和图集引用，但没有图集像素。动态字体还需要实际字体文件或已经生成的字形图集。
3. **必要的共享外部对象内容**：外部 CAB 与对象编号已有，部分脚本、材质、图片及子控件内容尚未展开。应沿实际 PPtr 补齐依赖，不能按外部引用数量统计“缺少子预制体”。

已有明文资产可按原路径放入 `local/ui-assets/`。新增共享对象导出应保留所在 SerializedFile 的 CAB 名、原始 path ID、externals 和图片对应关系，便于按身份连接。仅提供文件名、切片 JSON 或字体度量无法恢复像素。

## 根预制体路径对照（已提供）

路径相对 `Assets/Beyond/DynamicAssets/Gameplay/UI/`：

| 页面 | 通用预制体 |
|---|---|
| 主界面 | `Prefabs/MainHud/MainHudPanel.prefab` |
| 快捷菜单 | `Prefabs/MainHud/QuickMenuPanel.prefab` |
| 角色总览 | `Prefabs/CharInfo/CharInfoPanel.prefab` |
| 角色升级 | `Prefabs/CharInfo/CharUpgradePanel.prefab` |
| 角色武器 | `Prefabs/CharInfo/CharInfoWeaponPanel.prefab` |
| 角色装备 | `Prefabs/CharInfo/CharInfoEquipPanel.prefab` |
| 角色潜能 | `Prefabs/CharInfo/CharInfoPotentialPanel.prefab` |
| 角色档案 | `Prefabs/CharInfo/CharInfoProfilePanel.prefab` |
| 工业计划 | `Prefabs/FacTech/FacTechTreePanel.prefab` |

更细的已知资产路径见 [required-assets.json](required-assets.json)，导入和渲染边界见 [resources.md](resources.md)。
