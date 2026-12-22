import Markdown from "react-markdown";
import gfm from "remark-gfm";
import highlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import { useRef, useState, type ReactNode } from "react";
function Code({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [status, set] = useState("کپی کد"),
    [preview, show] = useState("");
  const source = () => ref.current?.textContent || "";
  return (
    <div className="bao-code">
      <div className="bao-tools">
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(source())
              .then(() => set("کپی شد"))
              .catch(() => set("کپی نشد"))
          }
        >
          {status}
        </button>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([source()], { type: "text/plain" }),
            );
            a.download = "bao-code.txt";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          دانلود کد
        </button>
        <button onClick={() => show(preview ? "" : source())}>
          {preview ? "بستن" : "پیش‌نمایش HTML"}
        </button>
      </div>
      <pre ref={ref} dir="ltr">
        {children}
      </pre>
      {preview && (
        <iframe
          sandbox=""
          referrerPolicy="no-referrer"
          title="پیش‌نمایش ایزوله"
          srcDoc={
            "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'\">" +
            preview
          }
        />
      )}
    </div>
  );
}
export default function Answer({ text }: { text: string }) {
  return (
    <div className="bao-prose">
      <Markdown
        skipHtml
        remarkPlugins={[gfm]}
        rehypePlugins={[[highlight, { detect: false, ignoreMissing: true }]]}
        components={{
          pre: Code,
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) =>
            href && /^https?:\/\//i.test(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          p: ({ children }) => <p dir="auto">{children}</p>,
          table: ({ children }) => (
            <div style={{ overflowX: "auto" }}>
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
