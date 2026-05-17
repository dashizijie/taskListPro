import { describe, expect, it } from "vitest";

import {
  ATTACHMENT_ACCEPT_VALUE,
  createSelectedAttachment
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
      name: "粘贴图片.png",
      message: "附件上传暂未接入当前通道"
    });
  });

  it("returns the unsupported type message for unsupported file extensions", () => {
    const file = new File(["archive"], "归档包.zip", {
      type: "application/zip"
    });

    expect(createSelectedAttachment(file)).toEqual({
      name: "归档包.zip",
      message: "暂不支持该附件类型"
    });
  });
});
