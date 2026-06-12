/**
 * 主流程编排
 * detect → source → filter → validate → target
 */

const fs = require('fs');
const path = require('path');
const { loadGlobal, loadProject, getTargetConfig } = require('./config');
const { runSource } = require('./sources');
const { applyFilters } = require('./filters');
const { getTarget } = require('./targets');
const { validateOpenAPI } = require('./validate');
const { probeUrl } = require('./utils');
const { detect, formatDetection } = require('./detect');
const logger = require('./logger');

/**
 * 合并配置（优先级：options > 项目配置 > 全局配置）
 * @param {object} options - CLI 选项
 * @returns {object}
 */
function buildConfig(options) {
  const projectDir = options.projectDir || process.cwd();
  const globalCfg = loadGlobal();
  const projectCfg = loadProject(projectDir) || {};

  const target = options.target || 'apifox';
  const targetGlobal = getTargetConfig(target);

  const cfg = {
    projectDir,
    target,
    // 全局配置
    token: targetGlobal.token,
    teamId: targetGlobal.teamId || targetGlobal.defaultTeamId,
    baseUrl: targetGlobal.baseUrl,
    // 项目配置
    source: projectCfg.source || {},
    modules: projectCfg.modules || {},
    targets: projectCfg.targets || [],
    // CLI 选项
    ...options,
  };

  // 如果 CLI 指定了 project，优先使用
  if (options.project) {
    cfg.projectId = options.project;
  }

  // 如果项目配置中有 targets，尝试匹配第一个
  if (cfg.targets && cfg.targets.length > 0) {
    const t = cfg.targets.find((x) => x.platform === target) || cfg.targets[0];

    // 项目配置中的 teamId（仅当 CLI 未显式指定时生效）
    if (!options.teamId) {
      cfg.teamId = t.teamId || cfg.teamId;
    }

    if (!cfg.projectId) {
      cfg.projectId = t.projectId;
    }

    cfg.folderName = cfg.folderName || t.folder;
  }

  return cfg;
}

/**
 * 确定数据源类型
 * @param {object} cfg
 * @returns {string}
 */
function resolveSourceType(cfg) {
  if (cfg.sourceType && cfg.sourceType !== 'auto') {
    return cfg.sourceType;
  }

  if (cfg.url) {
    return 'swagger-url';
  }

  if (cfg.file) {
    return 'local-file';
  }

  if (cfg.source && cfg.source.type) {
    return cfg.source.type;
  }

  return 'auto';
}

/**
 * 自动选择数据源
 * 优先级：项目配置 url → 运行中端点 → 本地文件 → 框架源码解析
 * @param {object} cfg
 * @returns {Promise<{sourceType: string, sourceConfig: object}>}
 */
async function resolveAutoSource(cfg) {
  const projectDir = cfg.projectDir;

  // 1. 项目配置 url
  if (cfg.source && cfg.source.url) {
    return { sourceType: 'swagger-url', sourceConfig: { url: cfg.source.url, projectDir } };
  }

  // 2. 检测框架和端点
  const detected = await detect(projectDir);
  logger.info(formatDetection(detected));

  if (detected.endpoint && detected.reachable) {
    return { sourceType: 'swagger-url', sourceConfig: { url: detected.endpoint, projectDir } };
  }

  // 3. 查找本地文件
  const candidates = ['openapi.json', 'openapi.yaml', 'swagger.json', 'swagger.yaml'];
  for (const name of candidates) {
    const full = path.join(projectDir, name);
    if (fs.existsSync(full)) {
      return { sourceType: 'local-file', sourceConfig: { file: full, projectDir } };
    }
  }

  // 4. 回退到框架源码解析
  if (detected.source) {
    return { sourceType: detected.source, sourceConfig: { projectDir } };
  }

  throw new Error('无法自动确定数据源。请使用 --url 或 --file 指定，或确保项目根目录存在 openapi.json/swagger.json。');
}

/**
 * 运行完整流程
 * @param {object} options
 * @returns {Promise<{success: boolean, stage: string, message: string, stats: object}>}
 */
