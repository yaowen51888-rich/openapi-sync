/**
 * 从本地文件读取 OpenAPI JSON
 */

const fs = require('fs');
const path = require('path');

/**
 * @param {object} config - { file }
 * @returns {Promise<{openapi: object, source: string, file: string}>}
 */
module.exports = async function fetchFromFile(config) {
  const file = config.file;
  if (!file) {
    throw new Error('缺少 file，请通过 --file 指定');
  }

  const resolved = path.resolve(file);
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf-8');
  } catch (err) {
    throw new Error(`无法读取文件 ${resolved}: ${err.message}`);
  }

  let openapi;
  try {
    openapi = JSON.parse(content);
  } catch {
    throw new Error(`文件内容不是有效 JSON: ${resolved}`);
  }

  return { openapi, source: 'local-file', file: resolved };
};
