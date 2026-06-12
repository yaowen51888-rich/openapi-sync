/**
 * 数据源注册中心
 */

const swaggerUrl = require('./swagger-url');
const localFile = require('./local-file');
const createPlaceholder = require('./_placeholder');

const SOURCES = {
  'swagger-url': swaggerUrl,
  'local-file': localFile,
  'spring-boot': createPlaceholder('Spring Boot'),
  'python-fastapi': createPlaceholder('FastAPI'),
  'python-flask': createPlaceholder('Flask'),
  'nestjs': createPlaceholder('NestJS'),
  'express': createPlaceholder('Express'),
  'gin': createPlaceholder('Gin'),
  'aspnet': createPlaceholder('ASP.NET Core'),
};

/**
 * 获取数据源实现
 * @param {string} type
 */
function getSource(type) {
  const source = SOURCES[type];
  if (!source) {
    throw new Error(`未知或不支持的数据源: ${type}`);
  }
  return source;
}

/**
 * 列出所有已注册的数据源名称
 */
function listSources() {
  return Object.keys(SOURCES).filter((k) => SOURCES[k] !== null);
}

/**
 * 注册数据源
 * @param {string} type
 * @param {function} impl
 */
function registerSource(type, impl) {
  SOURCES[type] = impl;
}

/**
 * 执行数据源
 * @param {string} type
 * @param {object} config
 */
async function runSource(type, config) {
  const source = getSource(type);
  return source(config);
}

module.exports = {
  getSource,
  listSources,
  registerSource,
  runSource,
  SOURCES,
};
