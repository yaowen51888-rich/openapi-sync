/**
 * 过滤器注册中心
 */

const pathPrefix = require('./path-prefix');

const FILTERS = [
  pathPrefix,
];

/**
 * 依次应用所有过滤器
 * @param {object} openapi
 * @param {object} config
 * @returns {object}
 */
function applyFilters(openapi, config) {
  return FILTERS.reduce((doc, filter) => filter(doc, config), openapi);
}

module.exports = {
  applyFilters,
  FILTERS,
};
