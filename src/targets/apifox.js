/**
 * Apifox 目标平台封装
 * 参考 Apifox Open API: https://apifox-openapi.apifox.cn/api-173409873
 */

const { httpRequest } = require('../utils');

const DEFAULT_BASE_URL = 'https://api.apifox.com';

function getBaseUrl(config) {
  return config.baseUrl || DEFAULT_BASE_URL;
}

function authHeaders(config) {
  const token = config.token;
  if (!token) {
    throw new Error('缺少 Apifox Token，请先运行：node bin/cli.js config init --token <token>');
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function parseApiError(res) {
  let message = `Apifox API 错误 (${res.statusCode})`;
  try {
    const data = JSON.parse(res.body);
    message = data.errorMessage || data.message || message;
  } catch {
    message = res.body || message;
  }

  if (res.statusCode === 401) {
    message = `Token 已失效或无效。${message}`;
  }

  return message;
}

/**
 * 导入 OpenAPI 到 Apifox 项目
 * @param {object} openapi - OpenAPI/Swagger JSON 对象
 * @param {object} config - { token, projectId, folderId, overwrite, baseUrl }
 * @returns {Promise<{success: boolean, imported: number, message: string}>}
 */
async function importOpenAPI(openapi, config) {
  const projectId = config.projectId;
  if (!projectId) {
    throw new Error('缺少 projectId，请通过 --project 指定');
  }

  const baseUrl = getBaseUrl(config);
  const url = `${baseUrl}/v1/projects/${projectId}/import-openapi`;

  const options = {};
  if (config.folderId) {
    options.endpointFolderId = config.folderId;
    options.schemaFolderId = config.folderId;
  }
  if (config.overwrite) {
    options.endpointOverwriteBehavior = 'OVERWRITE_EXISTING';
    options.schemaOverwriteBehavior = 'OVERWRITE_EXISTING';
  }

  const body = JSON.stringify({
    input: JSON.stringify(openapi),
    options,
  });

  const res = await httpRequest(url, {
    method: 'POST',
    headers: authHeaders(config),
    body,
  });

  if (res.statusCode >= 400) {
    return { success: false, imported: 0, message: parseApiError(res) };
  }

  let data;
  try {
    data = JSON.parse(res.body);
  } catch {
    data = {};
  }

  const imported = data.data?.importedEndpointCount ?? data.importedEndpointCount ?? 0;
  const updated = data.data?.updatedEndpointCount ?? data.updatedEndpointCount ?? 0;

  return {
    success: true,
    imported,
    message: `已导入 ${imported} 个接口，更新 ${updated} 个接口`,
  };
}

/**
 * 列出用户所属的团队/空间
 * 依次尝试多个可能的端点，失败后提示手动指定 teamId。
 * @param {object} config - { token, baseUrl }
 * @returns {Promise<Array<{id: string, name: string, type?: string}>>}
 */
async function listTeams(config) {
  const baseUrl = getBaseUrl(config);
  const headers = authHeaders(config);
  const candidates = [
    '/v1/user/teams',
    '/v1/teams',
    '/v1/users/me/teams',
  ];

  let lastError = '';

  for (const path of candidates) {
    try {
      const res = await httpRequest(`${baseUrl}${path}`, {
        method: 'GET',
        headers,
      });

      if (res.statusCode >= 400) {
        lastError = parseApiError(res);
        continue;
      }

      let data;
      try {
        data = JSON.parse(res.body);
      } catch {
        data = {};
      }

      const list = data.data || data.list || data.teams || [];
      const teams = list.map((t) => ({
        id: String(t.id || t.teamId || ''),
        name: t.name || t.teamName || '',
        type: t.type || (String(t.id) === '0' ? 'personal' : 'team'),
      }));

      // 若列表不包含个人空间，补充一个占位项（Apifox 中个人空间可能 id 为 0）
      const hasPersonal = teams.some((t) => t.type === 'personal' || t.id === '0');
      if (!hasPersonal) {
        teams.unshift({ id: '0', name: '个人空间', type: 'personal' });
      }

      return teams;
    } catch (err) {
      lastError = err.message;
    }
  }

  throw new Error(
    `无法自动获取团队列表。${lastError ? '\n' + lastError : ''}\n` +
    '请通过 --team-id 手动指定空间，或联系 Apifox 确认 Open API 团队列表端点。'
  );
}

/**
 * 列出 Apifox 项目
 * @param {object} config - { token, teamId, baseUrl }
 * @returns {Promise<Array<{id: string, name: string, teamId: string}>>}
 */
async function listProjects(config) {
  const teamId = config.teamId;
  if (!teamId) {
    throw new Error(
      '缺少 teamId。请先运行 `node bin/cli.js list teams` 选择空间，\n' +
      '然后使用 --team-id 指定，或在 config init 中设置默认空间。'
    );
  }

  const baseUrl = getBaseUrl(config);
  const url = `${baseUrl}/v1/teams/${teamId}/projects`;

  const res = await httpRequest(url, {
    method: 'GET',
    headers: authHeaders(config),
  });

  if (res.statusCode >= 400) {
    throw new Error(parseApiError(res));
  }

  let data;
  try {
    data = JSON.parse(res.body);
  } catch {
    data = {};
  }

  const list = data.data || data.list || data.projects || [];
  return list.map((p) => ({
    id: String(p.id || p.projectId || ''),
    name: p.name || p.projectName || '',
    teamId,
  }));
}

/**
 * 在项目中查找文件夹
 * @param {object} config - { token, projectId, folderName, baseUrl }
 * @returns {Promise<{id: string, name: string}|null>}
 */
async function findFolder(config) {
  const projectId = config.projectId;
  if (!projectId) {
    throw new Error('缺少 projectId');
  }

  const folderName = config.folderName;
  if (!folderName) {
    return null;
  }

  const baseUrl = getBaseUrl(config);
  const url = `${baseUrl}/v1/projects/${projectId}/folders`;

  const res = await httpRequest(url, {
    method: 'GET',
    headers: authHeaders(config),
  });

  if (res.statusCode >= 400) {
    // 某些版本可能不支持此端点，返回 null 让上层处理
    return null;
  }

  let data;
  try {
    data = JSON.parse(res.body);
  } catch {
    data = {};
  }

  const list = data.data || data.list || data.folders || [];
  const found = list.find((f) => f.name === folderName || f.id === folderName);
  if (found) {
    return { id: String(found.id), name: found.name };
  }

  return null;
}

module.exports = {
  importOpenAPI,
  listTeams,
  listProjects,
  findFolder,
};
