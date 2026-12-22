# BAO

<p align="center">
  <strong>Your little life companion.</strong>
</p>

<p align="center">
  An adaptive AI companion that helps people understand what they are going through, explore their options, and find a way forward.
</p>

<p align="center">
  <em>Not here to fix you. Here to help you find your way.</em>
</p>

---

[برنامهٔ اجرایی و چک‌لیست پیشرفت بائو](docs/product/plan.fa.md)

## نصب سریع روی سرور

بائو یک وب‌اپ فارسی و قابل نصب به‌صورت PWA است. ایمیج `ghcr.io/web-elite/bao:latest` شامل رابط وب، API و Nginx است. برای نصب روی لینوکس x86-64 به Bash، curl، OpenSSL، Docker فعال و افزونهٔ به‌روز Docker Compose v2 نیاز داری. اول DNS دامنه را به سرور وصل کن. [اسکریپت نصب](install.sh) با دسترسی مدیر اجرا می‌شود.

### سرور با HTTPS خودکار

اگر پورت‌های ۸۰ و ۴۴۳ آزادند، دستور زیر را اجرا کن و وقتی دامنه را پرسید، فقط نام دامنه مثل `bao.example.com` را وارد کن. Caddy گواهی HTTPS را مدیریت می‌کند.

```bash
sudo bash -c "$(curl -fsSL https://raw.githubusercontent.com/web-elite/bao/main/install.sh)"
```

### سرور با aaPanel یا Nginx موجود

اگر از قبل دامنه و SSL را مدیریت می‌کنی، **فقط این دستور** را اجرا کن. در تنظیمات دامنه، Reverse Proxy را به `http://127.0.0.1:8080` وصل کن و برای نمایش تدریجی پاسخ‌ها `proxy_buffering off` را تنظیم کن.

```bash
sudo BAO_PROXY=external bash -c "$(curl -fsSL https://raw.githubusercontent.com/web-elite/bao/main/install.sh)"
```

### بعد از نصب

- نصاب فایل‌ها را در `/opt/bao` قرار می‌دهد و توکن مدیر و کلید رمزگذاری را جداگانه می‌سازد. از `/opt/bao/.env` نسخهٔ پشتیبان خصوصی بگیر. تغییر یا گم‌شدن `BAO_SETTINGS_KEY` دسترسی به تنظیمات رمزگذاری‌شده را مختل می‌کند.
- با توکن مدیر وارد `https://bao.example.com/admin` شو. برای دیدن دوبارهٔ توکن روی ترمینال خصوصی خودت از `sudo grep '^BAO_ADMIN_TOKEN=' /opt/bao/.env` استفاده کن. خروجی را به اشتراک نگذار.
- در «اتصال و مدل‌ها» آدرس پایهٔ OmniRoute با پسوند `/v1` و کلیدش را ثبت کن. مدل‌ها خودکار دریافت می‌شوند. برای هر مدل می‌توانی نام نمایشی، نشان و وضعیت فعال‌بودن را تنظیم کنی.
- برای ورود گوگل، آدرس بازگشت فقط‌خواندنی پنل را در Google Cloud ثبت کن. کلیدهای گوگل و ملی‌پیامک را باید از سرویس مربوطه بگیری.

### به‌روزرسانی و بررسی سلامت

برای به‌روزرسانی، اسکریپت نصب را دوباره اجرا نکن. این دستور ایمیج‌ها را دریافت می‌کند و منتظر سلامت سرویس می‌ماند.

```bash
sudo /opt/bao/update.sh
```

```bash
cd /opt/bao
sudo docker compose ps
curl -fsS http://127.0.0.1:8080/health
sudo docker compose logs --tail 80 bao
```

اطلاعات در ولوم `bao-data` و فایل `/data/bao.sqlite` نگهداری می‌شوند. قبل از آپدیت [راهنمای پشتیبان‌گیری و بازیابی](docs/deploy/docker.md) را بخوان. **دستور `docker compose down -v` ولوم داده را حذف می‌کند.**

## اجرای محلی برای توسعه

