import html2canvas from "html2canvas";

export async function renderReportCanvas(
  element: HTMLElement
): Promise<HTMLCanvasElement> {
  return html2canvas(element, {
    scale: 2.5,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
    scrollX: 0,
    scrollY: 0,
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
  });
}

export async function captureElementAsPngBlob(
  element: HTMLElement
): Promise<Blob> {
  const canvas = await renderReportCanvas(element);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Failed to encode report image as PNG."));
        }
      },
      "image/png",
      1.0
    );
  });
}

export function triggerPngDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyElementPhotoForWhatsApp(
  element: HTMLElement,
  fallbackFileName: string
): Promise<"copied" | "downloaded"> {
  const blob = await captureElementAsPngBlob(element);

  const canWriteClipboard =
    typeof navigator !== "undefined" &&
    typeof ClipboardItem !== "undefined" &&
    typeof navigator.clipboard?.write === "function";

  if (canWriteClipboard) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);
      return "copied";
    } catch {
      // Fallback to PNG download if clipboard image write is blocked by browser permissions
    }
  }

  triggerPngDownload(blob, fallbackFileName);
  return "downloaded";
}
