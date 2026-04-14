/**
 * @fileOverview 增量部署脚本 - 只部署新增或修改的云函数
 * @description 通过本地缓存记录实现增量部署
 *
 * 使用方式: node scripts/deploy-changed.js
 *
 * 工作原理:
 * 1. 扫描本地 cloudfunctions 目录下的所有函数
 * 2. 对比每个函数的本地修改时间与上次部署记录
 * 3. 仅部署有变化的函数
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FUNCTION_ROOT = './cloudfunctions';
const CACHE_FILE = './.deploy-cache.json';

// 获取所有本地云函数
function getAllLocalFunctions() {
  const functions = [];

  if (!fs.existsSync(FUNCTION_ROOT)) {
    return functions;
  }

  const modules = fs.readdirSync(FUNCTION_ROOT);

  for (const module of modules) {
    const modulePath = path.join(FUNCTION_ROOT, module);
    const stat = fs.statSync(modulePath);

    if (!stat.isDirectory()) continue;

    const subDirs = fs.readdirSync(modulePath);

    for (const subDir of subDirs) {
      const funcPath = path.join(modulePath, subDir);
      const funcStat = fs.statSync(funcPath);

      if (!funcStat.isDirectory()) continue;

      // 跳过 node_modules
      if (subDir === 'node_modules') continue;

      // 函数名格式: module-funcname (如 user-updatePassword)
      const funcName = `${module}-${subDir}`;

      // 获取函数目录最新修改时间
      const latestMtime = getDirMtime(funcPath);

      functions.push({
        name: funcName,
        path: funcPath,
        module,
        mtime: latestMtime
      });
    }
  }

  return functions;
}

// 获取目录下所有文件的最新的修改时间
function getDirMtime(dirPath) {
  let latest = 0;

  function walk(dir) {
    try {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const filePath = path.join(dir, file);
        try {
          const stat = fs.statSync(filePath);
          if (stat.isDirectory()) {
            // 跳过 node_modules
            if (file !== 'node_modules') {
              walk(filePath);
            }
          } else {
            if (stat.mtimeMs > latest) {
              latest = stat.mtimeMs;
            }
          }
        } catch (e) {
          // 跳过无法访问的文件
        }
      }
    } catch (e) {
      // 跳过无法访问的目录
    }
  }

  walk(dirPath);
  return latest;
}

// 读取部署缓存
function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const content = fs.readFileSync(CACHE_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (e) {
    // 忽略
  }
  return { deployed: {}, lastDeploy: null };
}

// 保存部署缓存
function saveCache(cache, functions) {
  const deployed = {};
  for (const func of functions) {
    deployed[func.name] = {
      mtime: func.mtime,
      deployedAt: new Date().toISOString()
    };
  }

  cache.deployed = deployed;
  cache.lastDeploy = new Date().toISOString();

  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf8');
}

// 部署单个函数
function deployFunction(funcName, funcPath) {
  try {
    // 使用 --dir 参数确保包含 node_modules
    execSync(`tcb fn deploy ${funcName} --dir "${funcPath}" --force`, {
      encoding: 'utf-8',
      cwd: path.resolve('.'),
      stdio: 'pipe'
    });
    return { success: true };
  } catch (err) {
    // 命令返回非0，但需要检查输出判断是否成功
    const output = err.stdout || err.stderr || '';
    // 如果包含成功信息，也视为成功
    if (output.includes('成功') || output.includes('完成') || output.includes('update')) {
      return { success: true };
    }
    return { success: false, error: output.substring(0, 200) };
  }
}

// 主函数
function main() {
  console.log('🔍 开始检测云函数变更...\n');

  // 加载缓存
  const cache = loadCache();
  const localFunctions = getAllLocalFunctions();

  console.log(`📁 本地函数数量: ${localFunctions.length}`);
  console.log(`📋 上次部署: ${cache.lastDeploy || '从未部署'}`);
  console.log('');

  const toDeploy = [];
  const unchanged = [];

  for (const func of localFunctions) {
    const deployed = cache.deployed[func.name];

    if (!deployed) {
      // 从未部署过
      toDeploy.push({ ...func, reason: '新增' });
    } else {
      // 使用 Math.abs 进行浮点数比较，避免精度问题
      // 如果差异大于1毫秒，认为文件有变化
      const timeDiff = func.mtime - deployed.mtime;
      if (Math.abs(timeDiff) > 1) {
        toDeploy.push({ ...func, reason: '已修改' });
      } else {
        unchanged.push(func.name);
      }
    }
  }

  // 显示汇总
  console.log('='.repeat(50));
  console.log(`📦 待部署函数 (${toDeploy.length}个):`);
  console.log('='.repeat(50));

  if (toDeploy.length > 0) {
    for (const { name, reason } of toDeploy) {
      console.log(`  • ${name} [${reason}]`);
    }
  } else {
    console.log('  (无)');
  }

  console.log('\n' + '-'.repeat(50));
  console.log(`✓ 无变化函数 (${unchanged.length}个):`);

  if (unchanged.length > 0) {
    for (let i = 0; i < unchanged.length; i += 5) {
      const chunk = unchanged.slice(i, i + 5).join(', ');
      console.log(`  ${chunk}`);
    }
  }

  console.log('='.repeat(50));

  if (toDeploy.length === 0) {
    console.log('\n✅ 所有函数已是最新，无需部署！');
    return;
  }

  console.log(`\n⚠️ 即将部署 ${toDeploy.length} 个云函数...\n`);

  let success = 0;
  let failed = 0;

  for (let i = 0; i < toDeploy.length; i++) {
    const { name } = toDeploy[i];
    console.log(`[${i + 1}/${toDeploy.length}] 📤 部署云函数: ${name}`);

    const result = deployFunction(name, toDeploy[i].path);

    if (result.success) {
      console.log(`  ✅ 部署成功`);
      success++;
    } else {
      console.log(`  ❌ 部署失败: ${result.error}`);
      failed++;
    }
    console.log('');
  }

  // 更新缓存
  if (success > 0) {
    saveCache(cache, localFunctions);
    console.log('💾 部署记录已更新\n');
  }

  console.log('='.repeat(50));
  console.log(`📊 部署完成: 成功 ${success} 个, 失败 ${failed} 个`);
  console.log('='.repeat(50));
}

// 执行
main();
