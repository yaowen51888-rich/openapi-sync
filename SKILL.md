---
name: openapi-sync
description: Sync project API endpoints to Apifox, Postman and other platforms. Use when user wants to import/sync API docs, says "把接口导入 Apifox", "同步接口文档", "update API docs", or mentions syncing endpoints to any API management tool.
---

# API 文档同步

将项目中的接口定义同步到 Apifox 等 API 管理平台。支持任意语言/框架——AI 直接读源码理解接口，不依赖任何解析器。

## 执行流程

```
Step 0: 检查配置（Token）
Step 1: 列出并选择空间（Team）
Step 2: 列出并选择项目（Project）
Step 3: 检测项目框架 → 获取/生成 OpenAPI JSON → 预览接口清单 → 用户确认
Step 4: 执行导入 → 反馈结果
```

**核心原则：每个关键节点与用户交互确认，不静默执行。**

---

## Step 0：检查配置

读取 `~/.openapi-sync/config.json`，检查目标平台 Token。

**未配置时引导用户：**

> 🔑 需要配置 Apifox 访问令牌。
> 获取方式：Apifox → 右上角头像 → 账号设置 → 个人访问令牌 → 新建
>
> 请提供令牌，我将执行：
> ```
> node scripts/config.js init --token <token>
> ```
> 如果知道默认空间，也可以一并提供 Team ID：
> ```
> node scripts/config.js init --token <token> --team-id <teamId>
> ```

**Token 失效（API 返回 401）时：**
> ⚠️ Token 已失效。请提供新令牌：
> ```
> node scripts/config.js token --token <new-token>
> ```

---

## Step 1：选择空间（Team）

Apifox 用户同时拥有**个人空间**和多个**团队空间**，不同空间下的项目相互独立。导入前必须先确定空间。

**列出用户所属空间：**
```bash
node scripts/list-teams.js
```

输出示例：
```json
[
  { "id": "0", "name": "个人空间", "type": "personal" },
  { "id": "12345", "name": "研发团队", "type": "team" }
]
```

**向用户展示空间列表，让用户选择。**

- 若用户已在 `config init` 中设置默认 `--team-id`，可跳过此步骤。
- 若 `.openapi-sync.json` 的 `targets` 中已指定 `teamId`，也可跳过。

---

## Step 2：选择项目（Project）

在已选空间下列出项目：
```bash
node scripts/list-projects.js --team-id <teamId>
```

向用户展示项目列表，让用户选择目标项目。

---

## Step 3：获取 OpenAPI 并预览

### 3a. 检测项目框架

按 [detect-framework](prompts/detect-framework.md) 指导识别项目类型，确定数据获取策略：

1. **有运行中的服务？** → 直接获取 OpenAPI 端点（最优）
2. **有本地 OpenAPI 文件？** → 直接使用
3. **都没有？** → AI 读源码生成 OpenAPI JSON

向用户说明检测结果，确认数据获取方式。

### 3b. 获取/生成 OpenAPI JSON

- 运行中端点：CLI 内部用 http/https 获取
- 本地文件：直接使用
- 源码生成：按 [parse-source-code](prompts/parse-source-code.md) 指导，AI 阅读项目源码生成标准 OpenAPI JSON

### 3c. 预览并确认（必须交互）

展示接口清单让用户确认：

> 📋 以下 **N 个接口** 将被导入：
>
> | 方法 | 路径 | 说明 |
> |------|------|------|
> | GET | /api/users | 获取用户列表 |
> | POST | /api/users | 创建用户 |
>
> **目标**：Apifox 项目「XXX」文件夹「YYY」
> **模式**：合并（不覆盖已有）
>
> 确认导入？

**只有用户明确确认后才执行导入。**

如需按模块过滤，只展示匹配前缀的接口。

---

## Step 4：执行导入

```bash
node scripts/import-api.js \
  --file <openapi-json-path> \
  --team-id <teamId> \
  --project <projectId> \
  [--folder <folderName>] \
  [--dry-run]
```

### 查找目标文件夹

```bash
node scripts/find-folder.js --project <projectId> --folder "<folderName>"
```

未找到时提示用户提供文件夹 ID 或导入到根目录。

### 成功反馈

> ✅ 已导入 **N 个接口** 到 Apifox「项目名」的「文件夹」
> - 新建接口：N
> - 更新模型：N

### 失败处理

| 场景 | 处理方式 |
|------|---------|
| 401 | 回到 Step 0 重新配置 Token |
| 缺少 teamId | 回到 Step 1 选择空间 |
| 源码解析无结果 | 提示启动服务获取 OpenAPI 端点 |
| 文件夹未找到 | 导入根目录或提示用户提供 ID |

---

## 项目级配置（.openapi-sync.json）

项目根目录可放置此文件，自动读取省去传参：

```json
{
  "source": {
    "type": "swagger-url",
    "url": "http://localhost:8080/v2/api-docs"
  },
  "modules": {
    "sys": { "prefix": "/system" },
    "biz": { "prefix": "/business" }
  },
  "targets": [
    {
      "platform": "apifox",
      "teamId": "12345",
      "projectId": "1234567",
      "folder": "system"
    }
  ]
}
```