async function runPipeline(options = {}) {
  const cfg = buildConfig(options);
  const dryRun = !!cfg.dryRun;

  try {
    // 1. 数据源
    let sourceType = resolveSourceType(cfg);
    logger.step(`数据源: ${sourceType}`);

    let sourceConfig;
    if (sourceType === 'auto') {
      const resolved = await resolveAutoSource(cfg);
      sourceType = resolved.sourceType;
      sourceConfig = resolved.sourceConfig;
      logger.info(`自动选择数据源: ${sourceType}`);
    } else {
      sourceConfig = {
        url: cfg.url || (cfg.source && cfg.source.url),
        file: cfg.file || (cfg.source && cfg.source.file),
        projectDir: cfg.projectDir,
        ...(cfg.source || {}),
      };
    }

    const { openapi, source } = await runSource(sourceType, sourceConfig);
    logger.info(`已从 ${source} 获取 OpenAPI 文档`);

    // 2. 验证
    const validation = validateOpenAPI(openapi);
    if (!validation.valid) {
      return {
        success: false,
        stage: 'validate',
        message: `OpenAPI 验证失败: ${validation.errors.join('; ')}`,
        stats: {},
      };
    }

    if (validation.warnings.length > 0) {
      validation.warnings.forEach((w) => logger.warn(w));
    }

    // 3. 过滤
    const filtered = applyFilters(openapi, cfg);
    const totalPaths = Object.keys(openapi.paths || {}).length;
    const filteredPaths = Object.keys(filtered.paths || {}).length;

    function countOperations(doc) {
      let count = 0;
      for (const methods of Object.values(doc.paths || {})) {
        for (const method of Object.keys(methods)) {
          if (!method.startsWith('x-') && typeof methods[method] === 'object') {
            count += 1;
          }
        }
      }
      return count;
    }

    const totalOps = countOperations(openapi);
    const filteredOps = countOperations(filtered);
    logger.info(`接口路径: ${filteredPaths} / ${totalPaths}，操作: ${filteredOps} / ${totalOps}`);

    // 4. 目标平台
    const target = getTarget(cfg.target);

    // 5. 预览
    if (dryRun) {
      const endpoints = [];
      for (const [pathStr, methods] of Object.entries(filtered.paths || {})) {
        for (const method of Object.keys(methods)) {
          if (method.startsWith('x-')) continue;
          const op = methods[method];
          endpoints.push({
            method: method.toUpperCase(),
            path: pathStr,
            summary: op && op.summary,
          });
        }
      }

      logger.highlight('📋 预览模式（不会实际导入）');
      endpoints.forEach((e) => logger.info(`${e.method.padEnd(6)} ${e.path}${e.summary ? ' — ' + e.summary : ''}`));

      return {
        success: true,
        stage: 'preview',
        message: `将导入 ${endpoints.length} 个接口操作到 ${cfg.target}`,
        stats: { endpointsDetected: totalOps, endpointsFiltered: filteredOps, endpointsImported: 0 },
      };
    }

    // 6. 查找文件夹
    let folderId = cfg.folderId;
    if (!folderId && cfg.folderName && target.findFolder) {
      const folder = await target.findFolder({
        token: cfg.token,
        teamId: cfg.teamId,
        projectId: cfg.projectId,
        folderName: cfg.folderName,
        baseUrl: cfg.baseUrl,
      });
      if (folder) {
        folderId = folder.id;
        logger.info(`目标文件夹: ${folder.name}`);
      } else {
        logger.warn(`未找到文件夹 "${cfg.folderName}"，将导入到根目录`);
      }
    }

    // 7. 导入
    const result = await target.importOpenAPI(filtered, {
      token: cfg.token,
      teamId: cfg.teamId,
      projectId: cfg.projectId,
      folderId,
      overwrite: cfg.overwrite,
      baseUrl: cfg.baseUrl,
    });

    return {
      success: result.success,
      stage: 'target',
      message: result.message,
      stats: {
        endpointsDetected: totalOps,
        endpointsFiltered: filteredOps,
        endpointsImported: result.imported || 0,
      },
    };
  } catch (err) {
    return {
      success: false,
      stage: 'pipeline',
      message: err.message,
      stats: {},
    };
  }
}

module.exports = runPipeline;
