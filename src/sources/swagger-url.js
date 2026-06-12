/**
 * 从运行中的 OpenAPI 端点获取 JSON
 */

const { httpRequest } = require('../utils');

/**
 * @param {object} config - { url }
 * @returns {Promise<{openapi: object, source: string, url: string}>}
 */
module.exports = async function fetchFromUrl(config) {
  const url = config.url;
  if (!url) {
    throw new Error('缺少 url，请通过 --url 指定');
  }

  const res = await httpRequest(url, { method: 'GET' });

  if (res.statusCode >= 400) {
    throw new Error(`无法获取 OpenAPI (${res.statusCode}): ${url}`);
  }

  let openapi;
  try {
    openapi = JSON.parse(res.body);
  } catch {
    throw new Error(`URL 返回的内容不是有效 JSON: ${url}`);
  }

  return { openapi, source: 'swagger-url', url };
};
