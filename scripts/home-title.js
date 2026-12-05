// 首页的浏览器标签只显示站点标题，不带“ - 副标题”。
// 主题模板在首页固定输出“标题 - 副标题”，而且副标题留空时会回退成主题作者自己的口号，
// 光靠配置做不到，所以在页面渲染出来之后改写 <title>。
// 注意过滤器名是 after_render:html（Hexo 8 的写法），旧写法 after_render_html 不会被执行。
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
