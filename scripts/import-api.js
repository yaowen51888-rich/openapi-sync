#!/usr/bin/env node
/**
 * Skill 脚本：导入 OpenAPI 到 Apifox
 */

const { parseArgs } = require('../src/utils');
const pipeline = require('../src/pipeline');
const logger = require('../src/logger');

async function main() {
  const { options } = parseArgs(process.argv.slice(2));
  const opts = {};

  for (const [key, value] of Object.entries(options)) {
    const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    opts[camel] = value;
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

main().catch((err) => {
  logger.error(err.message);
  process.exit(1);
});
