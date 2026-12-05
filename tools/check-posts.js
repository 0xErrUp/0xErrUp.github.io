#!/usr/bin/env node
// 文章发布前检查：按 AGENTS.md 里的写作规范扫描 source/ 下的 Markdown。
// 用法：
//   npm run check:posts               检查本站的 source/ 目录
//   node tools/check-posts.js <目录>   检查指定目录（自测或临时用）
// 发现问题时逐条列出 文件:行号:列号，并以退出码 1 结束。
// 确属误报的行，可在该行或上一行加 <!-- check-posts: ignore --> 跳过。
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, 'source');
const IGNORE_MARK = 'check-posts: ignore';

// 明显的占位符不算敏感信息
const PLACEHOLDER = /<[^>]*>|\$[A-Za-z{(]|\p{Script=Han}|x{3,}|example|your|\*\*\*/iu;

// 从站点配置里读出真实的站名、作者和地址，文章里不允许出现它们。
// 这样规范文件和这个脚本本身都不必写下这些真实值。
function identityStrings() {
  const topLevel = /^(?:title|author|url):\s*(.+?)\s*(?:#.*)?$/;
  const infoBlock = /^ {2}(?:title|author|url):\s*(.+?)\s*(?:#.*)?$/;
  const values = [
    ...readValues(path.join(ROOT, '_config.yml'), topLevel),
    ...readValues(path.join(ROOT, '_config.redefine.yml'), infoBlock),
  ];

  const result = new Set();
  for (const value of values) {
    if (value.length < 3 || /[<>]/.test(value)) continue;
    result.add(value.toLowerCase());

    // <用户名>.github.io 这种地址，前面的用户名同样不允许出现
    const label = value.match(/^https?:\/\/([^.]+)\.github\.io/i);
    if (label) result.add(label[1].toLowerCase());
  }
  return [...result];
}

function readValues(file, pattern) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.match(pattern))
    .filter((match) => match && !/^[[{]/.test(match[1].trim()))
    .map((match) => match[1].trim().replace(/^['"]|['"]$/g, ''));
}

function buildRules() {
  return [
    { name: '第一人称', regex: /我/ },
    ...identityStrings().map((value) => ({
      name: '真实身份信息',
      regex: new RegExp(escapeRegExp(value), 'i'),
    })),
    {
      name: '邮箱',
      regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
      skip: (match) =>
        /^git@/i.test(match[0]) ||
        /@(?:example\.(?:com|org|net)|users\.noreply\.github\.com)$/i.test(
          match[0]
        ),
    },
    {
      name: 'IP 地址',
      regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/,
    },
    {
      name: '本机路径或系统用户名',
      regex: /\/(?:home|Users)\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\/,
    },
    { name: '手机号', regex: /(?<!\d)1[3-9]\d{9}(?!\d)/ },
    {
      name: '密钥或令牌',
      regex:
        /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}|\bgithub_pat_[A-Za-z0-9_]{16,}|\bsk-[A-Za-z0-9]{16,}|\bAKIA[0-9A-Z]{16}\b/,
    },
    {
      name: '疑似凭据',
      regex:
        /\b(?:password|passwd|pwd|secret|token|api[_-]?key|client[_-]?secret)\s*[:：=]\s*["']?([^\s"'#]+)/i,
      // 值是占位符、变量引用，或 GitHub Actions 权限关键字（如 id-token: write）时不算
      skip: (match) =>
        PLACEHOLDER.test(match[0]) ||
        /^(?:read|write|none|true|false)$/i.test(match[1]),
    },
  ];
}

function listMarkdown(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // 以 _ 开头的目录里，Hexo 只发布 _posts
      if (entry.name.startsWith('_') && entry.name !== '_posts') return [];
      return listMarkdown(full);
    }
    return entry.name.endsWith('.md') ? [full] : [];
  });
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 仓库内的文件显示相对路径，仓库外的（自测目录）显示绝对路径
function display(file) {
  const relative = path.relative(process.cwd(), file);
  return relative.startsWith('..') ? file : relative;
}

function main() {
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`目录不存在：${SOURCE_DIR}`);
    process.exit(2);
  }

  const rules = buildRules();
  const files = listMarkdown(SOURCE_DIR);
  const problems = [];

  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const ignored = [lines[index - 1], line].some(
        (text) => text && text.includes(IGNORE_MARK)
      );
      if (ignored) return;

      for (const rule of rules) {
        const match = rule.regex.exec(line);
        if (!match) continue;
        if (rule.skip && rule.skip(match)) continue;
        problems.push(
          `${display(file)}:${index + 1}:${match.index + 1} [${rule.name}] ${line.trim().slice(0, 80)}`
        );
      }
    });
  }

  if (problems.length) {
    console.error(
      `检查了 ${files.length} 个文件，发现 ${problems.length} 处问题（规范见 AGENTS.md）：`
    );
    problems.forEach((problem) => console.error(`  ${problem}`));
    process.exit(1);
  }
  console.log(`检查通过：${files.length} 个文件，未发现问题。`);
}

main();
