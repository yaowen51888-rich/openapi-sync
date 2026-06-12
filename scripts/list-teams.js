#!/usr/bin/env node
/**
 * Skill 脚本：列出用户所属的 Apifox 团队/空间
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
    logger.error(`缺少 ${target} Token，请先运行 scripts/config.js init --token <token>`);
    process.exit(1);
  }

  const teams = await apifox.listTeams({
    token: cfg.token,
    baseUrl: cfg.baseUrl,
  });

  logger.json(teams);
}

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
