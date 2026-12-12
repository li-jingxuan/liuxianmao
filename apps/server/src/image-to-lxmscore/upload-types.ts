/** 已经收完文件内容的单页，等整个表单解析成功后再确认图片格式。 */
export interface PendingImage {
  /** 按文件在表单中的顺序从 1 编号，后续错误响应沿用此页码。 */
  pageNumber: number
  /** 这一页上传的原始文件字节，完整解码只用于校验，成功后仍使用原图。 */
  data: Buffer
}
