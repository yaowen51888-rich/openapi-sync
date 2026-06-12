# 检测项目框架

根据项目根目录的标识文件判断语言和框架，确定 OpenAPI 数据获取策略。

## 检测规则

| 标识文件 | 语言 | 框架 | OpenAPI 端点（如果服务在运行） |
|----------|------|------|-------------------------------|
| `pom.xml` / `build.gradle` | Java | Spring Boot | `http://localhost:8080/v2/api-docs` |
| `requirements.txt` 含 `fastapi` | Python | FastAPI | `http://localhost:8000/openapi.json` |
| `requirements.txt` 含 `flask` | Python | Flask | — |
| `package.json` 含 `@nestjs/core` | TypeScript | NestJS | `http://localhost:3000/api-json` |
| `package.json` 含 `express` | JavaScript | Express | `http://localhost:3000/api-docs` |
| `go.mod` | Go | Gin/Echo/Fiber | `http://localhost:8080/swagger/doc.json` |
| `.csproj` / `.sln` | C# | ASP.NET Core | `http://localhost:5000/swagger/v1/swagger.json` |

## 数据获取优先级

1. **检查项目级配置**：读取 `.openapi-sync.json` 中的 `source.url`
2. **尝试 OpenAPI 端点**：用 curl 快速探测上表中的 URL（超时 5 秒）
3. **查找本地文件**：检查项目目录下是否有 `openapi.json`、`swagger.json` 等
4. **回退源码解析**：告诉用户需要从源码生成，进入 parse-source-code 流程

## 输出

向用户报告：
- 检测到的语言和框架
- 数据获取方式（端点/文件/源码）
- 如果有 OpenAPI 端点，确认是否可用
