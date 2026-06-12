/**
 * OpenAPI JSON 基础结构验证
 */

const VALID_METHODS = new Set([
  'get', 'post', 'put', 'delete', 'patch', 'options', 'head', 'trace',
]);

/**
 * 验证 OpenAPI JSON
 * @param {object} doc
 * @returns {{valid: boolean, errors: string[], warnings: string[]}}
 */
function validateOpenAPI(doc) {
  const errors = [];
  const warnings = [];

  if (!doc || typeof doc !== 'object') {
    errors.push('OpenAPI 文档必须是一个对象');
    return { valid: false, errors, warnings };
  }

  const isOpenAPI3 = doc.openapi != null;
  const isSwagger2 = doc.swagger != null;

  if (!isOpenAPI3 && !isSwagger2) {
    errors.push('缺少 openapi 或 swagger 字段');
  }

  if (!doc.paths || typeof doc.paths !== 'object') {
    errors.push('缺少 paths 对象');
    return { valid: false, errors, warnings };
  }

  const paths = Object.keys(doc.paths);
  if (paths.length === 0) {
    errors.push('paths 下没有接口');
  }

  const schemas = isOpenAPI3
    ? (doc.components && doc.components.schemas) || {}
    : (doc.definitions) || {};

  for (const p of paths) {
    if (!p.startsWith('/')) {
      errors.push(`路径格式错误：${p} 必须以 / 开头`);
    }

    const pathItem = doc.paths[p];
    if (!pathItem || typeof pathItem !== 'object' || Object.keys(pathItem).length === 0) {
      errors.push(`路径 ${p} 定义为空`);
      continue;
    }

    for (const method of Object.keys(pathItem)) {
      if (method.startsWith('x-')) {
        continue; // 扩展字段
      }
      if (!VALID_METHODS.has(method.toLowerCase())) {
        errors.push(`路径 ${p} 的方法 ${method} 无效`);
        continue;
      }

      const operation = pathItem[method];
      if (!operation || typeof operation !== 'object') {
        errors.push(`路径 ${p} 的方法 ${method} 定义为空`);
        continue;
      }

      // 路径参数一致性检查
      const pathParams = extractPathParams(p);
      const declaredParams = (operation.parameters || [])
        .filter((param) => param && param.in === 'path')
        .map((param) => param.name);

      for (const param of pathParams) {
        if (!declaredParams.includes(param)) {
          warnings.push(`路径 ${p} 的参数 {${param}} 未在 parameters 中声明`);
        }
      }

      // Schema 引用检查
      findRefs(operation).forEach((ref) => {
        const name = ref.replace(/^#\/components\/schemas\//, '').replace(/^#\/definitions\//, '');
        if (!schemas[name]) {
          warnings.push(`路径 ${p} 的方法 ${method} 引用了不存在的 schema: ${ref}`);
        }
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function extractPathParams(pathStr) {
  const params = [];
  const regex = /\{([^}]+)\}/g;
  let match;
  while ((match = regex.exec(pathStr)) !== null) {
    params.push(match[1]);
  }
  return params;
}

function findRefs(obj, refs = new Set()) {
  if (!obj || typeof obj !== 'object') return refs;

  if (Array.isArray(obj)) {
    for (const item of obj) {
      findRefs(item, refs);
    }
  } else {
    for (const [key, value] of Object.entries(obj)) {
      if (key === '$ref' && typeof value === 'string') {
        refs.add(value);
      } else {
        findRefs(value, refs);
      }
    }
  }

  return refs;
}

module.exports = {
  validateOpenAPI,
};
