// MathJax 已经生成最终 HTML/SVG。将其作为一个静态字符串传给 v-html，
// 避免 Vue 再为每个公式内部的大量 SVG 路径构建 AST 和渲染代码。
// 内容仅来自站点构建时的 MathJax 输出，不接受浏览器输入。
export function staticMathPlugin(md) {
  for (const [rule, tag] of [['math_inline', 'span'], ['math_block', 'div']]) {
    const render = md.renderer.rules[rule]
    if (!render) continue
    md.renderer.rules[rule] = (...args) => {
      const html = render(...args)
      const expression = md.utils.escapeHtml(JSON.stringify(html))
      return `<${tag} class="static-math" v-html="${expression}"></${tag}>` +
        (rule === 'math_block' ? '\n' : '')
    }
  }
}
