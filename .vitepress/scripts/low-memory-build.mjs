// 服务端包只用于生成 HTML，构建完成即删除，无须为它执行耗内存的摇树优化。
// 客户端仍保留默认的 tree-shaking 和压缩，避免增大实际部署的 JS。
export function lowMemoryBuildPlugin() {
  return {
    name: 'momowiki:low-memory-build',
    apply: 'build',
    config(config) {
      if (config.build?.ssr) {
        return { build: { rollupOptions: { treeshake: false } } }
      }
    }
  }
}
