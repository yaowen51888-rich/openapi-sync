/**
 * 目标平台注册中心
 */

const apifox = require('./apifox');

const TARGETS = {
  apifox,
  postman: null,
};

/**
 * 获取目标平台实现
 * @param {string} platform
 */
function getTarget(platform) {
  const target = TARGETS[platform];
  if (!target) {
    throw new Error(`未知或不支持的目标平台: ${platform}`);
  }
  return target;
}

/**
 * 列出所有已注册的目标平台
 */
function listTargets() {
  return Object.keys(TARGETS).filter((k) => TARGETS[k] !== null);
}

/**
 * 注册目标平台
 * @param {string} platform
 * @param {object} impl
 */
function registerTarget(platform, impl) {
  TARGETS[platform] = impl;
}

module.exports = {
  getTarget,
  listTargets,
  registerTarget,
  TARGETS,
};
