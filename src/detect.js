/**
 * 项目类型检测
 * 基于项目根目录的标识文件判断语言、框架和推荐数据源
 */

const fs = require('fs');
const path = require('path');
const { probeUrl } = require('./utils');

const RULES = [
  {
    files: ['pom.xml', 'build.gradle', 'build.gradle.kts'],
    language: 'Java',
    framework: 'Spring Boot',
    endpoint: 'http://localhost:8080/v2/api-docs',
    source: 'spring-boot',
  },
  {
    files: ['requirements.txt'],
    check: (content) => /fastapi/i.test(content),
    language: 'Python',
    framework: 'FastAPI',
    endpoint: 'http://localhost:8000/openapi.json',
    source: 'python-fastapi',
  },
  {
    files: ['requirements.txt'],
    check: (content) => /flask/i.test(content),
    language: 'Python',
    framework: 'Flask',
    endpoint: null,
    source: 'python-flask',
  },
  {
    files: ['package.json'],
    check: (content) => {
      try {
        const pkg = JSON.parse(content);
        return !!(pkg.dependencies?.['@nestjs/core'] || pkg.devDependencies?.['@nestjs/core']);
      } catch {
        return false;
      }
    },
    language: 'TypeScript',
    framework: 'NestJS',
    endpoint: 'http://localhost:3000/api-json',
    source: 'nestjs',
  },
  {
    files: ['package.json'],
    check: (content) => {
      try {
        const pkg = JSON.parse(content);
        return !!(pkg.dependencies?.express || pkg.devDependencies?.express);
      } catch {
        return false;
      }
    },
    language: 'JavaScript',
    framework: 'Express',
    endpoint: 'http://localhost:3000/api-docs',
    source: 'express',
  },
  {
    files: ['go.mod'],
    language: 'Go',
    framework: 'Gin',
    endpoint: 'http://localhost:8080/swagger/doc.json',
    source: 'gin',
  },
  {
    files: ['.csproj', '.sln'],
    language: 'C#',
    framework: 'ASP.NET Core',
    endpoint: 'http://localhost:5000/swagger/v1/swagger.json',
    source: 'aspnet',
  },
];

/**
 * 检测项目类型
 * @param {string} projectDir
 * @returns {Promise<{language: string|null, framework: string|null, source: string|null, endpoint: string|null, confidence: string}>}
 */
async function detect(projectDir = process.cwd()) {
  const dir = path.resolve(projectDir);

  for (const rule of RULES) {
    for (const file of rule.files) {
      const full = path.join(dir, file);
      if (!fs.existsSync(full)) {
        continue;
      }

      if (rule.check) {
        const content = fs.readFileSync(full, 'utf-8');
        if (!rule.check(content)) {
          continue;
        }
      }

      let reachable = null;
      if (rule.endpoint) {
        reachable = await probeUrl(rule.endpoint);
      }

      return {
        language: rule.language,
        framework: rule.framework,
        source: rule.source,
        endpoint: rule.endpoint,
        confidence: 'high',
        reachable,
      };
    }
  }

  return {
    language: null,
    framework: null,
    source: null,
    endpoint: null,
    confidence: 'low',
    reachable: false,
  };
}

/**
 * 人类可读的检测报告
 * @param {object} result
 * @returns {string}
 */
function formatDetection(result) {
  if (!result.language) {
    return '未能识别项目类型。请使用 --url 或 --file 指定数据源。';
  }

  const parts = [
    `检测到: ${result.language} / ${result.framework}`,
    `推荐数据源: ${result.source}`,
  ];

  if (result.endpoint) {
    parts.push(`OpenAPI 端点: ${result.endpoint} (可达: ${result.reachable ? '是' : '否'})`);
  }

  return parts.join('\n');
}

module.exports = {
  detect,
  formatDetection,
  RULES,
};
