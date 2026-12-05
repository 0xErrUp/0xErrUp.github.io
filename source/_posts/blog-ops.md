---
title: blog ops
date: 2026-04-06 16:21:54
tags:
---

### 搭建个人博客
#### 摘要
    hexo vps cloudflare nginx 域名 
    
#### 环境准备
    可以参照 hexo 的官方文档：
    需要先安装 nodejs 环境，访问 nodejs 的官网，按照官方脚本操作即可, 本地为 vm ubuntu24 的虚拟机：
```shell
# Download and install nvm:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.4/install.sh | bash
# in lieu of restarting the shell
\. "$HOME/.nvm/nvm.sh"
# Download and install Node.js:
nvm install 24
# Verify the Node.js version:
node -v # Should print "v24.14.1".
# Verify npm version:
npm -v # Should print "11.11.0".
```
    再安装 hexo 以及初始化第一个测试项目：
```shell
npm install -g hexo-cli
hexo init
hexo server 
```
    访问 ubuntuIP:4000 可以看到 hexo 官方初始化文档

#### theme 配置 
    访问 hexo 的 themes 商店，找个自己喜欢的 clone 即可
```shell
    git clone https://github.com/zchengsite/hexo-theme-oranges.git themes/oranges
    hexo g
    hexo s
```