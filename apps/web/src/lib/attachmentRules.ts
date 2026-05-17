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

const ATTACHMENT_EXTENSION_BY_MIME_TYPE = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/bmp", "bmp"],
  ["image/gif", "gif"],
  ["image/webp", "webp"]
]);

export interface SelectedAttachment {
  name: string;
  message: string;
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

export function createSelectedAttachment(file: File): SelectedAttachment {
  const extension = getAttachmentExtensionFromFile(file);

  return {
    name: getAttachmentDisplayName(file, extension),
    message: SUPPORTED_ATTACHMENT_EXTENSIONS.has(extension)
      ? "附件上传暂未接入当前通道"
      : "暂不支持该附件类型"
  };
}
