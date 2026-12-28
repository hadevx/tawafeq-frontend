import React, { useEffect, useMemo, useRef, useState } from "react";
import { FaMoon, FaSun, FaThumbsDown, FaThumbsUp, FaTwitter } from "react-icons/fa";
import avatarPlaceholder from "./x.jpeg";

// const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const API_BASE_URL = "https://tawafeq-backend.vercel.app/api";
const contactDetailsPattern =
  /https?:|www\.|\S+@\S+\.\S|[\d\u0660-\u0669][\d\u0660-\u0669\s-]{6,}/i;

const apiErrors = {
  api_unreachable: "تعذر الاتصال بالخادم. حاول مرة ثانية.",
  invalid_server_response: "وصل رد غير مفهوم من الخادم.",
  text_must_be_3_to_1000_characters: "اكتب رسالة من 3 إلى 1000 حرف.",
  name_must_be_30_characters_or_less: "الاسم المستعار لازم يكون 30 حرف أو أقل.",
  contact_details_not_allowed: "لا تنشر أرقامًا أو إيميلات أو روابط.",
  rate_limited: "وصلت للحد المسموح. حاول مرة ثانية بعد قليل.",
  http_429: "وصلت للحد المسموح. حاول مرة ثانية بعد قليل.",
  http_502: "تعذر الاتصال بالخادم. حاول مرة ثانية.",
  not_found: "ميزة التفاعل غير متاحة على الخادم بعد. أعد نشر الـ backend ثم جرّب مجددًا.",
  http_404: "ميزة التفاعل غير متاحة على الخادم بعد. أعد نشر الـ backend ثم جرّب مجددًا.",
  admin_not_configured: "إدارة المحتوى غير مهيأة على الخادم.",
  unauthorized: "مفتاح الإدارة غير صحيح.",
  post_not_found: "الرسالة غير موجودة أو سبق حذفها.",
};

async function apiRequest(path, options = {}) {
  const { headers = {}, ...requestOptions } = options;
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...requestOptions,
      headers: {
        ...(requestOptions.body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }
    throw new Error("api_unreachable");
  }

  if (response.status === 204) {
    return null;
  }

  let result;
  try {
    result = await response.json();
  } catch {
    if (response.ok) {
      throw new Error("invalid_server_response");
    }
    result = {};
  }

  if (!response.ok) {
    throw new Error(
      result.error || (response.status === 429 ? "rate_limited" : `http_${response.status}`),
    );
  }

  return result;
}

function getErrorMessage(error) {
  return apiErrors[error.message] || "صار خطأ غير متوقع. حاول مرة ثانية.";
}

function formatAge(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const seconds = (date.getTime() - Date.now()) / 1000;
  const relativeTime = new Intl.RelativeTimeFormat("ar", { numeric: "auto" });

  if (seconds > -60) return "قبل لحظات";
  if (seconds > -3600) return relativeTime.format(Math.round(seconds / 60), "minute");
  if (seconds > -86400) return relativeTime.format(Math.round(seconds / 3600), "hour");
  if (seconds > -604800) return relativeTime.format(Math.round(seconds / 86400), "day");

  return date.toLocaleDateString("ar", { dateStyle: "medium" });
}

