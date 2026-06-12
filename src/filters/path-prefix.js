/**
 * 按路径前缀过滤接口
 */

/**
 * @param {object} openapi
 * @param {object} config - { module }
 * @returns {object}
 */
const MSYS_PREFIX = /C:\/Program Files\/Git\//i;

function normalizePrefix(prefix) {
  if (!prefix) return prefix;

  // 修复 Git Bash 自动转换的 Windows 路径：C:/Program Files/Git/api -> /api
  let result = prefix.replace(MSYS_PREFIX, '/');

  // 允许用户省略前导斜杠
  if (!result.startsWith('/')) {
    result = '/' + result;
  }

  return result;
}

module.exports = function filterByPrefix(openapi, config) {
  const prefix = normalizePrefix(config.module);
  if (!prefix) {
    return openapi;
  }

  const paths = openapi.paths || {};
  const filtered = {};

  for (const [pathStr, methods] of Object.entries(paths)) {
    if (pathStr.startsWith(prefix)) {
      filtered[pathStr] = methods;
    }
  }

  return {
    ...openapi,
    paths: filtered,
  };
};
