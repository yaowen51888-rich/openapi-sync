# 从源码生成 OpenAPI JSON

当项目没有运行中的 OpenAPI 端点且没有本地文件时，AI 直接阅读项目源码，理解路由定义，生成标准 OpenAPI JSON。

## 通用原则

1. **先找到路由定义文件**——不同框架路由定义位置不同
2. **提取每个接口的**：HTTP 方法、路径、摘要、参数、请求体、响应
3. **提取数据模型**——DTO/Schema/Model 定义
4. **生成标准 OpenAPI 3.0 JSON**——统一格式，不依赖框架

## 按框架的阅读指南

### Java / Spring Boot

- 找标注 `@RestController` 或 `@Controller` 的类
- 类级别 `@RequestMapping("/prefix")` 定义路径前缀
- 方法级别 `@GetMapping`、`@PostMapping`、`@PutMapping`、`@DeleteMapping` 定义具体路由
- `@Api(tags="xxx")` 定义分组，`@ApiOperation("xxx")` 定义摘要
- `@RequestParam` / `@PathVariable` / `@RequestBody` 定义参数来源
- DTO 类通常在 `dto/`、`model/`、`entity/`、`vo/` 目录下
- 参数描述看 `@ApiModelProperty("xxx")`

### Python / FastAPI

- 路由定义：`@app.get("/path")`、`@router.post("/path")`
- 路径参数用 `{param}` 格式
- 参数来源：`Depends()`、函数参数类型注解
- `tags=["xxx"]` 定义分组，`summary="xxx"` 定义摘要
- 数据模型：Pydantic `BaseModel` 子类，字段用 `Field(description="xxx")`

### Python / Flask

- 路由定义：`@app.route("/path", methods=["GET"])`
- 路径参数用 `<param>` 或 `<type:param>` 格式
- 蓝图（Blueprint）提供分组
- 请求参数从 `request.args`、`request.json`、`request.form` 获取

### TypeScript / NestJS

- `@Controller("prefix")` 定义控制器前缀
- `@Get("path")`、`@Post("path")` 等装饰器定义路由
- `@Param("id")`、`@Query("name")`、`@Body()` 定义参数来源
- `@ApiTags("xxx")` 定义分组，`@ApiOperation({summary: "xxx"})` 定义摘要
- DTO 通常在 `dto/` 目录下，用 `class` + 属性类型注解

### Go (swag 注释)

- 路由定义在注释块中：
  ```go
  // @Summary 创建用户
  // @Tags user
  // @Param body body CreateUserRequest true "用户信息"
  // @Success 200 {object} UserResponse
  // @Router /users [post]
  func CreateUser(c *gin.Context) { ... }
  ```
- 结构体定义数据模型，`json:"field_name"` tag 定义 JSON 字段名

### C# / ASP.NET Core

- `[ApiController]` + `[Route("api/[controller]")]` 定义控制器
- `[HttpGet]`、`[HttpPost]`、`[HttpPut]`、`[HttpDelete]` 定义路由
- `[FromRoute]`、`[FromQuery]`、`[FromBody]`、`[FromHeader]` 定义参数来源
- `[Required]` 标记必填，`[JsonPropertyName("xxx")]` 定义 JSON 名
- XML 注释 `/// <summary>xxx</summary>` 提供摘要

## OpenAPI 3.0 JSON 结构模板

生成时使用以下结构：

```json
{
  "openapi": "3.0.3",
  "info": {
    "title": "项目名 API",
    "version": "1.0.0"
  },
  "paths": {
    "/api/users": {
      "get": {
        "tags": ["user"],
        "summary": "获取用户列表",
        "operationId": "getUsers",
        "parameters": [
          { "name": "page", "in": "query", "schema": { "type": "integer" } }
        ],
        "responses": {
          "200": { "description": "OK" }
        }
      },
      "post": {
        "tags": ["user"],
        "summary": "创建用户",
        "requestBody": {
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/CreateUserRequest" }
            }
          }
        },
        "responses": {
          "200": { "description": "OK" }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "CreateUserRequest": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "email": { "type": "string" }
        },
        "required": ["name", "email"]
      }
    }
  }
}
```

## 验证清单

生成后自检：
- [ ] 每个 path 都有至少一个 HTTP 方法
- [ ] 路径参数（`{id}`）在 parameters 中有对应的 `in: path` 参数
- [ ] 请求体引用的 schema 在 `components.schemas` 中存在
- [ ] tags 有定义且一致
- [ ] 没有空的 path 或空的方法
