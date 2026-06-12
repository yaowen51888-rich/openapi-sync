/**
 * 彩色日志输出
 * 跨平台兼容（自动检测终端颜色支持）
 */

const isCI = process.env.CI === 'true';
const hasColor = !isCI && process.stdout.isTTY;

const codes = {
  red: '\x1b[0;31m',
  green: '\x1b[0;32m',
  yellow: '\x1b[1;33m',
  blue: '\x1b[0;34m',
  cyan: '\x1b[0;36m',
  reset: '\x1b[0m',
};

function wrap(color, msg) {
  return hasColor ? `${codes[color]}${msg}${codes.reset}` : String(msg);
}

module.exports = {
  info: (msg) => console.log(wrap('green', '[INFO]') + ` ${msg}`),
  warn: (msg) => console.warn(wrap('yellow', '[WARN]') + ` ${msg}`),
  error: (msg) => console.error(wrap('red', '[ERROR]') + ` ${msg}`),
  step: (msg) => console.log(wrap('blue', '[STEP]') + ` ${msg}`),
  highlight: (msg) => console.log(wrap('cyan', msg)),
  raw: console.log,
  json: (obj) => console.log(JSON.stringify(obj, null, 2)),
};
