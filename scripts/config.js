#!/usr/bin/env node
/**
 * Skill 脚本：配置管理
 */

const { parseArgs } = require('../src/utils');
const { saveGlobal, setTargetConfig } = require('../src/config');
const logger = require('../src/logger');

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  const sub = command || 'init';

  if (sub === 'init') {
    const token = options.token;
    const teamId = options['team-id'] || options.teamId;

    if (!token || !teamId) {
      logger.error('用法: node scripts/config.js init --token <token> --team-id <team-id>');
      process.exit(1);
    }

    saveGlobal({
      targets: {
        apifox: {
          token,
          teamId,
        },
      },
    });

    logger.info('配置已保存到 ~/.openapi-sync/config.json');
    return;
  }

  if (sub === 'token') {
    const target = options.target || 'apifox';
    const token = options.token;

    if (!token) {
      logger.error('用法: node scripts/config.js token --target <apifox> --token <token>');
      process.exit(1);
    }

    setTargetConfig(target, { token });
    logger.info(`${target} 的 Token 已更新`);
    return;
  }

  logger.error(`未知子命令: ${sub}`);
  process.exit(1);
}

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
