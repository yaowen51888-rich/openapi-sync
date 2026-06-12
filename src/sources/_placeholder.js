/**
 * 源码解析器占位基座
 * 真实解析由 AI 通过 prompts/parse-source-code.md 完成，
 * CLI 暂不支持自动源码解析。
 */

module.exports = function createPlaceholder(name) {
  return async function parse() {
    throw new Error(
      `${name} 源码解析器尚未实现。请使用 --url 指定运行中的 OpenAPI 端点，或使用 --file 指定本地 OpenAPI 文件。`
    );
  };
};
