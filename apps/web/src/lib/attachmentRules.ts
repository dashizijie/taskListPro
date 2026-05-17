export const SUPPORTED_ATTACHMENT_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "bmp",
  "gif",
  "webp",
  "ppt",
  "pptx",
  "txt",
  "xls",
  "xlsx",
  "doc",
  "docx",
  "pdf",
  "csv",
  "md"
]);

export const ATTACHMENT_ACCEPT_VALUE = Array.from(SUPPORTED_ATTACHMENT_EXTENSIONS)
  .map((extension) => `.${extension}`)
  .join(",");

export type AttachmentPreviewStrategy =
  | "image"
  | "pdf"
  | "text"
  | "office"
  | "download";

const ATTACHMENT_EXTENSION_BY_MIME_TYPE = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/bmp", "bmp"],
  ["image/gif", "gif"],
  ["image/webp", "webp"]
]);

const IMAGE_ATTACHMENT_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "bmp",
  "gif",
  "webp"
]);

const TEXT_ATTACHMENT_EXTENSIONS = new Set(["txt", "csv", "md"]);

const OFFICE_ATTACHMENT_EXTENSIONS = new Set([
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "doc",
  "docx"
]);

export interface SelectedAttachment {
  canAttachToTask: boolean;
  name: string;
  message: string;
  previewLabel: string;
  previewPlaceholder: string;
  previewStrategy: AttachmentPreviewStrategy;
}

function getAttachmentExtension(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");

  if (dotIndex <= 0 || dotIndex === fileName.length - 1) {
    return "";
  }

  return fileName.slice(dotIndex + 1).toLowerCase();
}

function getAttachmentExtensionFromFile(file: File) {
  const extension = getAttachmentExtension(file.name);

  if (extension.length > 0) {
    return extension;
  }

  return ATTACHMENT_EXTENSION_BY_MIME_TYPE.get(file.type.toLowerCase()) ?? "";
}

function getAttachmentDisplayName(file: File, extension: string) {
  if (file.name.trim().length > 0) {
    return file.name;
  }

  if (file.type.toLowerCase().startsWith("image/") && extension.length > 0) {
    return `粘贴图片.${extension}`;
  }

  return "粘贴文件";
}

function getAttachmentPreviewLabel(strategy: AttachmentPreviewStrategy) {
  switch (strategy) {
    case "image":
      return "图片预览";
    case "pdf":
      return "PDF 预览";
    case "text":
      return "文本预览";
    case "office":
      return "在线查看";
    case "download":
      return "下载";
  }
}

function getAttachmentPreviewPlaceholder(strategy: AttachmentPreviewStrategy) {
  switch (strategy) {
    case "image":
      return "图片预览将在附件上传接入后显示。";
    case "pdf":
      return "PDF 预览将在附件上传接入后显示。";
    case "text":
      return "文本预览将在文件读取接入后显示。";
    case "office":
      return "Office 在线查看将在链接生成后启用。";
    case "download":
      return "该类型暂不提供页内预览，请等待下载通道接入。";
  }
}

export function createSelectedAttachment(file: File): SelectedAttachment {
  const extension = getAttachmentExtensionFromFile(file);
  const previewStrategy = getAttachmentPreviewStrategy(file);

  return {
    canAttachToTask: SUPPORTED_ATTACHMENT_EXTENSIONS.has(extension),
    name: getAttachmentDisplayName(file, extension),
    message: SUPPORTED_ATTACHMENT_EXTENSIONS.has(extension)
      ? "附件已添加到任务"
      : "暂不支持该附件类型",
    previewLabel: getAttachmentPreviewLabel(previewStrategy),
    previewPlaceholder: getAttachmentPreviewPlaceholder(previewStrategy),
    previewStrategy
  };
}

export function getAttachmentPreviewStrategy(
  file: File
): AttachmentPreviewStrategy {
  const extension = getAttachmentExtensionFromFile(file);
  const mimeType = file.type.toLowerCase();

  if (IMAGE_ATTACHMENT_EXTENSIONS.has(extension) || mimeType.startsWith("image/")) {
    return "image";
  }

  if (extension === "pdf" || mimeType === "application/pdf") {
    return "pdf";
  }

  if (TEXT_ATTACHMENT_EXTENSIONS.has(extension) || mimeType.startsWith("text/")) {
    return "text";
  }

  if (OFFICE_ATTACHMENT_EXTENSIONS.has(extension)) {
    return "office";
  }

  return "download";
}
