// 博客构建脚本：把 content 里的 Markdown 变成 public 里的完整网站
// 用法：在博客目录打开终端，运行 node build.js

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONTENT = path.join(ROOT, 'content');
const PUBLIC = path.join(ROOT, 'public');
const STATIC = path.join(ROOT, 'static');

const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const SITE = {
  ...CONFIG,
  dateFormat: (d) => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
};

// 转义 HTML 特殊字符，避免标题里的符号破坏页面
function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 把文章里的简单短代码变成图片 / 视频 / 购买按钮，再用 marked 渲染 Markdown
// 支持：@video(地址)、@image(地址 | 说明)、@buy(文字 | 链接)
function renderMarkdown(content) {
  // 先把代码块 / 行内代码藏起来，避免教程里的示例文字被当成短代码执行
  const stash = [];
  const masked = content.replace(/```[\s\S]*?```|`[^`\n]*`/g, m => {
    stash.push(m);
    return `\u0000STASH${stash.length - 1}\u0000`;
  });
  const expanded = masked.replace(/@(video|image|buy)\(([^)]*)\)/g, (_, kind, raw) => {
    const parts = raw.split('|').map(s => s.trim());
    const src = parts[0];
    if (!src) return '';

    if (kind === 'video') {
      // 哔哩哔哩：自动取出 BV 号，换成播放器嵌入
      const bv = src.match(/bilibili\.com\/video\/(BV[0-9A-Za-z]+)/);
      if (bv) {
        return `\n\n<div class="video-embed"><iframe src="https://player.bilibili.com/player.html?bvid=${bv[1]}&amp;page=1&amp;high_quality=1" title="视频" scrolling="no" frameborder="0" allowfullscreen="true" loading="lazy"></iframe></div>\n\n`;
      }
      // YouTube / 短链接
      const yt = src.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/);
      if (yt) {
        return `\n\n<div class="video-embed"><iframe src="https://www.youtube.com/embed/${yt[1]}" title="视频" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>\n\n`;
      }
      // 其余一律当作视频文件（本地 /videos/xxx.mp4 或外链 .mp4）
      return `\n\n<video class="post-video" controls preload="metadata" src="${esc(src)}">您的浏览器不支持视频播放，<a href="${esc(src)}">点此打开视频</a>。</video>\n\n`;
    }

    if (kind === 'image') {
      const caption = parts[1] || '';
      return `\n\n<figure class="post-figure"><img src="${esc(src)}" alt="${esc(caption)}" loading="lazy">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>\n\n`;
    }

    // @buy(文字 | 链接)
    const label = parts[1] ? src : '前往购买';
    const url = parts[1] ? parts[1] : src;
    return `<a class="buy-link" href="${esc(url)}" target="_blank" rel="nofollow noopener">${esc(label)} →</a>`;
  });
  const prepared = expanded.replace(/\u0000STASH(\d+)\u0000/g, (_, i) => stash[Number(i)]);
  return marked.parse(prepared);
}

// 读取所有文章，按日期倒序
function loadPosts() {
  const dir = path.join(CONTENT, 'posts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md'))
    .map(file => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const { data, content } = matter(raw);
      const slug = file.replace(/\.md$/, '');
      const date = data.date ? new Date(data.date) : new Date();
      const html = renderMarkdown(content);
      const plain = content.replace(/[#*`>\-\[\]()!]/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        slug, title: data.title || slug, date, tags: data.tags || [],
        summary: data.summary || plain.slice(0, 120), html, plain,
        url: `/posts/${slug}/`
      };
    })
    .sort((a, b) => b.date - a.date);
}

