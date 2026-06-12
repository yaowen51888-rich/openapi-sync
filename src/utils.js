/**
 * 通用工具函数
 * 纯 Node.js 标准库实现
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT = 30000;
const MAX_BODY_SIZE = 50 * 1024 * 1024; // 50MB

/**
 * 发送 HTTP/HTTPS 请求
 * @param {string} url
 * @param {object} options
 * @returns {Promise<{statusCode: number, body: string, headers: object}>}
 */
function httpRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body;
    const headers = { ...(options.headers || {}) };

    if (body && typeof body === 'string' && !headers['Content-Length']) {
      headers['Content-Length'] = Buffer.byteLength(body);
    }

    let currentUrl = url;
    let redirects = 0;

    function requestOnce(targetUrl) {
      const parsed = new URL(targetUrl);
      const client = parsed.protocol === 'https:' ? https : http;

      const reqOptions = {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
        headers,
        timeout: options.timeout || DEFAULT_TIMEOUT,
      };

      const req = client.request(reqOptions, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          if (redirects >= MAX_REDIRECTS) {
            reject(new Error(`Too many redirects when requesting ${url}`));
            return;
          }
          redirects += 1;
          currentUrl = new URL(res.headers.location, currentUrl).toString();
          requestOnce(currentUrl);
          return;
        }

        const chunks = [];
        let size = 0;

        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BODY_SIZE) {
            res.destroy();
            reject(new Error(`Response body exceeds ${MAX_BODY_SIZE} bytes`));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            body: Buffer.concat(chunks).toString('utf-8'),
            headers: res.headers,
          });
        });
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Request timeout: ${targetUrl}`));
      });

      if (body) {
        req.write(body);
      }
      req.end();
    }

    requestOnce(currentUrl);
  });
}

/**
 * 探测 URL 是否可达
 * 使用 GET 并在收到响应头后立即中止，避免下载大响应体。
 * @param {string} url
 * @param {number} timeout
 * @returns {Promise<boolean>}
 */
function probeUrl(url, timeout = 5000) {
  return new Promise((resolve) => {
    const parsed = new URL(url);
    const client = parsed.protocol === 'https:' ? https : http;

    const req = client.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: 'GET',
        timeout,
      },
      (res) => {
        req.destroy();
        resolve(res.statusCode > 0);
      }
    );

    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

/**
 * 解析命令行参数
 * @param {string[]} argv - 例如 process.argv.slice(2)
 * @returns {{command: string|null, args: string[], options: object}}
 */
function parseArgs(argv) {
  const options = {};
  const args = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    // 支持 --key=value 格式
    if (arg.startsWith('--') && arg.includes('=')) {
      const [key, ...valueParts] = arg.slice(2).split('=');
      options[key] = valueParts.join('=');
      continue;
    }

    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        options[key] = next;
        i += 1;
      } else {
        options[key] = true;
      }
    } else if (arg.startsWith('-') && arg.length > 1) {
      const key = arg.slice(1);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('-')) {
        options[key] = next;
        i += 1;
      } else {
        options[key] = true;
      }
    } else {
      args.push(arg);
    }
  }

  return {
    command: args[0] || null,
    args: args.slice(1),
    options,
  };
}

/**
 * 递归查找目录中匹配任一模式的文件
 * @param {string} dir
 * @param {string|string[]} patterns
 * @returns {string[]}
 */
function findFiles(dir, patterns) {
  const result = [];
  const patternList = Array.isArray(patterns) ? patterns : [patterns];

  function walk(current) {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (patternList.some((p) => entry.name === p || matchPattern(entry.name, p))) {
        result.push(full);
      }
    }
  }

  walk(dir);
  return result;
}

function matchPattern(filename, pattern) {
  const regex = new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$');
  return regex.test(filename);
}

/**
 * 读取文本文件内容
 * @param {string} filePath
 * @returns {string|null}
 */
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

/**
 * 安全 JSON 解析
 * @param {string} text
 * @returns {any|null}
 */
function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

module.exports = {
  httpRequest,
  probeUrl,
  parseArgs,
  findFiles,
  readFile,
  safeJsonParse,
};
