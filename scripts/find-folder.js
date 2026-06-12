#!/usr/bin/env node
/**
 * Skill 脚本：在 Apifox 项目中查找文件夹
 */

const { parseArgs } = require('../src/utils');
const { getTargetConfig } = require('../src/config');
const apifox = require('../src/targets/apifox');
const logger = require('../src/logger');

async function main() {
  const { options } = parseArgs(process.argv.slice(2));
  const target = options.target || 'apifox';
  const cfg = getTargetConfig(target);

  if (!cfg.token) {
    logger.error(`缺少 ${target} Token，请先运行 scripts/config.js init`);
    process.exit(1);
  }

  const projectId = options.project;
  const folderName = options.folder;

  if (!projectId || !folderName) {
    logger.error('用法: node scripts/find-folder.js --project <project-id> --folder <folder-name>');
    process.exit(1);
  }

  const folder = await apifox.findFolder({
    token: cfg.token,
    projectId,
    folderName,
    baseUrl: cfg.baseUrl,
  });

  if (folder) {
    logger.json(folder);
  } else {
    logger.warn(`未找到文件夹 "${folderName}"`);
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