// 页面骨架
function layout(title, body) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title ? `${esc(title)} · ` : ''}${esc(SITE.title)}</title>
  <meta name="description" content="${esc(SITE.description)}">
  <link rel="stylesheet" href="/css/style.css">
  <link rel="alternate" type="application/rss+xml" title="${esc(SITE.title)}" href="/index.xml">
  ${SITE.analytics && SITE.analytics.token ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${esc(SITE.analytics.token)}"}'></script>` : ''}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="site-title" href="/">${esc(SITE.title)}</a>
      <nav class="site-nav">
        <a href="/">首页</a>
        <a href="/tags/%E6%95%B0%E7%A0%81%E6%97%A5%E5%B8%B8/">数码日常</a>
        <a href="/tags/%E5%A5%BD%E7%89%A9%E8%AE%B0%E5%BD%95/">好物记录</a>
        <a href="/tags/%E9%80%89%E8%B4%AD%E6%80%9D%E8%B7%AF/">选购思路</a>
        <a href="/tags/%E4%BD%BF%E7%94%A8%E6%8A%80%E5%B7%A7/">使用技巧</a>
        <a href="/about/">关于</a>
      </nav>
    </div>
  </header>
  <main class="container">
${body}
  </main>
  <footer class="site-footer">
    <div class="container footer-inner">
      <span>© ${new Date().getFullYear()} ${esc(SITE.author)}</span>
      <span class="footer-links"><a href="/search/">搜索</a><a href="/tags/">全部标签</a><a href="/posts/">所有文章</a><a href="/index.xml">RSS</a></span>
    </div>
  </footer>
</body>
</html>`;
}

// 文章列表项
function postItem(p) {
  const tags = p.tags.map(t => `<a class="tag" href="/tags/${encodeURIComponent(t)}/">${esc(t)}</a>`).join('');
  return `    <article class="post-item">
      <div class="post-meta"><time datetime="${p.date.toISOString().slice(0, 10)}">${SITE.dateFormat(p.date)}</time></div>
      <h2 class="post-title"><a href="${p.url}">${esc(p.title)}</a></h2>
      <p class="post-summary">${esc(p.summary)}</p>
      <div class="post-tags">${tags}</div>
    </article>`;
}

// 写文件，自动建目录
function write(rel, content) {
  const full = path.join(PUBLIC, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

// 生成整站
function build() {
  // 清空 public（逐文件删除，避免目录被预览服务器占用时删不掉）
  function clearDir(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { clearDir(full); fs.rmdirSync(full); }
      else fs.unlinkSync(full);
    }
  }
  clearDir(PUBLIC);
  fs.mkdirSync(PUBLIC, { recursive: true });

  const posts = loadPosts();

  // 静态资源（手写递归拷贝，避免 cpSync 在部分环境下崩溃）
  function copyDir(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      const s = path.join(src, entry.name);
      const d = path.join(dst, entry.name);
      if (entry.isDirectory()) copyDir(s, d);
      else fs.writeFileSync(d, fs.readFileSync(s));
    }
  }
  copyDir(STATIC, PUBLIC);

  // 首页
  const hero = `    <div class="hero">
      <h1>${esc(SITE.title)}</h1>
      <p class="hero-sub">${esc(SITE.description)}。不追新品，不堆参数，只写真正用得上的内容。</p>
      <div class="hero-cats">
        <a href="/tags/%E6%95%B0%E7%A0%81%E6%97%A5%E5%B8%B8/">数码日常</a>
        <a href="/tags/%E5%A5%BD%E7%89%A9%E8%AE%B0%E5%BD%95/">好物记录</a>
        <a href="/tags/%E9%80%89%E8%B4%AD%E6%80%9D%E8%B7%AF/">选购思路</a>
        <a href="/tags/%E4%BD%BF%E7%94%A8%E6%8A%80%E5%B7%A7/">使用技巧</a>
      </div>
    </div>
    <div class="section-title">最新文章</div>
    <div class="post-list">
${posts.slice(0, 5).map(postItem).join('\n')}
    </div>
    <p class="more-link"><a href="/posts/">查看全部文章 →</a></p>`;
  write('index.html', layout('', hero));

  // 文章列表页
  write('posts/index.html', layout('文章', `    <header class="page-header"><h1>文章</h1></header>
    <div class="post-list">
${posts.map(postItem).join('\n')}
    </div>`));

  // 每篇文章
  posts.forEach(p => {
    const tags = p.tags.map(t => `<a class="tag" href="/tags/${encodeURIComponent(t)}/">${esc(t)}</a>`).join('');
    write(`posts/${p.slug}/index.html`, layout(p.title, `    <article class="post">
      <header class="post-header">
        <h1>${esc(p.title)}</h1>
        <div class="post-meta"><time datetime="${p.date.toISOString().slice(0, 10)}">${SITE.dateFormat(p.date)}</time><span class="post-tags-inline">${tags}</span></div>
      </header>
      <div class="post-content">
${p.html}
      </div>
      ${SITE.giscus && SITE.giscus.repo ? `<div class="comments" id="comments"></div>
      <script src="https://giscus.app/client.js"
        data-repo="${esc(SITE.giscus.repo)}"
        data-repo-id="${esc(SITE.giscus.repoId)}"
        data-category="${esc(SITE.giscus.category)}"
        data-category-id="${esc(SITE.giscus.categoryId)}"
        data-mapping="${esc(SITE.giscus.mapping)}"
        data-reactions-enabled="1"
        data-emit-metadata="0"
        data-theme="light"
        data-lang="zh-CN"
        crossorigin="anonymous" async></script>` : ''}
    </article>`));
  });

  // 标签页
  const tagMap = {};
  posts.forEach(p => p.tags.forEach(t => (tagMap[t] ||= []).push(p)));
  const tagLinks = Object.keys(tagMap).sort().map(t =>
    `    <article class="post-item" style="border-bottom:none;padding-bottom:0;"><h2 class="post-title" style="font-size:1.15rem;"><a href="/tags/${encodeURIComponent(t)}/">${esc(t)}</a> <span style="color:var(--text-faint);font-size:0.8rem;font-weight:400;">${tagMap[t].length} 篇</span></h2></article>`).join('\n');
  write('tags/index.html', layout('标签', `    <header class="page-header"><h1>标签</h1></header>
    <div class="post-list" style="gap:20px;">
${tagLinks}
    </div>`));
  Object.entries(tagMap).forEach(([tag, list]) => {
    write(`tags/${encodeURIComponent(tag)}/index.html`, layout(`标签：${tag}`, `    <header class="page-header"><h1>${esc(tag)}</h1></header>
    <div class="post-list">
${list.map(postItem).join('\n')}
    </div>`));
  });

  // 关于页
  const aboutFile = path.join(CONTENT, 'about.md');
  if (fs.existsSync(aboutFile)) {
    const { content } = matter(fs.readFileSync(aboutFile, 'utf8'));
    write('about/index.html', layout('关于', `    <article class="post">
      <header class="post-header"><h1>关于</h1></header>
      <div class="post-content">
${renderMarkdown(content)}
      </div>
    </article>`));
  }

  // 搜索页
  write('search/index.html', layout('搜索', `    <header class="page-header"><h1>搜索</h1></header>
    <div class="search-box"><input type="search" id="search-input" placeholder="输入关键词搜索文章…" autocomplete="off"></div>
    <div id="search-results" class="post-list"></div>
    <p id="search-empty" class="empty-hint">输入关键词开始搜索，支持标题和正文。</p>
    <script src="/js/search.js"></script>`));

  // 搜索数据与脚本
  write('search-data.json', JSON.stringify(posts.map(p => ({ title: p.title, url: p.url, summary: p.plain, date: SITE.dateFormat(p.date) }))));
  const searchJs = `const input = document.getElementById('search-input');
const results = document.getElementById('search-results');
const empty = document.getElementById('search-empty');
let allPosts = [];
fetch('/search-data.json').then(r => r.json()).then(d => { allPosts = d; });
input.addEventListener('input', function () {
  const q = this.value.trim().toLowerCase();
  if (!q) { results.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  const hits = allPosts.filter(p => (p.title + ' ' + p.summary).toLowerCase().includes(q));
  results.innerHTML = hits.length
    ? hits.map(p => '<article class="post-item"><div class="post-meta">' + p.date + '</div><h2 class="post-title"><a href="' + p.url + '">' + p.title + '</a></h2><p class="post-summary">' + p.summary.slice(0, 120) + '…</p></article>').join('')
    : '<p class="empty-hint">没有找到相关文章。</p>';
});`;
  write('js/search.js', searchJs);

  // RSS
  const items = posts.slice(0, 10).map(p => `    <item>
      <title>${esc(p.title)}</title>
      <link>${SITE.baseURL.replace(/\/$/, '')}${p.url}</link>
      <guid>${SITE.baseURL.replace(/\/$/, '')}${p.url}</guid>
      <pubDate>${p.date.toUTCString()}</pubDate>
      <description>${esc(p.summary)}</description>
    </item>`).join('\n');
  write('index.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE.title)}</title>
    <link>${SITE.baseURL}</link>
    <description>${esc(SITE.description)}</description>
    <language>zh-CN</language>
${items}
  </channel>
</rss>`);

  console.log(`构建完成：${posts.length} 篇文章，输出到 public/`);
}

build();
