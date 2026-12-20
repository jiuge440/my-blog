// 一键发布：生成网站 + 把源码同步到 GitHub，Cloudflare 会自动上线
// 不需要手动敲命令，双击「一键发布.bat」即可
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const REPO = 'jiuge440/my-blog';
const GH_CANDIDATES = ['C:\\Program Files\\GitHub CLI\\gh.exe', 'gh'];
const GH = GH_CANDIDATES.find(p => p === 'gh' || fs.existsSync(p)) || 'gh';

const SKIP = new Set([
  'node_modules', 'public', '.git', '.DS_Store',
  '_payload.json', '_sync_tmp.mjs', '_upload_tmp.mjs', '_upload.sh', '_ghpayloads'
]);

function gh(args, input) {
  return execFileSync(GH, args, {
    cwd: ROOT, encoding: 'utf8', input,
    maxBuffer: 32 * 1024 * 1024,
    stdio: input ? ['pipe', 'pipe', 'pipe'] : ['ignore', 'pipe', 'pipe']
  });
}

// GitHub 内容 API 里的 sha 就是 git blob 的 sha1，本地可以自己算
function blobSha(buf) {
  const h = crypto.createHash('sha1');
  h.update(`blob ${buf.length}\0`);
  h.update(buf);
  return h.digest('hex');
}

function walk(dir, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, rel));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

const encPath = rel => rel.split('/').map(encodeURIComponent).join('/');

async function main() {
  console.log('① 正在本地生成网站...');
  execFileSync(process.execPath, ['build.js'], { cwd: ROOT, stdio: 'inherit' });

  console.log('② 正在读取 GitHub 上的文件列表...');
  let remote;
  try {
    const tree = JSON.parse(gh(['api', `repos/${REPO}/git/trees/main?recursive=1`])).tree;
    remote = new Map(tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha]));
  } catch (e) {
    console.error('无法连接 GitHub，请确认网络正常、GitHub 命令行工具已安装。');
    console.error(e.message);
    return;
  }

  const local = walk(ROOT);
  const localSet = new Set(local);
  let uploaded = 0, deleted = 0;

  for (const rel of local) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    const sha = blobSha(buf);
    if (remote.get(rel) === sha) continue; // 内容没变，跳过
    const body = JSON.stringify({
      message: `update ${rel}`,
      content: buf.toString('base64'),
      branch: 'main',
      ...(remote.has(rel) ? { sha: remote.get(rel) } : {})
    });
    try {
      gh(['api', '-X', 'PUT', `repos/${REPO}/contents/${encPath(rel)}`, '--input', '-'], body);
      console.log(`   上传：${rel}`);
      uploaded++;
    } catch (e) {
      console.error(`   上传失败：${rel} — ${e.message.slice(0, 200)}`);
    }
  }

  // 本地删掉的文章，GitHub 上也删掉
  for (const rel of remote.keys()) {
    if (localSet.has(rel)) continue;
    if (rel.split('/').some(s => SKIP.has(s))) continue;
    try {
      gh(['api', '-X', 'DELETE', `repos/${REPO}/contents/${encPath(rel)}`,
        '-f', 'message=remove post', '-f', `sha=${remote.get(rel)}`, '-f', 'branch=main']);
      console.log(`   删除：${rel}`);
      deleted++;
    } catch (e) {
      console.error(`   删除失败：${rel} — ${e.message.slice(0, 200)}`);
    }
  }

  console.log(`③ 完成：上传 ${uploaded} 个文件，删除 ${deleted} 个文件。`);
  if (uploaded + deleted === 0) {
    console.log('   没有改动，网站已经是最新状态。');
  } else {
    console.log('   Cloudflare 正在自动重新构建，约 1 分钟后线上更新。');
  }
  console.log('   线上地址：https://my-blog-eao.pages.dev');
}

main().catch(e => { console.error('出错了：' + e.message); });
