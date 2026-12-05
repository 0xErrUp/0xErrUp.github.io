---
title: Blog Ops：从零搭建 Hexo 个人博客（GitHub Pages + Redefine）
date: 2026-04-06 16:21:54
categories:
  - ops
tags:
  - Hexo
  - GitHub Pages
  - Redefine
  - 博客
---

这篇文章记录从零搭建一个 Hexo 个人博客的全过程：准备环境、初始化 Hexo、部署到 GitHub Pages、修改站点配置、更换主题并做个性化配置，最后是日常写作和发布的流程，以及常见问题和解决方法。

## 整体思路

- **写作**：用 Markdown 写文章，Hexo 负责把文章和主题渲染成纯静态网页。
- **托管**：站点源码放在 GitHub 仓库里，用 git 管理。
- **部署**：每次 `git push`，GitHub Actions 自动构建，再发布到 GitHub Pages。

全程免费，不需要自己买服务器和域名，以后想用自己的域名也可以随时绑定。

部署部分按照 Hexo 官方文档的 GitHub Actions 方案进行，官方原文在这里：[在 GitHub Pages 上部署 Hexo](https://hexo.io/docs/github-pages)。

## 一、环境准备

以 Ubuntu 24.04 为例。Hexo 依赖 Node.js，推荐用 nvm 来安装和管理 Node 版本，以后升级方便。

```bash
# 安装 nvm（版本号以 nvm 官方 README 为准）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.4/install.sh | bash
# 让当前终端立即生效，不用重开
\. "$HOME/.nvm/nvm.sh"
# 安装 Node.js
nvm install 24
node -v   # v24.14.1
npm -v    # 11.11.0
```

记下 Node 的大版本号（这里是 24），后面写 GitHub Actions 配置时要和它保持一致。

然后安装 Hexo 的命令行工具：

```bash
npm install -g hexo-cli
```

## 二、初始化站点

```bash
hexo init blog
cd blog
npm install
hexo server
```

浏览器打开 <http://localhost:4000>，能看到默认的 Hello World 页面，说明环境没问题。按 Ctrl+C 停止服务。

几个主要目录和文件的作用：

| 路径 | 作用 |
|---|---|
| `_config.yml` | 站点配置：标题、作者、语言、用哪个主题等 |
| `source/_posts/` | 文章，每篇一个 Markdown 文件 |
| `source/` 下的其他文件 | 图片等静态资源，会原样发布到网站上 |
| `themes/` | 用 git clone 方式安装的主题放在这里 |
| `scaffolds/` | `hexo new` 生成文章时用的模板 |
| `public/` | `hexo generate` 生成的网页，不提交到 git |

## 三、部署到 GitHub Pages

GitHub Pages 可以为每个账号免费托管一个静态网站。仓库名叫 `<用户名>.github.io`，网站地址就是 `https://<用户名>.github.io`。

### 1. 配置 SSH

本地和 GitHub 之间通过 SSH 通信，没有密钥的话先生成一把：

```bash
ssh-keygen -t ed25519 -C "你的邮箱"
# 连按回车，使用默认路径和空密码即可
cat ~/.ssh/id_ed25519.pub
```

复制输出的那一整行，打开 <https://github.com/settings/ssh/new>，Key type 选 Authentication Key，粘贴后保存。然后测试连接：

```bash
ssh -T git@github.com
```

第一次连接会要求确认 GitHub 的主机指纹，可以和[官方公布的指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)核对一下。看到下面这句话就说明配置成功：

```text
Hi <用户名>! You've successfully authenticated, but GitHub does not provide shell access.
```

### 2. 创建仓库

在 GitHub 上新建一个仓库：

- **名字**：`<用户名>.github.io`
- **可见性**：Public。免费账号的 Pages 只能从公开仓库发布。
- **哈希算法**：保持默认的 SHA-1，原因见文末“常见问题与解决方法”。
- **其他**：不要勾选 README、.gitignore、License，保持空仓库，稍后直接推送。

### 3. 把站点推上去

在站点目录里执行：

```bash
git init -b main
git config user.name "<用户名>"
git config user.email "<GitHub 的 noreply 邮箱>"
git add .
git commit -m "initial commit"
git remote add origin git@github.com:<用户名>/<用户名>.github.io.git
git push -u origin main
```

提交身份只设在这个仓库里，不影响全局。noreply 邮箱可以在 GitHub 的 Settings → Emails 页面找到，用它可以避免真实邮箱出现在公开的提交记录里。

`hexo init` 生成的 `.gitignore` 已经忽略了 `public/`、`node_modules/` 和 `db.json`，所以提交进去的只有源码。

### 4. 把 Pages 的来源设为 GitHub Actions

打开仓库的 **Settings → Pages**，把 **Build and deployment** 下的 **Source** 改成 **GitHub Actions** 并保存。

### 5. 添加 workflow

在本地站点目录里新建 `.github/workflows/pages.yml`。`.github` 是以点开头的隐藏目录，`hexo init` 生成的目录里已经有它，里面放着一个 `dependabot.yml`。

下面的内容出自 Hexo 官方文档，只需要把 Node 版本改成与自己电脑一致的大版本：

```yaml
name: Pages

on:
  push:
    branches:
      - main # default branch

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
          # If your repository depends on submodule, please see: https://github.com/actions/checkout
          submodules: recursive
      - name: Use Node.js 24
        uses: actions/setup-node@v4
        with:
          # Examples: 20, 18.19, >=16.20.2, lts/Iron, lts/Hydrogen, *, latest, current, node
          # Ref: https://github.com/actions/setup-node#supported-version-syntax
          node-version: "24"
      - name: Cache NPM dependencies
        uses: actions/cache@v4
        with:
          path: node_modules
          key: ${{ runner.OS }}-npm-cache
          restore-keys: |
            ${{ runner.OS }}-npm-cache
      - name: Install Dependencies
        run: npm install
      - name: Build
        run: npm run build
      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./public

  deploy:
    needs: build
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

> 这份配置来自 Hexo 官方文档的[在 GitHub Pages 上部署 Hexo](https://hexo.io/docs/github-pages)，采用 CC BY 4.0 许可。

它做的事情是：每次有代码推送到 `main` 分支，GitHub 就在它的服务器上拉取代码、安装依赖、执行 `hexo generate`，再把生成的 `public/` 目录发布出去。构建完全在 GitHub 上完成，本地不需要把生成的网页提交到仓库。

### 6. 推送并访问

提交这个文件并推送，然后打开仓库的 **Actions** 标签页，能看到一个叫 Pages 的任务正在运行。全部变成绿色对勾后，访问 `https://<用户名>.github.io` 就能看到博客了。

以后发布新内容也只是 `git push`，不再需要本地执行 `hexo g` 和 `hexo d`。

## 四、站点配置

打开 `_config.yml`，把默认值换成自己的信息。需要改动的几项如下，`<name>` 和 `<用户名>` 换成实际内容：

```yaml
title: <name>
subtitle: ''
description: <name> 的个人博客
keywords: <name>, Blog, 博客
author: <name>
language: zh-CN

url: https://<用户名>.github.io
permalink: :year/:month/:day/:title/
```

- `language` 改成 `zh-CN` 之后，主题界面的文案会变成中文。
- `url` 要填网站的正式地址，RSS、分享卡片等地方会用到。
- `permalink` 是文章网址的格式，上面这种会生成 `/2026/04/06/blog-ops/` 这样的地址，最后一段就是文章的文件名。

## 五、更换主题

Hexo 的主题可以在[主题商店](https://hexo.io/themes/)里挑，安装方式有两种：

- **git clone 到 `themes/` 目录**：方便直接改主题源码，但更新时要手动拉取。
- **npm 安装**：一条命令就能安装，以后用 `npm update` 升级，GitHub Actions 构建时也会自动装上。

下面以 [Redefine](https://github.com/EvanNotFound/hexo-theme-redefine) 为例，它简洁、功能全，[文档](https://redefine-docs.ohevan.com)也清楚。

### 1. 安装并启用

```bash
npm install hexo-theme-redefine@latest
```

然后把 `_config.yml` 里的 `theme` 改成 `redefine`，再在站点根目录新建 `_config.redefine.yml`。这个文件只写要改的项，没写的自动沿用主题的默认值。一份完整的示例如下，`<name>` 和 `<用户名>` 换成实际内容：

```yaml
info:
  title: <name>
  subtitle: 个人博客
  author: <name>
  url: https://<用户名>.github.io

defaults:
  avatar: /images/avatar.jpg
  favicon: /images/favicon.png

home_banner:
  title: <name>
  image:
    light: /images/banner.png
    dark: /images/banner.png

navbar:
  links:
    Home:
      path: /
      icon: fa-regular fa-house
    Archives:
      path: /archives
      icon: fa-regular fa-archive

home:
  sidebar:
    links:
      Archives:
        path: /archives
        icon: fa-regular fa-archive

articles:
  word_count:
    enable: false

comment:
  enable: false

footer:
  start: 2026/12/05 00:00:00

global:
  open_graph:
    image:
    description:
```

这个文件是一定要写的，因为主题自带的默认配置里填的是主题作者自己的信息：标题是 "Theme Redefine"，作者是 "The Redefine Team"，建站时间是 2022 年，评论系统还指向一个示例服务器。不覆盖的话，这些都会原样显示在网站上。

各配置项说明如下。

### 2. 横幅背景图

把图片放到 `source/images/` 目录下，然后在 `home_banner.image` 里指定明暗模式各用哪张，两张填同一个也可以。首页横幅上的大标题由 `home_banner.title` 设置。

主题自带的默认背景只有一组（明暗各一张），想换别的只能用自己的图。建议用宽度 1920 以上的横版大图，否则在大屏幕上会模糊。

### 3. 头像和标签页图标

头像显示在首页侧边栏和每篇文章标题旁边的作者信息里，由 `defaults.avatar` 指定；浏览器标签页上的小图标由 `defaults.favicon` 指定。

头像会被强制显示成 80×80 的正方形，所以图片本身最好是正方形。如果原图不是正方形（比如 16:9 的插画），先用图片工具以主体为中心裁出一个正方形（512×512 就够了），再拿来做头像，这样既不会变形，文件也只有几十 KB。

### 4. 标签页标题

Redefine 在首页的浏览器标签上固定显示“站点标题 - 副标题”，副标题留空时还会回退成主题作者的口号，光改配置去不掉。如果只想显示站名，可以在站点根目录新建 `scripts/home-title.js`，在页面渲染之后改写 `<title>`：

```js
'use strict';

hexo.extend.filter.register('after_render:html', (html) => {
  const siteTitle =
    (hexo.theme.config.info && hexo.theme.config.info.title) ||
    hexo.config.title;
  if (!siteTitle) return html;

  // 只匹配首页那种“标题 - 副标题”形式的 <title>，文章页的“文章名 | 标题”不受影响
  const pattern = new RegExp(
    `<title>(\\s*)${escapeRegExp(siteTitle)}\\s*-\\s*[^<]*</title>`
  );
  return html.replace(pattern, `<title>$1${siteTitle}</title>`);
});

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
```

Hexo 会自动加载站点 `scripts/` 目录下的脚本。注册时用的 `after_render:html` 是 Hexo 8 的写法，网上不少资料里还是旧写法 `after_render_html`，那样注册的过滤器不会被执行。这段脚本只处理首页那种“标题 - 副标题”形式的标题，文章页的“文章名 | 站点标题”不受影响。`info.subtitle` 仍然留在配置里，只是不会再出现在标签页上。

### 5. 其他常改的选项

| 想改什么 | 配置项 |
|---|---|
| 主题色（按钮、链接的强调色） | `colors.primary` |
| 导航栏左上角的 logo | `defaults.logo` |
| 顶部导航和侧边栏的菜单 | `navbar.links`、`home.sidebar.links` |
| 字体 | `global.fonts` |
| 默认使用深色还是浅色模式 | `colors.default_mode` |
| 代码块的风格和配色 | `articles.code_block` |
| 文章目录、版权声明 | `articles.toc`、`articles.copyright` |
| 页脚的建站时间、备案号 | `footer` |
| 评论系统（giscus、waline、gitalk 等） | `comment` |
| 搜索、RSS、Mermaid 图 | `plugins`、`navbar.search`（需要另外安装对应插件） |

另外，About、Friends、Tags 这类菜单项，需要先用 `hexo new page 页面名` 建好对应的页面，再挂到菜单上，否则点进去是 404。

## 六、日常写作和发布

新建一篇文章：

```bash
hexo new "my-new-post"
```

它会在 `source/_posts/` 下生成 `my-new-post.md`，开头的 front matter 里 `date` 一定要保留。文章的网址由文件名决定，所以文件名建议用英文，中文标题写在 `title` 里。

默认生成的示例文章 `source/_posts/hello-world.md` 不需要的话，直接删掉。

写的时候用 `hexo server` 在本地预览，保存后它会自动重新生成，刷新浏览器就能看到。写完之后发布：

```bash
git add .
git commit -m "发布新文章"
git push
```

推送后等一两分钟，GitHub Actions 构建完成，文章就上线了。

## 七、常见问题与解决方法

### 1. 拉取或推送时报错：mismatched algorithms

**现象**

```text
fatal: mismatched algorithms: client sha1; server sha256
```

**原因**：GitHub 允许在新建仓库时选择哈希算法。如果仓库选的是 SHA-256，而本地 `git init` 默认创建的是 SHA-1 仓库，两边对不上，拉取和推送都会失败。SHA-256 截至 2026 年 12 月初还是[公开预览功能](https://blog.github.com/changelog/2026-12-03-sha-256-git-repositories-are-now-in-public-preview)，并且仓库创建之后不能再修改哈希算法。

**解决方法**：删除仓库，按默认的 SHA-1 重新创建。个人博客没有必要使用 SHA-256。

### 2. 文章的网址每次部署都会变

**现象**：同一篇文章，本地生成的网址和线上的不一样，线上每次部署后的网址也不同。

**原因**：文章的 front matter 里没有 `date`。这时 Hexo 会用文件的创建时间，本地看起来一切正常，但 GitHub Actions 每次都是全新签出代码，创建时间每次都不一样。

**解决方法**：每篇文章的 front matter 里都写明 `date`。

### 3. 推送后仓库里多出一个 dependabot 分支和一个 PR

**现象**：推送之后仓库里多出一个 `dependabot/...` 分支，并附带一个 PR。

**原因**：`hexo init` 自带的 `.github/dependabot.yml` 会每天检查依赖有没有新版本，有就自动建分支提 PR。它和部署无关。

**解决方法**：不需要这个功能的话，删掉 `.github/dependabot.yml`。如果要合并它提的 PR，合并之后要在本地 `git pull` 一次，否则下次推送会因为落后于远端被拒绝。

### 4. 推送被拒绝：有文件超过 100 MB

**现象**：`git push` 被拒绝，提示有文件超过了大小限制。

**原因**：GitHub 不接受单个超过 100 MB 的文件。

**解决方法**：把大文件移出仓库。另外要注意 `source/` 目录下的所有文件都会被发布到网站上，而仓库是公开的，密码、私钥之类的信息不要写进任何配置文件。

## 参考链接

- [Hexo 官方文档：在 GitHub Pages 上部署 Hexo](https://hexo.io/docs/github-pages)，本文部署部分的依据
- [Hexo 官方文档：配置](https://hexo.io/zh-cn/docs/configuration)
- [Hexo 主题商店](https://hexo.io/themes/)
- [Redefine 主题文档](https://redefine-docs.ohevan.com)
- [GitHub 文档：通过 SSH 连接 GitHub](https://docs.github.com/en/authentication/connecting-to-github-with-ssh)
- [GitHub 文档：GitHub 的 SSH 主机指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)
- [GitHub 文档：GitHub Pages 的限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [GitHub Changelog：SHA-256 仓库进入公开预览](https://blog.github.com/changelog/2026-12-03-sha-256-git-repositories-are-now-in-public-preview)