از ریشهٔ مخزن با Rust پایدار، ابزار ساخت C و Node.js 22.12 یا بالاتر شروع کن. فقط برای اولین اجرا و در صورت نبودن `.env`، فایل [apps/api/.env.example](apps/api/.env.example) را به `.env` در ریشه کپی کن. فایل نمونهٔ ریشه مخصوص Docker است.

برای فعال‌کردن پنل مدیریت، `openssl rand -hex 32` را برای `BAO_ADMIN_TOKEN` و `openssl rand -base64 32` را برای `BAO_SETTINGS_KEY` اجرا کن و خروجی هر کدام را در فایل محلی بگذار. اگر کلیدها از قبل تنظیم شده‌اند، همان‌ها را نگه دار.

در ترمینال اول API را از ریشه اجرا کن.

```bash
cargo run --locked -p bao-api
```

در ترمینال دوم رابط وب را بالا بیاور.

```bash
cd apps/web
npm ci
npm run dev
```

[وب‌اپ محلی](http://127.0.0.1:5173/) و [پنل مدیریت](http://127.0.0.1:5173/admin) از مسیر `/api` به بک‌اند وصل می‌شوند. پورت API در نمونهٔ توسعه ۸۰۸۰ است. با تغییر `PORT` در `.env`، هر دو فرایند را دوباره اجرا کن. برای نگهداری دائمی داده‌ها از `DATABASE_URL=sqlite://bao.sqlite?mode=rwc` استفاده کن. فایل `bao.sqlite` در ریشهٔ پروژه ساخته می‌شود. برای تست با حساب واقعی، از سرور توسعه استفاده کن. تست‌های خودکار پایگاه دادهٔ جدا دارند.


## What is BAO?

BAO is a character-led AI companion for the complicated, ordinary, and everything-in-between moments of life.

BAO does more than answer questions. It listens, asks thoughtful questions when needed, helps people see situations from a different angle, and turns overwhelming problems into realistic next steps.

Sometimes people need a practical solution. Sometimes they need a different perspective. Sometimes they simply need space to talk. BAO adapts to the person and the moment.

**The goal is not to make decisions for people. It is to help them make their own decisions with more clarity.**

## Product principles

- **Understand before solving.** Explore the situation before jumping to advice.
- **Ask, don't assume.** Treat interpretations as hypotheses, not facts.
- **Make things simpler.** Prefer realistic, low-friction next steps.
- **Adapt to the person.** Adjust tone, depth, and interaction style to the user's needs.
- **Respect autonomy.** Support people without pressure, judgment, or emotional dependency.
- **Be honest about limits.** BAO is an AI companion, not a replacement for qualified professional or emergency support.

## The BAO character

BAO is a friendly, expressive 3D rice-dumpling-inspired character with dark rectangular glasses, subtle facial hair, and a burgundy jacket. The approved canonical render is the source of truth for its identity.

- [Character Bible](docs/brand/character-bible.md)
- [Sticker Pack v1.0](docs/brand/sticker-pack.md)
- [Animation States v1.0](docs/brand/animation-states.md)
- [Brand asset library](docs/brand/assets/README.md)

The character's playful appearance must never make serious situations feel trivial.

## Product experience

The client strategy is a Persian-first React application for responsive browsers and PWA installation. Its UX is designed around a calm conversation surface, accessible navigation, user-controlled privacy, and an adaptive assistant that does not force users into predefined modes.

- [UX architecture](docs/product/ux-architecture.md)
- [UI Design System](docs/design-system/README.md)
- [Frontend foundation plan](docs/architecture/frontend-foundation.md)

## What BAO aims to help with

- Relationships, family, and communication
- Personal reflection and emotional challenges
- Work, career, and professional decisions
- Learning, productivity, and personal goals
- Everyday practical problems and decision-making
- Building habits, understanding patterns, and recognizing progress

BAO is not a medical, legal, or financial professional. High-stakes situations require appropriate boundaries and qualified human support.

## Product documentation

The Persian and English React client connects to the Rust product API. See [implementation and release checklist](docs/implementation.md) for current capabilities and limits.

Start here: **[Documentation index](docs/README.md)**

| Area | Documents |
|---|---|
| Product | [Vision](docs/product/vision.md) · [PRD](docs/product/prd.md) · [UX architecture](docs/product/ux-architecture.md) · [Roadmap](docs/product/roadmap.md) |
| Brand | [Identity](docs/brand/identity.md) · [Character Bible](docs/brand/character-bible.md) · [Asset Library](docs/brand/assets/README.md) |
| Character production | [Sticker Pack](docs/brand/sticker-pack.md) · [Animation States](docs/brand/animation-states.md) |
| Design | [UI Design System](docs/design-system/README.md) |
| AI | [Personality](docs/ai/personality.md) · [Conversation design](docs/ai/conversation-design.md) |
| Architecture | [AI architecture](docs/architecture/ai-architecture.md) · [Rust backend](docs/architecture/rust-backend.md) · [API contract](docs/architecture/api-contract.md) · [Frontend plan](docs/architecture/frontend-foundation.md) · [Memory and privacy](docs/architecture/memory-and-privacy.md) |
| Trust | [Safety principles](docs/trust/safety.md) |
| Quality | [Scenario evaluation](docs/quality/evaluation.md) |
| Decisions | [Architecture decision records](docs/decisions/README.md) |
| Operations | [Docker deployment](docs/deploy/docker.md) |

## Technology

| Area | Direction |
|---|---|
| Backend | Rust + Axum |
| Database | SQLite or PostgreSQL |
| Web client | React + TypeScript + Vite |
| AI integration | Rust API → OmniRoute or a configured OpenAI-compatible provider |

The Rust service persists account data in PostgreSQL or local SQLite. See the deployment guide for backup and restore steps.

## Guiding idea

> **BAO — Life gets easier together.**

---

Contributions and thoughtful feedback are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## تعرفه و مصرف مدل‌ها

در پنل مدیریت، ویرایش مدل را باز کن و قیمت ورودی و خروجی را به دلار برای هر یک میلیون توکن وارد کن. برای مدل رایگان هر دو را صفر بگذار. نرخ از لحظهٔ ذخیره برای درخواست‌های بعدی اعمال می‌شود. در نمای کلی، گزارش ۳۰ روز گذشته را به‌روز کن.

هر تلاش یک ردیف جدا دارد. اگر سرویس هزینهٔ دلاری را در `usage.cost` بدهد، همان مبلغ نمایش داده می‌شود. در غیر این صورت، تعداد توکن ورودی و خروجی با تعرفهٔ زمان درخواست محاسبه می‌شود. اگر اطلاعات کافی نباشد هزینه نامعلوم است. گزارش بر اساس شناسهٔ مدل تجمیع می‌شود و متن گفتگو را ذخیره نمی‌کند. بازهٔ نمایش ۳۰ روزه است و پاک‌سازی خودکار این جدول هنوز فعال نیست.

[پشتیبان‌گیری و تمرین بازیابی SQLite](docs/deploy/docker.md#online-sqlite-snapshots)

## کار با نسخهٔ وب

- از «خونهٔ بائو» می‌تونی لحن هر حالت رو جدا تنظیم کنی، برای خودت نامه بنویسی، برنامه بسازی یا با پشتیبانی حرف بزنی. برگشت به چت از بالای صفحه انجام می‌شه.
- با Ctrl+K تاریخچه رو جستجو کن. شاخهٔ تازه تا ۱۰۰ نوبت کامل پیش از پیام انتخابی رو کپی می‌کنه. ادامهٔ جواب ناتمام از متن دریافت‌شده در همون تب ساخته می‌شه.
- پیش‌نویس متنی چت معمولی روی سرور تا هفت روز می‌مونه. چت موقت از حافظه استفاده نمی‌کنه، در تاریخچه نمیاد و سرور بعد از ۲۴ ساعت پاکش می‌کنه. سرویس مدل می‌تونه سیاست نگهداری جداگانه داشته باشه.
- فایل TXT با UTF-8 و PDF متنی تا ۱٫۵ مگابایت در مرورگر پردازش می‌شن. تا ۵۰۰۰ نویسه از ۲۰ صفحهٔ اول PDF به پیام اضافه می‌شه. فایل اصلی به سرور نمی‌ره. متن ارسالی بخشی از تاریخچه‌ست و با حذف گفتگو پاک می‌شه.
- از تنظیمات، کد بازیابی یک‌بارمصرف بساز و جای امن نگه دار. بازیابی رمز تمام نشست‌های قبلی رو می‌بنده. تنظیمات، دفترچه و نامه‌ها روی سرور هستن و رمزگذاری سرتاسری ندارن.
- لینک اشتراک پاسخ می‌تونه یک ساعت، یک روز یا یک هفته اعتبار داشته باشه. هر کسی لینک رو داشته باشه متن پیش‌نمایش رو می‌بینه. با ساخت لینک جدید یا لغو دسترسی، لینک قبلی از کار می‌افته.

## مدیریت و نگهداری

- نقش پشتیبانی با متغیر اختیاری BAO_SUPPORT_TOKEN فعال می‌شه. یک توکن مستقل با `openssl rand -hex 32` بساز. این نقش در /admin فقط به تیکت‌ها دسترسی داره. تغییرات موفق مدیر و پشتیبانی با زمان، نقش و نوع تغییر ثبت می‌شن.
- در ویرایش هر مدل، سلامت و سرعت رو دستی مشخص کن. نقش اصلی، جایگزین و عادی برای هر کاربرد جداست. بائو پیش از ارسال از بین مدل‌های مجاز انتخاب می‌کنه. پس از شروع درخواست، مدل عوض نمی‌شه. حالت فایل رو فقط برای مدل‌هایی فعال کن که باید متن پیوست رو بخونن.
- سقف‌ها برای هر شناسهٔ مدل روی کل چت‌های برنامه در بازه‌های متحرک ۲۴ ساعت و ۳۰ روز هستن. صفر یعنی بدون سقف. برای کنترل هزینه، سرور معادل ۱۰۰ هزار توکن ورودی و حداکثر خروجی رو موقتاً رزرو می‌کنه و بعد با گزارش سرویس تطبیق می‌ده. در نبود گزارش، رزرو تا پایان بازه باقی می‌مونه. این سقف جای محدودیت صورتحساب سرویس رو نمی‌گیره. درخواست مستقیم به مسیر مستقل /v1 تحت این سقف چت نیست.
- مبالغ فروش به تومان و هزینهٔ مدل به دلار هستن. برای برآورد سود در پرداخت‌ها، نرخ تبدیل رو وارد کن. کد هدیه یا تخفیف یک‌بارمصرف در مدیریت فروشگاه ساخته می‌شه. تأیید پرداخت همچنان دستیه.
- [بکاپ روزانه Docker](docs/deploy/docker.md#daily-docker-snapshots) و [چک‌لیست پیشرفت](docs/product/plan.fa.md) رو پیش از انتشار بررسی کن.

### ورود دومرحله‌ای اختیاری مدیر

اول ملی‌پیامک را در پنل راه‌اندازی و دریافت SMS را آزمایش کن. سپس BAO_ADMIN_PHONE را در فایل خصوصی .env روی شمارهٔ مدیر بگذار و سرویس را با `docker compose up -d --force-recreate bao` دوباره بساز. توکن مدیر و کد پیامک برای ورود لازم می‌شوند. کد دو دقیقه و نشست مدیر ده دقیقه اعتبار دارد. اگر پیامک در دسترس نبود، مدیر سرور می‌تواند با دسترسی مستقیم به .env، توکن را با خروجی تازهٔ `openssl rand -hex 32` جایگزین کند، BAO_ADMIN_PHONE را موقتاً خالی کند و سرویس را دوباره بسازد. BAO_SETTINGS_KEY را تغییر نده. پیش از بازکردن دسترسی عمومی، پیامک و ورود دومرحله‌ای را دوباره فعال و آزمایش کن.

در فروشگاه، سقف فروش کلاه و شال به‌صورت جداگانه تنظیم می‌شود. مقدار منفی یک یعنی نامحدود، صفر فروش را می‌بندد. هر سفارش در انتظار یا تأییدشده یک واحد از ظرفیت را می‌گیرد. رد شدن سفارش ظرفیت را آزاد می‌کند.
