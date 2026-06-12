# 验证生成的 OpenAPI JSON

在展示给用户确认前，验证生成的 OpenAPI JSON 是否完整有效。

## 检查项

1. **基本结构**：有 `openapi` 或 `swagger` 字段，有 `paths` 对象
2. **接口数量**：`paths` 下的接口数 > 0
3. **路径格式**：所有 path 以 `/` 开头
4. **方法有效**：只有 get/post/put/delete/patch/options/head
5. **参数一致**：路径中的 `{param}` 在 parameters 中有对应的 `in: path` 条目
6. **Schema 引用**：`$ref` 引用的 schema 在 `components.schemas`（3.0）或 `definitions`（2.0）中存在
7. **无空值**：没有空的 path 对象或空的方法定义

## 如果验证失败

- 缺少接口 → 提示用户检查项目目录是否正确
- 路径格式错误 → 修正后重试
- Schema 引用缺失 → 补充缺失的 schema 定义
- 整体为空 → 可能找错了文件，重新扫描项目结构
