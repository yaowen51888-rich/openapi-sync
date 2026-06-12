#!/usr/bin/env node
/**
 * CLI 入口
 */

const { detect, formatDetection } = require('../src/detect');
const path = require('path');
const { parseArgs } = require('../src/utils');
const pipeline = require('../src/pipeline');
const { saveGlobal, setTargetConfig, getTargetConfig } = require('../src/config');
const { getTarget } = require('../src/targets');
const logger = require('../src/logger');

const USAGE = `
用法: openapi-sync <command> [options]

命令:
  import   导入接口到目标平台
  detect   检测项目类型
  list     列出资源（teams / projects）
  config   管理配置

导入选项:
  --source      数据源：auto | swagger-url | local-file | spring-boot | ... (默认: auto)
  --target      目标平台：apifox (默认: apifox)
  --team-id     目标空间/团队 ID
  --project     目标项目 ID
  --url         OpenAPI 端点 URL
  --file        本地 OpenAPI 文件路径
  --project-dir 项目根目录 (默认: .)
  --module      路径前缀过滤（可省略前导 /）
  --folder      目标文件夹名称
  --overwrite   覆盖已有接口
  --dry-run     预览模式

配置选项:
  config init --token <token> [--team-id <team-id>]
  config token --target <apifox> --token <token>

列资源示例:
  openapi-sync list teams --target apifox
  openapi-sync list projects --target apifox --team-id 12345

导入示例:
  openapi-sync import --url http://localhost:8080/v2/api-docs --team-id 12345 --project 1234567 --dry-run
`;

function showHelp() {
  logger.highlight(USAGE.trim());
}

function normalizeOptions(options) {
  const normalized = {};
  for (const [key, value] of Object.entries(options)) {
    // 支持 kebab-case 和 camelCase
    const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    normalized[camel] = value;
  }
  return normalized;
}

function requireTeamId(opts, targetName) {
  const cfg = getTargetConfig(targetName);
  const teamId = opts.teamId || cfg.teamId || cfg.defaultTeamId;
  if (!teamId) {
    logger.error(
      `缺少 --team-id。请先运行：\n` +
      `  openapi-sync list teams --target ${targetName}\n` +
      `然后使用 --team-id 指定空间，或在 config init 中设置默认空间。`
    );
    process.exit(1);
  }
  return teamId;
}

async function cmdImport(args, options) {
  const opts = normalizeOptions(options);

  if (opts.help || opts.h) {
    showHelp();
    return;
  }

  opts.sourceType = opts.source || opts.sourceType;
  const targetName = opts.target || 'apifox';

  // import 本身不强制需要 teamId（API 导入只认 projectId），
  // 但为了配合"先选空间再选项目"的流程，若用户完全没指定空间则给出提示。
  if (targetName === 'apifox') {
    const cfg = getTargetConfig(targetName);
    if (!opts.teamId && !cfg.teamId && !cfg.defaultTeamId) {
      logger.warn(
        '未指定 --team-id。如果你不确定项目所在空间，建议先运行：\n' +
        '  openapi-sync list teams\n' +
        '再通过 --team-id 指定。'
      );
    }
  }

  const result = await pipeline(opts);

  if (result.success) {
    logger.info(result.message);
    if (result.stats) {
      logger.json(result.stats);
    }
  } else {
    logger.error(result.message);
    process.exit(1);
  }
}

async function cmdDetect(args, options) {
  const opts = normalizeOptions(options);
  const projectDir = opts.projectDir || process.cwd();

  const result = await detect(projectDir);
  logger.highlight('🔍 项目检测结果');
  logger.info(formatDetection(result));

  if (result.confidence === 'low') {
    process.exit(1);
  }
}

async function cmdListTeams(targetName, cfg) {
  const target = getTarget(targetName);

  if (!target.listTeams) {
    logger.error(`${targetName} 不支持列出空间`);
    process.exit(1);
  }

  const teams = await target.listTeams({
    token: cfg.token,
    baseUrl: cfg.baseUrl,
  });

  logger.highlight('Apifox 空间列表');
  teams.forEach((t) => logger.info(`${t.id}\t${t.name}${t.type ? ` (${t.type})` : ''}`));
}

async function cmdListProjects(targetName, cfg, opts) {
  const target = getTarget(targetName);

  if (!target.listProjects) {
    logger.error(`${targetName} 不支持列出项目`);
    process.exit(1);
  }

  const teamId = requireTeamId(opts, targetName);

  const projects = await target.listProjects({
    token: cfg.token,
    teamId,
    baseUrl: cfg.baseUrl,
  });

  logger.highlight(`Apifox 项目列表（空间: ${teamId}）`);
  projects.forEach((p) => logger.info(`${p.id}\t${p.name}`));
}

async function cmdList(args, options) {
  const opts = normalizeOptions(options);
  const sub = args[0] || 'teams';
  const targetName = opts.target || 'apifox';
  const cfg = getTargetConfig(targetName);

  if (!cfg.token) {
    logger.error(`缺少 ${targetName} Token，请先运行：openapi-sync config init --token <token>`);
    process.exit(1);
  }

  if (sub === 'teams') {
    await cmdListTeams(targetName, cfg);
    return;
  }

  if (sub === 'projects') {
    await cmdListProjects(targetName, cfg, opts);
    return;
  }

  logger.error(`list ${sub} 尚未实现`);
  process.exit(1);
}

async function cmdConfig(args, options) {
  const opts = normalizeOptions(options);
  const sub = args[0] || 'init';

  if (sub === 'init') {
    const token = opts.token;
    const teamId = opts.teamId;

    if (!token) {
      logger.error('缺少 --token');
      process.exit(1);
    }

    const apifoxConfig = { token };
    if (teamId) {
      apifoxConfig.teamId = teamId;
    }

    saveGlobal({
      targets: {
        apifox: apifoxConfig,
      },
    });

    if (teamId) {
      logger.info('配置已保存到 ~/.openapi-sync/config.json（包含默认空间）');
    } else {
      logger.info('配置已保存到 ~/.openapi-sync/config.json。建议运行 `openapi-sync list teams` 选择空间。');
    }
    return;
  }

  if (sub === 'token') {
    const target = opts.target || 'apifox';
    const token = opts.token;

    if (!token) {
      logger.error('缺少 --token');
      process.exit(1);
    }

    setTargetConfig(target, { token });
    logger.info(`${target} 的 Token 已更新`);
    return;
  }

  logger.error(`未知 config 子命令: ${sub}`);
  process.exit(1);
}

async function main() {
  const { command, args, options } = parseArgs(process.argv.slice(2));

  if (!command || options.help || options.h) {
    showHelp();
    return;
  }

  switch (command) {
    case 'import':
      await cmdImport(args, options);
      break;
    case 'detect':
      await cmdDetect(args, options);
      break;
    case 'list':
      await cmdList(args, options);
      break;
    case 'config':
      await cmdConfig(args, options);
      break;
    default:
      logger.error(`未知命令: ${command}`);
      showHelp();
      process.exit(1);
  }
}

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
