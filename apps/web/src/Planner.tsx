import { useEffect, useState } from "react";
import { api } from "./api";
import type { Note } from "./Space";
import { Picker } from "./Picker";
import { Toggle } from "./Surface";
const days = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
const options: [string, string][] = [
  ["week", "برنامهٔ هفتگی"],
  ["list", "چک‌لیست"],
  ["compare", "جدول مقایسه"],
  ["chart", "نمودار"],
  ["mind", "نقشهٔ ذهنی"],
];
const url = "/me/notes/planner";
function download(data: BlobPart, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = "bao." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function Planner({
  refresh,
  report,
}: {
  refresh: () => Promise<void>;
  report: (e: unknown) => void;
}) {
  const [kind, pick] = useState("week"),
    [rows, set] = useState(days.map((d) => [d, ""])),
    [title, name] = useState("برنامهٔ من"),
    [id, identify] = useState<string>(crypto.randomUUID()),
    [message, say] = useState(""),
    [plans, list] = useState<Note[]>([]);
  const load = () => api<Note[]>(url).then(list).catch(report);
  useEffect(() => {
    void load();
  }, []);
  function start(k: string) {
    pick(k);
    set(
      k === "week"
        ? days.map((d) => [d, ""])
        : Array.from({ length: 3 }, () =>
            k === "compare" ? ["", "", ""] : ["", ""],
          ),
    );
    name(options.find((v) => v[0] === k)![1]);
    identify(crypto.randomUUID());
    say("");
  }
  function edit(i: number, j: number, text: string) {
    say("");
    set(
      rows.map((r, n) => (n === i ? r.map((x, m) => (m === j ? text : x)) : r)),
    );
  }
  async function save() {
    await api(url, "POST", {
      item: id,
      body: JSON.stringify({ kind, rows, title }),
    });
    await load();
    say("ذخیره شد.");
  }
  async function exportFile(ext: string) {
    const data = rows.map((r) =>
      kind === "list" ? [r[0], r[1] ? "✓" : "○"] : r,
    );
    if (ext === "xlsx") {
      const { Workbook } = await import("exceljs");
      const w = new Workbook(),
        sheet = w.addWorksheet("بائو", { views: [{ rightToLeft: true }] });
      sheet.addRow([title]);
      sheet.addRows(data);
      sheet.columns.forEach((c) => {
        c.width = 32;
        c.alignment = { horizontal: "right", wrapText: true };
      });
      download(await w.xlsx.writeBuffer(), ext);
    } else {
      const { Document, Paragraph, TextRun, Packer } = await import("docx");
      download(
        await Packer.toBlob(
          new Document({
            sections: [
              {
                children: [title, ...data.map((r) => r.join("   |   "))].map(
                  (s, i) =>
                    new Paragraph({
                      bidirectional: true,
                      children: [
                        new TextRun({
                          text: s,
                          rightToLeft: true,
                          font: "Tahoma",
                          bold: !i,
                        }),
                      ],
                    }),
                ),
              },
            ],
          }),
        ),
        ext,
      );
    }
  }
  const max = Math.max(1, ...rows.map((r) => Number(r[1]) || 0));
  return (
    <article className="bao-stack bao-plan">
      <Picker
        label="نوع برنامه"
        options={options}
        value={kind}
        onChange={start}
      />
      <input
        aria-label="عنوان برنامه"
        maxLength={70}
        value={title}
        onChange={(e) => name(e.target.value)}
      />
      {kind === "compare" && <small>معیار · گزینهٔ اول · گزینهٔ دوم</small>}
      {rows.map((r, i) => (
        <div className="plan-row" key={i}>
          {r.map((v, j) =>
            kind === "list" && j === 1 ? (
              <Toggle
                key={j}
                label="انجام شد"
                checked={!!v}
                onChange={(b) => edit(i, j, b ? "1" : "")}
              />
            ) : (
              <input
                key={j}
                aria-label={"ردیف " + (i + 1) + " ستون " + (j + 1)}
                value={v}
                maxLength={150}
                type={kind === "chart" && j === 1 ? "number" : "text"}
                onChange={(e) => edit(i, j, e.target.value)}
              />
            ),
          )}
          <button
            disabled={!r[kind === "week" ? 1 : 0].trim()}
            onClick={() =>
              api("/records", "POST", {
                kind: "goal",
                content: r.filter((_, j) => kind !== "list" || !j).join(" · "),
              })
                .then(refresh)
                .then(() => say("به مسیر من اضافه شد."))
                .catch(report)
            }
          >
            به مسیر من
          </button>
        </div>
      ))}
      {kind !== "week" && rows.length < 30 && (
        <button onClick={() => set([...rows, rows[0].map(() => "")])}>
          ردیف تازه
        </button>
      )}
      <div className="plan-output">
        <h3>{title}</h3>
        {kind === "mind" ? (
          <ul>
            {rows.map(([a, b], i) => (
              <li key={i}>
                <strong>{a}</strong> ← {b}
              </li>
            ))}
          </ul>
        ) : (
          <table>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>
                      {kind === "list" && j ? (v ? "✓" : "○") : v}
                      {kind === "chart" && j === 1 && (
                        <meter min={0} max={max} value={Number(v) || 0} />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="bao-tools">
        <button className="primary" onClick={() => save().catch(report)}>
          ذخیره برنامه
        </button>
        <button onClick={() => window.print()}>چاپ / PDF</button>
        <button onClick={() => exportFile("docx").catch(report)}>Word</button>
        <button onClick={() => exportFile("xlsx").catch(report)}>Excel</button>
        <button onClick={() => start(kind)}>برنامه تازه</button>
      </div>
      <small role="status">{message}</small>
      {plans.map((n) => {
        try {
          const v = JSON.parse(n.body);
          if (
            !Array.isArray(v.rows) ||
            !v.rows.length ||
            !v.rows.every(
              (r: unknown) =>
                Array.isArray(r) && r.every((x) => typeof x === "string"),
            ) ||
            typeof v.title !== "string" ||
            !options.some((o) => o[0] === v.kind)
          )
            return null;
          return (
            <div key={n.item} className="bao-tools">
              <button
                onClick={() => {
                  identify(n.item);
                  set(v.rows);
                  pick(v.kind);
                  name(v.title);
                  say("");
                }}
              >
                {v.title}
              </button>
              <button
                onClick={() => {
                  if (confirm("برنامه پاک بشه؟"))
                    api(url + "/" + n.item, "DELETE")
                      .then(load)
                      .catch(report);
                }}
              >
                حذف
              </button>
            </div>
          );
        } catch {
          return null;
        }
      })}
    </article>
  );
}
