export function JsonLd({ data }: { data: Record<string, unknown> }) {
  // 服务端直接输出原生 JSON-LD 脚本，抓取页面时无需运行客户端 JavaScript。
  // 序列化后转义每个小于号，防止文本中的 </script> 提前结束 HTML 标签，解析 JSON 后仍可还原原值。
  const json = JSON.stringify(data).replace(/</g, '\\u003c')

  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}
