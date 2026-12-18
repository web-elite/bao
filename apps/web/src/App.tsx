import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Clock3,
  Command,
  Compass,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  demo?: boolean;
};

type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
};

const starterPrompts = [
  { icon: Compass, title: "یه موضوع رو بهتر بفهمم", prompt: "می‌خوام یه موضوعی رو بهتر بفهمم. کمکم می‌کنی از چند زاویه بررسیش کنیم؟" },
  { icon: Sparkles, title: "برای یه مشکل راه‌حل پیدا کنم", prompt: "یه مشکل دارم و دوست دارم با هم راه‌حل‌های ساده و عملی براش پیدا کنیم." },
  { icon: MessageCircle, title: "فقط کمی صحبت کنیم", prompt: "دلم می‌خواد کمی حرف بزنم. فعلاً دنبال راه‌حل نیستم." },
];

function createConversation(): Conversation {
  return {
    id: crypto.randomUUID(),
    title: "گفتگوی جدید",
    updatedAt: Date.now(),
    messages: [],
  };
}

function demoResponse(): string {
  return "پیامت رو دریافت کردم. 🌱\n\nاین محیط فعلاً پیش‌نمایش تعاملی رابط کاربری بائوئه و هنوز به مدل هوش مصنوعی متصل نشده. در نسخه واقعی، بائو با توجه به موضوع و چیزی که از گفتگو متوجه می‌شه، پاسخ مناسب رو انتخاب می‌کنه؛ گاهی مستقیم جواب می‌ده، گاهی سؤال می‌پرسه و گاهی کمک می‌کنه مسئله رو قدم‌به‌قدم باز کنی.";
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [noticeVisible, setNoticeVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConversation = conversations.find((item) => item.id === activeId) ?? null;
  const hasMessages = Boolean(activeConversation?.messages.length);

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fa");
    return [...conversations]
      .filter((item) => !query || item.title.toLocaleLowerCase("fa").includes(query))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [conversations, search]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeConversation?.messages.length]);

  function startNewConversation() {
    const conversation = createConversation();
    setConversations((items) => [conversation, ...items]);
    setActiveId(conversation.id);
    setDraft("");
    setSidebarOpen(false);
    setSearch("");
    window.setTimeout(() => composerRef.current?.focus(), 0);
  }

  function openConversation(id: string) {
    setActiveId(id);
    setSidebarOpen(false);
  }

  function sendMessage(value = draft) {
    const content = value.trim();
    if (!content) return;

    let conversation = activeConversation;
    if (!conversation) {
      conversation = createConversation();
      setConversations((items) => [conversation!, ...items]);
      setActiveId(conversation.id);
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };
    const assistantMessage: Message = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: demoResponse(),
      demo: true,
    };
    const title = conversation.messages.length === 0
      ? content.length > 30 ? `${content.slice(0, 30)}…` : content
      : conversation.title;

    setConversations((items) =>
      items.map((item) =>
        item.id === conversation!.id
          ? {
              ...item,
              title,
              updatedAt: Date.now(),
              messages: [...item.messages, userMessage, assistantMessage],
            }
          : item,
      ),
    );
    setDraft("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage();
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendMessage();
    }
  }

  function deleteConversation(id: string) {
    if (!window.confirm("این گفتگو و پیام‌های داخل آن حذف شوند؟")) return;
    setConversations((items) => items.filter((item) => item.id !== id));
    if (activeId === id) setActiveId(null);
  }

  return (
    <div className="app-shell" dir="rtl">
      {sidebarOpen && <button className="mobile-scrim" aria-label="بستن منو" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <a className="brand" href="/" aria-label="صفحه اصلی بائو">
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span className="brand-name">بائو</span>
            <span className="brand-en">BAO</span>
          </a>
          <button className="icon-button mobile-close" aria-label="بستن منو" onClick={() => setSidebarOpen(false)}><X size={19} /></button>
        </div>

        <button className="new-chat-button" onClick={startNewConversation}>
          <Plus size={18} />
          <span>گفتگوی جدید</span>
          <span className="shortcut"><Command size={12} /> K</span>
        </button>

        <div className="sidebar-section">
          <div className="section-heading">
            <span>گفتگوهای اخیر</span>
            <button className="icon-button tiny" aria-label="جستجو در گفتگوها" onClick={() => setSearchOpen((value) => !value)}><Search size={16} /></button>
          </div>
          {searchOpen && (
            <div className="search-field">
              <Search size={15} />
              <input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجوی گفتگو..." />
              <button className="icon-button tiny" onClick={() => { setSearchOpen(false); setSearch(""); }} aria-label="بستن جستجو"><X size={14} /></button>
            </div>
          )}
          <div className="conversation-list">
            {filteredConversations.length === 0 ? (
              <p className="sidebar-empty">{search ? "گفتگویی پیدا نشد." : "گفتگوی تازه‌ای نداری."}</p>
            ) : filteredConversations.map((conversation) => (
              <div key={conversation.id} className={`conversation-item ${activeId === conversation.id ? "active" : ""}`}>
                <button className="conversation-link" onClick={() => openConversation(conversation.id)}>
                  <MessageCircle size={16} />
                  <span>{conversation.title}</span>
                </button>
                <button className="icon-button tiny conversation-more" aria-label={`حذف ${conversation.title}`} onClick={() => deleteConversation(conversation.id)}><MoreHorizontal size={16} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="privacy-note">
            <span className="privacy-dot" />
            <span>حریم خصوصی، بخشی از طراحی بائو است.</span>
          </div>
          <button className="profile-button" onClick={() => setSettingsOpen(true)}>
            <span className="profile-avatar">ب</span>
            <span className="profile-copy"><strong>حساب کاربری</strong><small>تنظیمات و حریم خصوصی</small></span>
            <Settings2 size={17} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-start">
            <button className="icon-button menu-button" aria-label="باز کردن منو" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
            <div className="breadcrumb"><span>فضای بائو</span><ChevronDown size={14} /><strong>{activeConversation?.title ?? "گفتگوی تازه"}</strong></div>
          </div>
          <div className="topbar-actions">
            <span className="prototype-pill"><span /> پیش‌نمایش</span>
            <button className="icon-button" aria-label="تنظیمات" onClick={() => setSettingsOpen(true)}><Settings2 size={18} /></button>
          </div>
        </header>

        <section className={`chat-area ${hasMessages ? "chat-active" : "chat-empty"}`}>
          {!hasMessages ? (
            <div className="welcome-content">
              <div className="welcome-mascot">
                <img src="/bao-app-icon.svg" alt="شخصیت بائو" />
                <span className="sparkle sparkle-one">✳</span>
                <span className="sparkle sparkle-two">✦</span>
              </div>
              <div className="welcome-eyebrow"><span /> یه جای امن برای فکر کردن</div>
              <h1>سلام، من <em>بائو</em> هستم.</h1>
              <p className="welcome-description">هر چیزی توی ذهنته، از یه سؤال کوچیک تا یه مسئله پیچیده،<br className="desktop-break" /> می‌تونیم با هم بازش کنیم.</p>
              <div className="prompt-grid">
                {starterPrompts.map(({ icon: Icon, title, prompt }) => (
                  <button className="prompt-card" key={title} onClick={() => sendMessage(prompt)}>
                    <span className="prompt-icon"><Icon size={18} /></span>
                    <span>{title}</span>
                    <ArrowDown className="prompt-arrow" size={15} />
                  </button>
                ))}
              </div>
              <div className="welcome-footnote"><Sparkles size={14} /> لازم نیست از قبل بدونی دقیقاً چی می‌خوای بگی.</div>
            </div>
          ) : (
            <div className="messages-wrap" aria-live="polite">
              <div className="conversation-intro">
                <span className="intro-line" />
                <span>گفتگو با بائو</span>
                <span className="intro-line" />
              </div>
              {activeConversation?.messages.map((message) => (
                <article key={message.id} className={`message-row ${message.role === "user" ? "user-row" : "assistant-row"}`}>
                  {message.role === "assistant" && <div className="message-avatar"><img src="/bao-app-icon.svg" alt="" /></div>}
                  <div className="message-body">
                    {message.role === "assistant" && <div className="message-author">بائو <span>همراه تو</span></div>}
                    <div className={`message-bubble ${message.role === "user" ? "user-bubble" : "assistant-bubble"}`}>
                      <p>{message.content}</p>
                    </div>
                    {message.demo && <span className="demo-label">پاسخ نمایشی، بدون اتصال به هوش مصنوعی</span>}
                  </div>
                </article>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </section>

        <footer className="composer-area">
          {noticeVisible && (
            <div className="prototype-notice">
              <span><Sparkles size={14} /> این نسخه فقط پیش‌نمایش رابط کاربری است؛ پیام‌ها به سرور ارسال نمی‌شوند.</span>
              <button className="icon-button tiny" aria-label="بستن پیام" onClick={() => setNoticeVisible(false)}><X size={14} /></button>
            </div>
          )}
          <form className="composer" onSubmit={handleSubmit}>
            <textarea
              ref={composerRef}
              rows={1}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="هر چیزی دوست داری، اینجا بنویس..."
              aria-label="متن پیام"
            />
            <div className="composer-bottom">
              <span className="composer-hint">Enter برای ارسال · Shift + Enter برای خط جدید</span>
              <button className="send-button" type="submit" disabled={!draft.trim()} aria-label="ارسال پیام"><ArrowUp size={19} /></button>
            </div>
          </form>
          <div className="composer-caption">بائو ممکنه اشتباه کنه. برای تصمیم‌های مهم، اطلاعات رو بررسی کن.</div>
        </footer>
      </main>

      {settingsOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}>
          <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="modal-heading">
              <div><span className="modal-kicker">BAO SETTINGS</span><h2 id="settings-title">تنظیمات بائو</h2></div>
              <button className="icon-button" aria-label="بستن تنظیمات" onClick={() => setSettingsOpen(false)}><X size={19} /></button>
            </div>
            <div className="settings-row"><span className="settings-icon"><MessageCircle size={18} /></span><span><strong>زبان گفتگو</strong><small>فارسی</small></span><Check className="settings-check" size={17} /></div>
            <div className="settings-row"><span className="settings-icon"><Clock3 size={18} /></span><span><strong>حافظه بلندمدت</strong><small>در نسخه فعلی هنوز فعال نیست.</small></span><span className="coming-soon">به‌زودی</span></div>
            <div className="settings-footer">کنترل اطلاعات و حریم خصوصی از ابتدا بخشی از طراحی بائو است.</div>
          </section>
        </div>
      )}
    </div>
  );
}

