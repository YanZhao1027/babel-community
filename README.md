# Babel Community

Babel 是可协作编辑的公共知识 DAG：以稳定节点 ID 和先修关系组织知识。学习者可把多个主题下载到自己的学习工具中，记录个人学习痕迹；这些痕迹不进入公共仓库。

## 首批主题（Preview）

| 主题 | 节点 | 知识源 | 可导入快照 |
|---|---:|---|---|
| 操作系统 · 知识星图 | 10 | [Markdown 树](frameworks/operating-systems/) | [JSON](snapshots/operating-systems.json) |
| SCUT · 数据结构与算法 | 28 | [Markdown 树](frameworks/scut-data-structures-algorithms/) | [JSON](snapshots/scut-data-structures-algorithms.json) |

机器可读入口：[catalog.json](catalog.json)。每个快照包含独立的框架 ID、先修边、正文、来源和 SHA-256 内容 revision，可离线导入。当前为未签名预览渠道，不代表课程官方授权或经教师审核的教材。SCUT 主题依据公开课程线索独立编写，并非原课件、试卷或他人笔记。

## 编辑与发布

- 修改 `frameworks/<id>/framework.json` 和 `nodes/<node-id>.md`，每个节点独立审阅。
- 使用 Node.js 24 执行 `node scripts/build-catalog.mjs`，生成 catalog 与快照；执行 `node --test` 和 `node scripts/build-catalog.mjs --check`。
- 通过分支和 Pull Request 提交，人工审核知识内容及来源。Git commit DAG 是内容演进历史，知识 DAG 是先修关系，两者不同。
- 不提交个人学习数据、令牌、私有笔记或未经授权的第三方材料。贡献细则见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 兼容性与信任

预览目录由 GitHub HTTPS 提供，客户端必须校验快照 revision 和目录条目匹配。内容哈希能检出损坏和版本错配，但不能替代发布者签名。签名 Release、可信公钥、正式审核与回滚策略尚未启用。个人 dump/load 与设备同步由学习应用另行处理。

本仓库只包含公共知识内容与独立的目录构建、检查工具；不包含比赛项目的应用代码。
