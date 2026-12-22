export async function readAttachment(file: File) {
  if (file.size > 1500000 || !file.size) throw Error("bad_file");
  const data = new Uint8Array(await file.arrayBuffer());
  if (["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    const image = await createImageBitmap(file);
    image.close();
    return new Promise<{ image: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ image: String(reader.result) });
      reader.onerror = () => reject(Error("image"));
      reader.readAsDataURL(file);
    });
  }
  let text = "";
  if (file.type === "text/plain" && /\.txt$/i.test(file.name))
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  else if (
    file.type === "application/pdf" &&
    /\.pdf$/i.test(file.name) &&
    new TextDecoder().decode(data.slice(0, 5)) === "%PDF-"
  ) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdf.getDocument({
      data,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
    });
    try {
      const doc = await task.promise;
      for (
        let i = 1;
        i <= Math.min(doc.numPages, 20) && text.length < 5000;
        i++
      ) {
        const page = await doc.getPage(i);
        text +=
          (await page.getTextContent()).items
            .map((v) => ("str" in v ? v.str : ""))
            .join(" ") + "\n";
        page.cleanup();
      }
    } finally {
      await task.destroy();
    }
  } else throw Error("bad_file");
  if (!text.trim() || text.includes("\0")) throw Error("bad_file");
  return { excerpt: text.trim().slice(0, 5000) };
}
