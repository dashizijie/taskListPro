import { describe, expect, it } from "vitest";

import {
  ATTACHMENT_ACCEPT_VALUE,
  createSelectedAttachment,
  getAttachmentPreviewStrategy
} from "./attachmentRules";

describe("attachmentRules", () => {
  it("exposes the supported attachment extensions as a file input accept value", () => {
    expect(ATTACHMENT_ACCEPT_VALUE).toBe(
      ".png,.jpg,.jpeg,.bmp,.gif,.webp,.ppt,.pptx,.txt,.xls,.xlsx,.doc,.docx,.pdf,.csv,.md"
    );
  });

  it("uses MIME type and a readable Chinese name for unnamed pasted images", () => {
    const file = new File(["image"], "", { type: "image/png" });

    expect(createSelectedAttachment(file)).toEqual({
      canAttachToTask: true,
      name: "粘贴图片.png",
      message: "附件已添加到任务",
      previewLabel: "图片预览",
      previewPlaceholder: "图片预览将在附件上传接入后显示。",
      previewStrategy: "image"
    });
  });

  it("returns the unsupported type message for unsupported file extensions", () => {
    const file = new File(["archive"], "归档包.zip", {
      type: "application/zip"
    });

    expect(createSelectedAttachment(file)).toEqual({
      canAttachToTask: false,
      name: "归档包.zip",
      message: "暂不支持该附件类型",
      previewLabel: "下载",
      previewPlaceholder: "该类型暂不提供页内预览，请等待下载通道接入。",
      previewStrategy: "download"
    });
  });

  it("returns image preview for image attachments", () => {
    expect(
      getAttachmentPreviewStrategy(
        new File(["image"], "界面截图.webp", { type: "image/webp" })
      )
    ).toBe("image");
  });

  it("returns PDF preview for PDF attachments", () => {
    expect(
      getAttachmentPreviewStrategy(
        new File(["pdf"], "需求说明.pdf", { type: "application/pdf" })
      )
    ).toBe("pdf");
  });

  it("returns text preview for readable text attachments", () => {
    expect(
      getAttachmentPreviewStrategy(
        new File(["# notes"], "记录.md", { type: "text/markdown" })
      )
    ).toBe("text");
  });

  it("returns office preview for office document attachments", () => {
    expect(
      getAttachmentPreviewStrategy(
        new File(["doc"], "评审材料.docx", {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        })
      )
    ).toBe("office");
  });

  it("returns download for unsupported preview types", () => {
    expect(
      getAttachmentPreviewStrategy(
        new File(["archive"], "归档包.zip", { type: "application/zip" })
      )
    ).toBe("download");
  });
});
