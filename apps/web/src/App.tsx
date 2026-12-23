import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { api, session, errorText, type Settings, type Profile } from "./api";
import { Access, type IdentityResult, googleCallback } from "./Access";
import LatticeLoader from "./farsify/lattice-loader";
import "@fontsource-variable/vazirmatn";
const Shared = lazy(() =>
  import("./Library").then((m) => ({ default: m.Shared })),
);
type WorkspaceComponent = typeof import("./Workspace").default;
const Admin = lazy(() => import("./Admin").then((m) => ({ default: m.Admin })));
function useTheme(p?: Settings) {
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.classList.toggle(
        "dark",
        p?.theme === "dark" ||
          p?.theme === "gothic" ||
          p?.theme === "programming" ||
          p?.theme === "rain" ||
          (p?.theme === "system" && media.matches),
      );
      document.documentElement.dataset.theme =
        p?.theme === "system"
          ? media.matches
            ? "dark"
            : "light"
          : p?.theme || "light";
    };
    apply();
    media.addEventListener("change", apply);
    document.documentElement.lang = p?.language || "fa";
    document.documentElement.dir = p?.language === "en" ? "ltr" : "rtl";
    return () => media.removeEventListener("change", apply);
  }, [p]);
}
export default function App() {
  if (location.pathname === "/admin") {
    const en = location.search === "?lang=en";
    return (
      <main className="standalone" dir={en ? "ltr" : "rtl"}>
        <Suspense fallback={<div className="loading">بائو …</div>}>
          <Admin t={(fa, eng) => (en ? eng : fa)} en={en} />
        </Suspense>
      </main>
    );
  }
  if (location.pathname === "/shared")
    return (
      <Suspense fallback={null}>
        <Shared />
      </Suspense>
    );
  return <Client />;
}
function Client() {
  const [Workspace, setWorkspace] = useState<WorkspaceComponent>();
  const [profile, setProfile] = useState<Profile>();
  const [loading, load] = useState(true);
  const [register, signUp] = useState(false);
  const [enrollment, enroll] = useState("");
  const initialized = useRef(false);
  const [error, fail] = useState("");
  const [guestEn, language] = useState(false);
  const [busy, lock] = useState(false);
  const en = profile ? profile.settings.language === "en" : guestEn;
  useEffect(() => {
    if (profile) language(profile.settings.language === "en");
  }, [profile?.settings.language]);
  const t = (fa: string, eng: string) => (en ? eng : fa);
  useTheme(profile?.settings);
  async function init() {
    try {
      const current = await api<Profile>("/me/settings");
      const module = await import("./Workspace");
      setWorkspace(() => module.default);
      setProfile(current);
    } catch (e) {
      if ((e as Error).message !== "unauthorized") fail(errorText(e, en));
    } finally {
      load(false);
    }
  }
  async function identified(result: IdentityResult) {
    if ("token" in result) {
      session(result.token);
      enroll("");
      await init();
    } else {
      enroll(result.enrollment);
      signUp(true);
      load(false);
    }
  }
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      if (location.pathname === "/auth/google/callback") {
        const english = sessionStorage.getItem("bao.google.language") === "en";
        language(english);
        googleCallback()
          .then(identified)
          .catch((e) => {
            fail(errorText(e, english));
            load(false);
          });
      } else void init();
    }
    const end = () => {
      session("");
      setProfile(undefined);
      enroll("");
      signUp(false);
      fail("");
      history.replaceState(null, "", "/");
    };
    window.addEventListener("expired", end);
    return () => window.removeEventListener("expired", end);
  }, []);
  if (loading)
    return (
      <div className="loading">
        <LatticeLoader
          label={
            document.documentElement.lang === "en"
              ? "BAO is getting ready"
              : "بائو دارد آماده می‌شود"
          }
          showTimer={false}
          color="var(--accent)"
          fontSize={16}
        />
      </div>
    );
  if (!profile || !Workspace)
    return (
      <Access
        {...{ t, en, register, busy, error, identified, fail, lock }}
        enrolling={!!enrollment}
        toggle={() => {
          enroll("");
          signUp(!register);
          fail("");
        }}
        language={() => language(!en)}
        submit={async (e) => {
          e.preventDefault();
          if (busy) return;
          lock(true);
          fail("");
          const values = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const r = await api<{ token: string }>(
              "/auth/" + (register ? "register" : "login"),
              "POST",
              enrollment ? { ...values, enrollment } : values,
            );
            session(r.token);
            enroll("");
            if (register && en)
              await api("/me/settings", "PATCH", { language: "en" });
            await init();
          } catch (e) {
            const key = (e as Error).message;
            if (
              enrollment &&
              (key === "verification_failed" || key === "conflict")
            ) {
              enroll("");
              signUp(false);
            }
            fail(
              register && key === "unauthorized"
                ? t(
                    "این اسم قبلاً گرفته شده. یه اسم دیگه امتحان کن.",
                    "This username is already taken.",
                  )
                : errorText(e, en),
            );
          } finally {
            lock(false);
          }
        }}
      />
    );
  return (
    <Workspace
      profile={profile}
      change={setProfile}
      logout={() => {
        session("");
        setProfile(undefined);
        signUp(false);
        fail("");
        history.replaceState(null, "", "/");
      }}
    />
  );
}
