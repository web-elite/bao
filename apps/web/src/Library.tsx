import RubberSegment from "./farsify/rubber-segment";
import PulseHeart from "./farsify/pulse-heart";
import { useEffect, useState } from "react";
import { api, type Chat, type Turn, errorText } from "./api";
import { Picker } from "./Picker";
import { Toggle } from "./Surface";
import type { Translate } from "./Personal";
import { RefreshCw, Share2, Reply, GitBranch } from "lucide-react";
type Actions = {
  t: Translate;
  report: (e: unknown) => void;
  go: (path: string) => void;
};
type Saved = { id: string; chat: string; answer: string };
export function useLibrary(
  report: Actions["report"],
  query: string,
  path: string,
) {
  const [saved, set] = useState<Saved[]>([]),
    [hits, found] = useState<string[]>([]),
    [folder, filter] = useState("*"),
    [archive, show] = useState(false);
  const refresh = async () => set(await api<Saved[]>("/me/favorites"));
  useEffect(() => {
    void refresh().catch(report);
  }, [path]);
  useEffect(() => {
    let alive = true;
    found([]);
    if (!query.trim()) return;
    const timer = setTimeout(
      () =>
        api<string[]>("/me/search", "POST", { q: query.trim() })
          .then((r) => {
            if (alive) found(r);
          })
          .catch(report),
      250,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);
  const favorite = async (id: string) => {
    await api("/messages/" + id + "/favorite", "POST", {
      favorite: !saved.some((s) => s.id === id),
    });
    await refresh();
  };
  return { saved, hits, folder, filter, archive, show, favorite };
}
export function Filters({
  lib,
  chats,
  go,
  t,
  report,
}: Actions & { lib: ReturnType<typeof useLibrary>; chats: Chat[] }) {
  const folders = [
    ...new Set(chats.map((c) => c.folder).filter((x): x is string => !!x)),
  ];
  return (
    <div className="bao-stack">
      <div className="bao-tools">
        <RubberSegment
          draggable={false}
          size="lg"
          aria-label={t("نمایش گفتگوها", "Chat list")}
          items={[
            { value: "active", label: t("گفتگوها", "Chats") },
            { value: "archive", label: t("آرشیو", "Archive") },
          ]}
          value={lib.archive ? "archive" : "active"}
          onChange={(value) => lib.show(value === "archive")}
          trackColor="var(--soft)"
          thumbColor="var(--paper)"
          textColor="var(--muted)"
          activeTextColor="var(--ink)"
          equalSlots
        />
        <Picker
          label={t("پوشه", "Folder")}
          value={lib.folder}
          options={[
            ["*", t("همهٔ پوشه‌ها", "All folders")],
            ...folders.map((f): [string, string] => ["f:" + f, f]),
          ]}
          onChange={lib.filter}
        />
      </div>
      <details>
        <summary>
          {t("پاسخ‌های محبوب", "Favorites")} · {lib.saved.length}
        </summary>
        {lib.saved.map((s) => (
          <div key={s.id} className="bao-tools">
            <button onClick={() => go("/chat/" + s.chat)}>
              {s.answer.slice(0, 100)}
            </button>
            <button onClick={() => lib.favorite(s.id).catch(report)}>
              {t("برداشتن", "Remove")}
            </button>
          </div>
        ))}
      </details>
    </div>
  );
}
export function Tags({
  c,
  refresh,
  t,
  report,
}: {
  c: Chat;
  refresh: () => Promise<void>;
  t: Translate;
  report: Actions["report"];
}) {
  async function save(patch: Partial<Chat>) {
    await api("/conversations/" + c.id + "/tags", "POST", {
      folder: c.folder || "",
      archived: !!c.archived,
      pinned: !!c.pinned,
      ...patch,
    });
    await refresh();
  }
  return (
    <div className="bao-tools">
      <button onClick={() => save({ pinned: !c.pinned }).catch(report)}>
        {c.pinned ? t("برداشتن پین", "Unpin") : t("پین", "Pin")}
      </button>
      <button onClick={() => save({ archived: !c.archived }).catch(report)}>
        {c.archived ? t("برگردوندن", "Restore") : t("آرشیو کن", "Archive chat")}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({
            folder: String(new FormData(e.currentTarget).get("folder")),
          }).catch(report);
        }}
      >
        <input
          name="folder"
          placeholder={t("اسم پوشه", "Folder name")}
          defaultValue={c.folder}
          maxLength={50}
        />
        <button>{t("ذخیره پوشه", "Save folder")}</button>
      </form>
    </div>
  );
}
export function Tools({
  m,
  t,
  report,
  starred,
  star,
  branch,
  reply,
}: {
  m: Turn;
  t: Translate;
  report: Actions["report"];
  starred: boolean;
  star: () => Promise<void>;
  branch: (regenerate?: boolean) => Promise<void>;
  reply: () => void;
}) {
  const [preview, open] = useState(false),
    [prompt, include] = useState(false),
    [hours, time] = useState("24"),
    [url, set] = useState(""),
    [status, say] = useState("");
  async function share() {
    const r = await api<{ token: string }>("/shares", "POST", {
      turn: m.id,
      prompt,
      hours: Number(hours),
    });
    set(location.origin + "/shared#" + r.token);
    say(t("لینک قبلی این پاسخ دیگه معتبر نیست.", "Previous link replaced."));
  }
  async function revoke() {
    await api("/shares/" + m.id, "DELETE");
    set("");
    say(t("دسترسی لغو شد.", "Access revoked."));
  }
  return (
    <>
      <div className="bao-tools turn-tools">
        <PulseHeart
          icon="star"
          showCount={false}
          size={34}
          liked={starred}
          label={t("محبوب", "Favorite")}
          idleColor="var(--muted)"
          likedColor="var(--brand)"
          pillColor="transparent"
          onChange={() => star().catch(report)}
        />
        <button
          onClick={reply}
          aria-label={t("نقل‌قول", "Quote")}
          title={t("نقل‌قول", "Quote")}
        >
          <Reply size={16} />
        </button>
        <button
          onClick={() => branch().catch(report)}
          aria-label={t("ویرایش در شاخهٔ تازه", "Edit in new branch")}
          title={t("ویرایش در شاخهٔ تازه", "Edit in new branch")}
        >
          <GitBranch size={16} />
        </button>
        <button
          onClick={() => branch(true).catch(report)}
          aria-label={t("پاسخ تازه در شاخهٔ جدید", "Regenerate in new branch")}
          title={t("پاسخ تازه در شاخهٔ جدید", "Regenerate in new branch")}
        >
          <RefreshCw size={16} />
        </button>
        <button
          aria-expanded={preview}
          onClick={() => open(!preview)}
          aria-label={t("اشتراک پاسخ", "Share answer")}
          title={t("اشتراک پاسخ", "Share answer")}
        >
          <Share2 size={16} />
        </button>
      </div>
      {preview && (
        <section className="bao-stack">
          <strong>
            {t(
              "هر کسی لینک رو داشته باشه این متن رو می‌بینه",
              "Anyone with the link can see this text",
            )}
          </strong>
          <Toggle
            checked={prompt}
            onChange={(v) => {
              include(v);
              set("");
              say("");
            }}
            label={t("سؤالم هم باشه", "Include question")}
          />
          {prompt && <p>{m.prompt}</p>}
          <p style={{ whiteSpace: "pre-wrap" }}>{m.answer}</p>
          <Picker
            label={t("اعتبار لینک", "Link lifetime")}
            value={hours}
            onChange={(v) => {
              time(v);
              set("");
              say("");
            }}
            options={[
              ["1", t("یک ساعت", "1 hour")],
              ["24", t("یک روز", "1 day")],
              ["168", t("یک هفته", "7 days")],
            ]}
          />
          <div className="bao-tools">
            <button onClick={() => share().catch(report)}>
              {t("ساخت لینک", "Create link")}
            </button>
            <button onClick={() => revoke().catch(report)}>
              {t("لغو دسترسی", "Revoke access")}
            </button>
          </div>
          {url && (
            <input
              dir="ltr"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
          )}
          <small role="status">{status}</small>
        </section>
      )}
    </>
  );
}
export function Shared() {
  const [post, set] = useState<{ prompt: string; answer: string }>();
  useEffect(() => {
    api<{ prompt: string; answer: string }>("/shared", "POST", {
      token: location.hash.slice(1),
    })
      .then(set)
      .catch(() =>
        set({ prompt: "", answer: "لینک معتبر نیست یا زمانش گذشته." }),
      );
  }, []);
  return (
    <main className="page bao-stack" dir="rtl">
      <h1>پاسخ بائو</h1>
      <p dir="auto">{post?.prompt}</p>
      <p style={{ whiteSpace: "pre-wrap" }} dir="auto">
        {post?.answer || "یک لحظه…"}
      </p>
    </main>
  );
}
export function Sessions({ t }: { t: Translate }) {
  const [rows, set] = useState<
      { id: string; current: boolean; expires: number }[]
    >([]),
    [err, fail] = useState("");
  const load = () =>
    api<typeof rows>("/me/sessions")
      .then(set)
      .catch((e) => fail(errorText(e, false)));
  useEffect(() => {
    void load();
  }, []);
  return (
    <details className="bao-stack">
      <summary>
        {t("نشست‌های فعال", "Active sessions")} ({rows.length})
      </summary>
      {err && <p role="alert">{err}</p>}
      {rows.map((r) => (
        <p key={r.id}>
          {r.current
            ? t("این دستگاه", "This device")
            : t("نشست دیگه", "Other session")}{" "}
          · {t("اعتبار تا ", "Expires ")}
          {new Date(r.expires).toLocaleString(t("fa", "en"))}{" "}
          {!r.current && (
            <button
              onClick={() =>
                api("/me/sessions", "POST", { token: r.id })
                  .then(load)
                  .catch((e) => fail(errorText(e, false)))
              }
            >
              {t("خروج", "Revoke")}
            </button>
          )}
        </p>
      ))}
    </details>
  );
}

