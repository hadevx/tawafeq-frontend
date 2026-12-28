import React, { useEffect, useMemo, useRef, useState } from "react";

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
  const [posts, setPosts] = useState([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [publishError, setPublishError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [reportedPostIds, setReportedPostIds] = useState(() => new Set());
  const [reportingPostId, setReportingPostId] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [adminReports, setAdminReports] = useState([]);
  const [adminEnabled, setAdminEnabled] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [removingPostId, setRemovingPostId] = useState("");
  const [toast, setToast] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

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
          setLoadError(getErrorMessage(error));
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
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const adminReportCounts = useMemo(
    () => new Map(adminReports.map((report) => [report.post.id, report.count])),
    [adminReports],
  );

  function openComposer() {
    setPublishError("");
    dialogRef.current?.showModal();
  }

  async function handlePublish(event) {
    event.preventDefault();
    const text = draft.trim();
    const nickname = name.trim();
    setPublishError("");

    if (text.length < 3 || text.length > 1000) {
      setPublishError("اكتب رسالة من 3 إلى 1000 حرف.");
      return;
    }
    if (nickname.length > 30) {
      setPublishError("الاسم المستعار لازم يكون 30 حرف أو أقل.");
      return;
    }
    if (contactDetailsPattern.test(`${text} ${nickname}`)) {
      setPublishError("لا تنشر أرقامًا أو إيميلات أو روابط.");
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
      setToast("انتشرت رسالتك ✓");
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      setPublishError(getErrorMessage(error));
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleReport(postId) {
    setReportingPostId(postId);
    try {
      await apiRequest(`/posts/${postId}/reports`, { method: "POST" });
      setReportedPostIds((current) => new Set(current).add(postId));
      setToast("وصل بلاغك، شكرًا لك.");
    } catch (error) {
      setToast(getErrorMessage(error));
    } finally {
      setReportingPostId("");
    }
  }

  async function handleAdminLogin(event) {
    event.preventDefault();
    setAdminError("");
    setIsLoadingAdmin(true);

    try {
      const result = await apiRequest("/admin/reports", {
        headers: { "x-admin-key": adminKey },
      });
      setAdminReports(result.reports);
      setAdminEnabled(true);
    } catch (error) {
      setAdminEnabled(false);
      setAdminError(getErrorMessage(error));
    } finally {
      setIsLoadingAdmin(false);
    }
  }

  async function handleRemove(postId) {
    if (!window.confirm("متأكد إنك تبي تحذف الرسالة؟")) {
      return;
    }

    setRemovingPostId(postId);
    setAdminError("");
    try {
      await apiRequest(`/admin/posts/${postId}`, {
        method: "DELETE",
        headers: { "x-admin-key": adminKey },
      });
      setAdminReports((current) => current.filter((report) => report.post.id !== postId));
      setRefreshVersion((version) => version + 1);
      setToast("تم حذف الرسالة.");
    } catch (error) {
      setAdminError(getErrorMessage(error));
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
          {!isLoading && loadError && (
            <p className="feed-message error-message" role="alert">
              {loadError}
            </p>
          )}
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
                    <i className="avatar" aria-hidden="true">
                      {initial}
                    </i>
                    <div className="post-author">
                      <b>{post.name || "شخص مجهول"}</b>
                      <span>{formatAge(post.createdAt)}</span>
                    </div>
                    {adminEnabled && reportCount > 0 && (
                      <small className="report-count">عليها {reportCount} بلاغ</small>
                    )}
                    {adminEnabled ? (
                      <button
                        className="text-button"
                        type="button"
                        disabled={removingPostId === post.id}
                        onClick={() => handleRemove(post.id)}>
                        {removingPostId === post.id ? "جارٍ الحذف…" : "أزل"}
                      </button>
                    ) : (
                      <button
                        className="text-button"
                        type="button"
                        disabled={reportedPostIds.has(post.id) || reportingPostId === post.id}
                        onClick={() => handleReport(post.id)}>
                        {reportedPostIds.has(post.id)
                          ? "وصل بلاغك"
                          : reportingPostId === post.id
                            ? "جارٍ الإرسال…"
                            : "بلّغ"}
                      </button>
                    )}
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
              required
            />
            <button className="button button-primary" type="submit" disabled={isLoadingAdmin}>
              {isLoadingAdmin ? "جارٍ التحقق…" : adminEnabled ? "تحديث البلاغات" : "دخول المشرف"}
            </button>
          </form>
          {adminError && (
            <p className="error-message" role="alert">
              {adminError}
            </p>
          )}
          {adminEnabled && <p className="muted">وضع الإشراف مفعّل لهذه الجلسة.</p>}
        </details>
      </main>

      <dialog
        ref={dialogRef}
        className="composer-dialog"
        aria-labelledby="dialog-title"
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
            required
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
        <p className="status-message" role="status" aria-live="polite">
          {publishError}
        </p>
        <button
          className="text-button close-button"
          type="button"
          onClick={() => dialogRef.current?.close()}>
          إغلاق
        </button>
      </dialog>

      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );
}

export default App;