function App() {
  const dialogRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("tawafeq-theme");
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : null;
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [posts, setPosts] = useState([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [adminKey, setAdminKey] = useState("");
  const [adminReports, setAdminReports] = useState([]);
  const [adminEnabled, setAdminEnabled] = useState(false);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [removingPostId, setRemovingPostId] = useState("");
  const [toast, setToast] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const isDarkTheme = theme ? theme === "dark" : systemPrefersDark;

  function showToast(message, type = "success") {
    setToast({ message, type });
  }

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event) => setSystemPrefersDark(event.matches);

    mediaQuery.addEventListener("change", updateSystemTheme);
    return () => mediaQuery.removeEventListener("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    if (theme) {
      document.documentElement.dataset.theme = theme;
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    const search = query.trim();
    const searchParam = search ? `?q=${encodeURIComponent(search)}` : "";

    setIsLoading(true);
    setLoadError("");

    apiRequest(`/posts${searchParam}`, { signal: controller.signal })
      .then((result) => setPosts(result.posts))
      .catch((error) => {
        if (error.name !== "AbortError") {
          const message = getErrorMessage(error);
          setLoadError(message);
          showToast(message, "error");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [query, refreshVersion]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const adminReportCounts = useMemo(
    () => new Map(adminReports.map((report) => [report.post.id, report.count])),
    [adminReports],
  );

  const toastElement = toast ? (
    <div
      className={`toast${toast.type === "error" ? " toast-error" : ""}`}
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}>
      {toast.message}
    </div>
  ) : null;

  function openComposer() {
    dialogRef.current?.showModal();
    setIsComposerOpen(true);
  }

  function toggleTheme() {
    const nextTheme = isDarkTheme ? "light" : "dark";
    localStorage.setItem("tawafeq-theme", nextTheme);
    setTheme(nextTheme);
  }

  async function handlePublish(event) {
    event.preventDefault();
    const text = draft.trim();
    const nickname = name.trim();

    if (text.length < 3 || text.length > 1000) {
      showToast("اكتب رسالة من 3 إلى 1000 حرف.", "error");
      return;
    }
    if (nickname.length > 30) {
      showToast("الاسم المستعار لازم يكون 30 حرف أو أقل.", "error");
      return;
    }
    if (contactDetailsPattern.test(`${text} ${nickname}`)) {
      showToast("لا تنشر أرقامًا أو إيميلات أو روابط.", "error");
      return;
    }

    setIsPublishing(true);
    try {
      await apiRequest("/posts", {
        method: "POST",
        body: JSON.stringify({ text, name: nickname }),
      });
      setDraft("");
      setName("");
      dialogRef.current?.close();
      showToast("انتشرت رسالتك ✓");
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleReaction(postId, type) {
    try {
      await apiRequest(`/posts/${postId}/reactions`, {
        method: "POST",
        body: JSON.stringify({ type }),
      });

      const field = type === "like" ? "likes" : "dislikes";
      setPosts((current) =>
        current.map((post) =>
          post.id === postId ? { ...post, [field]: (post[field] || 0) + 1 } : post,
        ),
      );
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    }
  }

  async function handleAdminLogin(event) {
    event.preventDefault();
    if (!adminKey.trim()) {
      showToast("أدخل مفتاح الإدارة.", "error");
      return;
    }

    setIsLoadingAdmin(true);

    try {
      const result = await apiRequest("/admin/reports", {
        headers: { "x-admin-key": adminKey },
      });
      setAdminReports(result.reports);
      setAdminEnabled(true);
    } catch (error) {
      setAdminEnabled(false);
      showToast(getErrorMessage(error), "error");
    } finally {
      setIsLoadingAdmin(false);
    }
  }

  async function handleRemove(postId) {
    if (!window.confirm("متأكد إنك تبي تحذف الرسالة؟")) {
      return;
    }

    setRemovingPostId(postId);
    try {
      await apiRequest(`/admin/posts/${postId}`, {
        method: "DELETE",
        headers: { "x-admin-key": adminKey },
      });
      setAdminReports((current) => current.filter((report) => report.post.id !== postId));
      setRefreshVersion((version) => version + 1);
      showToast("تم حذف الرسالة.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setRemovingPostId("");
    }
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="/" aria-label="توافق فكري، الرئيسية">
          توافق فكري.
        </a>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث في الرسائل..."
          aria-label="ابحث في الرسائل"
        />
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label={isDarkTheme ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
          title={isDarkTheme ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}>
          {isDarkTheme ? <FaSun aria-hidden="true" /> : <FaMoon aria-hidden="true" />}
        </button>
      </header>

      <main>
        <h1>اكتب الرساله اللي ما راح ترسلها حق احد</h1>
        <p className="subtitle">كل شي هني مسموح أخذ راحتك</p>
        <p className="intro muted">اكتب. شارك. اقرأ. يمكن تلقى أحد يحس بنفس شعورك.</p>

        <section className="composer-card" aria-labelledby="composer-title">
          <h2 id="composer-title">شنو ودك تقولنا اليوم</h2>
          <p className="muted">مساحة تنتظر كلماتك...</p>
          <button
            className="button button-primary button-wide"
            type="button"
            onClick={openComposer}>
            ← اكتب اللي بخاطرك
          </button>
        </section>

        <section aria-labelledby="feed-title">
          <h2 className="section-title" id="feed-title">
            من أفكار الناس اليوم
          </h2>

          {isLoading && <p className="feed-message muted">لحظة…</p>}
          {!isLoading && !loadError && posts.length === 0 && (
            <p className="feed-message muted">
              {query.trim() ? "ما لقينا رسالة بهالكلام." : "لسه ما أحد كتب. ابدأ أنت."}
            </p>
          )}

          <div className="post-list">
            {posts.map((post) => {
              const reportCount = adminReportCounts.get(post.id) || 0;
              const initial = post.name ? Array.from(post.name)[0] : "؟";

              return (
                <article className="post-card" key={post.id}>
                  <p className="post-text">{post.text}</p>
                  <div className="post-meta">
                    {post.name ? (
                      <i className="avatar" aria-hidden="true">
                        {initial}
                      </i>
                    ) : (
                      <img
                        className="avatar"
                        src={avatarPlaceholder}
                        alt=""
                        // style={{ transform: "scale(1.2)" }}
                      />
                    )}
                    <div className="post-author">
                      <b>{post.name || "شخص مجهول"}</b>
                      <span>{formatAge(post.createdAt)}</span>
                    </div>
                    {adminEnabled && reportCount > 0 && (
                      <small className="report-count">عليها {reportCount} بلاغ</small>
                    )}
                    <div className="post-actions">
                      {adminEnabled && (
                        <button
                          className="text-button"
                          type="button"
                          disabled={removingPostId === post.id}
                          onClick={() => handleRemove(post.id)}>
                          {removingPostId === post.id ? "جارٍ الحذف…" : "أزل"}
                        </button>
                      )}
                      <div className="post-reactions" aria-label="التفاعل مع الرسالة">
                        <button
                          className="reaction-button"
                          type="button"
                          aria-label={`إعجاب، ${post.likes || 0}`}
                          onClick={() => handleReaction(post.id, "like")}>
                          <FaThumbsUp aria-hidden="true" />
                          <span>{post.likes || 0}</span>
                        </button>
                        <button
                          className="reaction-button"
                          type="button"
                          aria-label={`عدم إعجاب، ${post.dislikes || 0}`}
                          onClick={() => handleReaction(post.id, "dislike")}>
                          <FaThumbsDown aria-hidden="true" />
                          <span>{post.dislikes || 0}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <details className="admin-tools">
          <summary>إدارة المحتوى</summary>
          <p className="muted">
            للمشرفين فقط. أدخل مفتاح الإدارة الذي أُعدّ على الخادم؛ لا تحفظه الصفحة.
          </p>
          <form className="admin-form" onSubmit={handleAdminLogin}>
            <input
              type="password"
              autoComplete="new-password"
              value={adminKey}
              onChange={(event) => setAdminKey(event.target.value)}
              placeholder="مفتاح الإدارة"
              aria-label="مفتاح الإدارة"
            />
            <button className="button button-primary" type="submit" disabled={isLoadingAdmin}>
              {isLoadingAdmin ? "جارٍ التحقق…" : adminEnabled ? "تحديث البلاغات" : "دخول المشرف"}
            </button>
          </form>
          {adminEnabled && <p className="muted">وضع الإشراف مفعّل لهذه الجلسة.</p>}
        </details>
      </main>

      <footer className="site-footer">
        <span>Created by</span>
        <a
          href="https://x.com/lostinmarbia"
          target="_blank"
          rel="noreferrer"
          aria-label="حساب lostinmarbia على X">
          <FaTwitter aria-hidden="true" />
          <span>@lostinmarbia</span>
        </a>
      </footer>

      <dialog
        ref={dialogRef}
        className="composer-dialog"
        aria-labelledby="dialog-title"
        onClose={() => setIsComposerOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            dialogRef.current.close();
          }
        }}>
        <h2 id="dialog-title">شنو ودك تقولنا اليوم</h2>
        <form onSubmit={handlePublish}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={1000}
            placeholder="اكتب هنا..."
            aria-label="رسالتك"
            autoFocus
          />
          <p className="character-count muted">{draft.length} / 1000</p>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={30}
            placeholder="اسم مستعار (اختياري)"
            aria-label="اسم مستعار (اختياري)"
          />
          <button
            className="button button-primary button-wide"
            type="submit"
            disabled={isPublishing}>
            {isPublishing ? "جارٍ النشر…" : "انشر"}
          </button>
        </form>
        <p className="dialog-note muted">الكل بيقرأ رسالتك، وما تقدر تمسحها بعد النشر.</p>
        <button
          className="text-button close-button"
          type="button"
          onClick={() => dialogRef.current?.close()}>
          إغلاق
        </button>
        {isComposerOpen && toastElement}
      </dialog>

      {!isComposerOpen && toastElement}
    </>
  );
}

export default App;
