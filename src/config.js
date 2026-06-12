/**
 * 配置管理
 * 全局配置: ~/.openapi-sync/config.json（认证信息）
 * 项目配置: <project>/.openapi-sync.json（数据源、模块映射）
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.openapi-sync');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

// ---- 全局配置（认证 + 默认值）----

function loadGlobal() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
  } catch {
    return { targets: {} };
  }
}

function saveGlobal(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  // 限制权限（仅当前用户可读写）
  try { fs.chmodSync(CONFIG_FILE, 0o600); } catch { /* Windows 忽略 */ }
}

function getTargetConfig(platform) {
  const cfg = loadGlobal();
  return (cfg.targets && cfg.targets[platform]) || {};
}

function setTargetConfig(platform, values) {
  const cfg = loadGlobal();
  if (!cfg.targets) cfg.targets = {};
  cfg.targets[platform] = { ...cfg.targets[platform], ...values };
  saveGlobal(cfg);
}

// ---- 项目配置（数据源 + 模块映射）----

const PROJECT_CONFIG_FILE = '.openapi-sync.json';

function loadProject(dir) {
  const file = dir ? path.join(dir, PROJECT_CONFIG_FILE) : PROJECT_CONFIG_FILE;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return null;
  }
}

function saveProject(dir, cfg) {
  const file = dir ? path.join(dir, PROJECT_CONFIG_FILE) : PROJECT_CONFIG_FILE;
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2), 'utf-8');
}

// ---- 通用 JSON 读写 ----

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

module.exports = {
  CONFIG_FILE,
  loadGlobal,
  saveGlobal,
  getTargetConfig,
  setTargetConfig,
  loadProject,
  saveProject,
  readJson,
  writeJson,
};