export function Remember({
  turn,
  t,
  report,
  refresh,
}: {
  turn: Turn;
  t: Translate;
  report: Actions["report"];
  refresh: () => Promise<void>;
}) {
  const candidate = turn.prompt
    .split(/[.!؟\n]/)
    .find((s) =>
      /دوست دارم|دوست ندارم|ترجیح می|علاقه دارم|i prefer|i like/i.test(s),
    )
    ?.trim();
  const [hidden, hide] = useState(false),
    [busy, lock] = useState(false);
  if (!candidate || hidden || candidate.length > 420 || turn.image || turn.file)
    return null;
  async function store(form: HTMLFormElement) {
    lock(true);
    try {
      const note = String(new FormData(form).get("note") || "").trim();
      if (!note) return;
      await api("/records", "POST", {
        kind: "memory",
        content:
          "[از گفتگو · " +
          new Date(turn.created).toLocaleDateString("fa") +
          "] " +
          note,
      });
      hide(true);
      await refresh();
    } catch (e) {
      report(e);
    } finally {
      lock(false);
    }
  }
  return (
    <details className="bao-stack">
      <summary>
        {t("این ترجیح رو به خاطر بسپارم؟", "Remember this preference?")}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void store(e.currentTarget);
        }}
      >
        <small>
          {t(
            "فقط با تأییدت این متن جدا از چت ذخیره می‌شه. برای حذفش برو به حافظه.",
            "Only saved after approval. Remove separately in Memory.",
          )}
        </small>
        <input
          name="note"
          defaultValue={candidate}
          maxLength={420}
          required
          aria-label={t("پیش‌نمایش خاطره", "Memory preview")}
        />
        <div className="bao-tools">
          <button disabled={busy}>
            {t("با اجازهٔ من ذخیره کن", "Save with my consent")}
          </button>
          <button type="button" disabled={busy} onClick={() => hide(true)}>
            {t("نه، ممنون", "No thanks")}
          </button>
        </div>
      </form>
    </details>
  );
}
