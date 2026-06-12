# openapi-sync

将 OpenAPI/Swagger 文档自动同步到 Apifox、Postman 等 API 管理平台。

自动检测项目类型（Java / Python / Node.js / Go），自动选择最佳数据获取方式（运行中的 OpenAPI 端点 → 源码解析回退）。配置一次密钥，之后一条命令或一句话即可完成接口同步。

可作为 **独立 CLI 工具** 或 **Claude Code Skill** 使用。

## 特性

- 🔍 **自动检测**：识别 Spring Boot、FastAPI、Flask、NestJS、Express、Gin 等框架
- 🔄 **智能回退**：优先从运行中的服务获取 OpenAPI，不可用时回退源码解析
- 🎯 **多目标平台**：Apifox（已实现）、Postman（可扩展）
- 🛠 **双重使用**：CLI 命令行 + Claude Code Skill 自然语言
- 🔌 **可扩展**：清晰的插件架构，可添加新的语言解析器和目标平台
- 📦 **零依赖**：纯 Node.js 标准库实现
- 🖥 **跨平台**：Windows / Linux / macOS

## 快速开始

### 1. 安装

```bash
git clone https://github.com/yourname/openapi-sync.git
cd openapi-sync
```

### 2. 配置密钥（一次性）

```bash
# 配置 Apifox 访问令牌（不提供 team-id 时，后续可通过 list teams 选择空间）
node bin/cli.js config init --token <your-token>

# 或一次性配置默认空间
node bin/cli.js config init --token <your-token> --team-id <your-team-id>
```

> 获取 Apifox Token：Apifox → 右上角头像 → 账号设置 → 个人访问令牌 → 新建令牌

### 3. 选择空间（Team）

```bash
# 列出个人空间和所属团队空间
node bin/cli.js list teams

# 输出示例：
# 0       个人空间 (personal)
# 12345   研发团队 (team)
```

### 4. 同步接口

```bash
# 自动检测项目类型并导入（最简单的方式，需项目可访问 OpenAPI 端点或有本地文件）
node bin/cli.js import --team-id 12345 --project 1234567 --dry-run

# 指定 OpenAPI URL 导入
node bin/cli.js import --url http://localhost:8080/v2/api-docs --team-id 12345 --project 1234567 --dry-run

# 确认后正式导入
node bin/cli.js import --url http://localhost:8080/v2/api-docs --team-id 12345 --project 1234567
```

就这么简单。工具会自动检测你的项目是 Spring Boot、FastAPI 还是其他框架，自动选择最佳方式获取接口定义。

## CLI 命令参考

### `import` — 导入接口

```bash
node bin/cli.js import [options]
```

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--source` | 数据源：`auto` \| `swagger-url` \| `local-file` \| `spring-boot` \| `python-fastapi` \| ... | `auto` |
| `--target` | 目标平台：`apifox` | `apifox` |
| `--team-id` | 目标空间/团队 ID | 全局/项目配置中的默认值 |
| `--project` | 目标项目 ID | — |
| `--url` | OpenAPI 地址（跳过自动检测） | — |
| `--file` | 本地 OpenAPI 文件 | — |
| `--project-dir` | 项目根目录 | `.` |
| `--module` | 路径前缀过滤（可省略前导 `/`） | — |
| `--folder` | 目标文件夹（名称或 ID） | 根目录 |
| `--overwrite` | 覆盖已有接口 | 合并模式 |
| `--dry-run` | 预览模式 | — |

### `detect` — 检测项目类型

```bash
node bin/cli.js detect [--project-dir <dir>]
```

输出：语言、框架、推荐数据源、OpenAPI 端点地址。

### `list` — 列出资源

```bash
# 列出 Apifox 空间/团队
node bin/cli.js list teams --target apifox

# 列出指定空间下的 Apifox 项目
node bin/cli.js list projects --target apifox --team-id <team-id>

# 列出接口端点
node bin/cli.js list endpoints [--module <prefix>]
```

### `config` — 管理配置

```bash
# 初始化配置（team-id 可选）
node bin/cli.js config init --token <t> [--team-id <id>]

# 更新 Token
node bin/cli.js config token --target apifox --token <new-token>
```

## 支持的语言和框架

| 语言 | 框架 | 检测方式 | OpenAPI 端点 | 源码解析 |
|------|------|----------|-------------|---------|
| Java | Spring Boot | pom.xml / build.gradle | `/v2/api-docs` | ✅ @RestController |
| Python | FastAPI | requirements.txt | `/openapi.json` | ✅ @app.get/post |
| Python | Flask | requirements.txt | — | ✅ @app.route |
| TypeScript | NestJS | package.json (@nestjs/core) | `/api-json` | ✅ @Controller/@Get |
| Go | Gin + swag | go.mod + @Router 注释 | `/swagger/doc.json` | ✅ swag 注释 |
| C# | ASP.NET Core | .csproj / .sln | `/swagger/v1/swagger.json` | ✅ [HttpGet]/[Route] |
| JavaScript | Express | package.json | `/api-docs` | — |

未列出的框架可通过 `--url` 或 `--file` 手动指定 OpenAPI 文档。

## 项目级配置（.openapi-sync.json）

在项目根目录创建此文件，CLI 和 Skill 自动读取，省去每次传参：

```json
{
  "source": {
    "type": "swagger-url",
    "url": "http://localhost:8080/v2/api-docs",
    "fallback": {
      "type": "spring-boot",
      "scanDirs": ["src/main/java"]
    }
  },
  "modules": {
    "sys": { "dir": "system-module", "prefix": "/system" },
    "biz": { "dir": "business-module", "prefix": "/business" }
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

## Claude Code Skill 使用

将 `SKILL.md` 放入项目的 `.claude/skills/openapi-sync/` 目录，然后用自然语言触发：

> "把系统管理接口同步到 Apifox"
> "将接口文档导入 Apifox"
> "更新 API 文档"

Skill 会自动：选择空间 → 选择项目 → 检测项目 → 获取接口 → 预览确认 → 执行导入。

## 架构

```
自动检测 (detect.js)
     ↓
数据源 (Sources) → 过滤器 (Filters) → 目标平台 (Targets)
     ↓                   ↓                    ↓
 swagger-url      path-prefix          apifox
 local-file                             postman (planned)
 spring-boot
 python-fastapi
 python-flask
```

### 扩展新语言解析器

在 `src/sources/` 下创建文件，导出异步函数：

```javascript
// src/sources/my-framework.js
module.exports = async function parse(config) {
  // config.projectDir — 项目根目录
  // 返回 OpenAPI JSON（2.0 或 3.0 均可）
  return { swagger: '2.0', paths: {...}, ... };
  // 或 return { openapi: '3.0.3', paths: {...}, ... };
};
```

在 `src/sources/index.js` 注册，在 `src/detect.js` 添加检测规则。

### 扩展新目标平台

在 `src/targets/` 下创建文件：

```javascript
module.exports = {
  async importOpenAPI(openapi, config) {
    // 返回 { success: boolean, counters?: object, message?: string }
  },
  async listProjects(config) { /* 可选 */ },
  async findFolder(config) { /* 可选 */ },
};
```

## License

MIT
