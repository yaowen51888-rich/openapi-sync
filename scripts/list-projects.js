#!/usr/bin/env node
/**
 * Skill 脚本：列出 Apifox 项目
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

  const teamId = options['team-id'] || options.teamId || cfg.teamId;
  if (!teamId) {
    logger.error('缺少 team-id');
    process.exit(1);
  }

  const projects = await apifox.listProjects({
    token: cfg.token,
    teamId,
    baseUrl: cfg.baseUrl,
  });

  logger.json(projects);
}

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
