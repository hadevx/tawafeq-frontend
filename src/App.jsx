import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FaMoon,
  FaPlus,
  FaSun,
  FaThumbsDown,
  FaThumbsUp,
  FaTwitter,
} from "react-icons/fa";
import avatarImage from "../pa.jpg";

// const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const API_BASE_URL = "https://tawafeq-backend.vercel.app/api";
const contactDetailsPattern =
  /https?:|www\.|\S+@\S+\.\S|[\d\u0660-\u0669][\d\u0660-\u0669\s-]{6,}/i;

const apiErrors = {
  api_unreachable: "تعذر الاتصال بالخادم. حاول مرة ثانية.",
  invalid_server_response: "وصل رد غير مفهوم من الخادم.",
  text_must_be_3_to_1000_characters: "اكتب رسالة من 3 إلى 1000 حرف.",
  comment_text_must_be_3_to_500_characters: "اكتب تعليقًا من 3 إلى 500 حرف.",
  name_must_be_30_characters_or_less: "الاسم المستعار لازم يكون 30 حرف أو أقل.",
  contact_details_not_allowed: "لا تنشر أرقامًا أو إيميلات أو روابط.",
  rate_limited: "وصلت للحد المسموح. حاول مرة ثانية بعد قليل.",
  http_429: "وصلت للحد المسموح. حاول مرة ثانية بعد قليل.",
  http_502: "تعذر الاتصال بالخادم. حاول مرة ثانية.",
  not_found: "الميزة غير متاحة على الخادم بعد. أعد نشر الـ backend ثم جرّب مجددًا.",
  http_404: "الميزة غير متاحة على الخادم بعد. أعد نشر الـ backend ثم جرّب مجددًا.",
  admin_not_configured: "إدارة المحتوى غير مهيأة على الخادم.",
  unauthorized: "مفتاح الإدارة غير صحيح.",
  post_not_found: "الرسالة غير موجودة أو سبق حذفها.",
  comment_not_found: "التعليق غير موجود أو سبق حذفه.",
  invalid_avatar_style: "اختيار الصورة غير صالح.",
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
  const commentDialogRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("tawafeq-theme");
    return savedTheme === "light" ? "light" : "dark";
  });
  const [posts, setPosts] = useState([]);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [expandedComments, setExpandedComments] = useState(() => new Set());
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentNames, setCommentNames] = useState({});
  const [loadingComments, setLoadingComments] = useState({});
  const [submittingComments, setSubmittingComments] = useState({});
  const [removingCommentId, setRemovingCommentId] = useState("");
  const [activeCommentPostId, setActiveCommentPostId] = useState(null);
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
  const [avatarStyle, setAvatarStyle] = useState("image");
  const [isLoadingAvatarStyle, setIsLoadingAvatarStyle] = useState(true);
  const [isSavingAvatarStyle, setIsSavingAvatarStyle] = useState(false);
  const [removingPostId, setRemovingPostId] = useState("");
  const [toast, setToast] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isAtPageBottom, setIsAtPageBottom] = useState(false);
  const isDarkTheme = theme === "dark";

  function showToast(message, type = "success") {
    setToast({ message, type });
  }

  useEffect(() => {
    if (theme) {
      document.documentElement.dataset.theme = theme;
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/settings/avatar", { signal: controller.signal })
      .then((result) => setAvatarStyle(result.style))
      .catch((error) => {
        if (error.name !== "AbortError") {
          showToast(getErrorMessage(error), "error");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingAvatarStyle(false);
        }
      });

    return () => controller.abort();
  }, []);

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

  useEffect(() => {
    const updateBottomVisibility = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      setIsAtPageBottom(
        maxScroll > 0 && window.scrollY > 0 && window.scrollY >= maxScroll - 24,
      );
    };

    window.addEventListener("scroll", updateBottomVisibility, { passive: true });
    window.addEventListener("resize", updateBottomVisibility);
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateBottomVisibility);
    resizeObserver?.observe(document.body);
    updateBottomVisibility();

    return () => {
      window.removeEventListener("scroll", updateBottomVisibility);
      window.removeEventListener("resize", updateBottomVisibility);
      resizeObserver?.disconnect();
    };
  }, []);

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

  async function loadComments(postId, offset = 0) {
    setLoadingComments((current) => ({ ...current, [postId]: true }));
    try {
      const result = await apiRequest(
        `/posts/${postId}/comments?limit=20&offset=${offset}`,
      );
      setCommentsByPost((current) => {
        const previous = current[postId];
        const items =
          offset === 0 ? result.comments : [...(previous?.items || []), ...result.comments];
        return {
          ...current,
          [postId]: {
            items: [...new Map(items.map((comment) => [comment.id, comment])).values()].sort(
              (first, second) =>
                new Date(first.createdAt).getTime() -
                new Date(second.createdAt).getTime(),
            ),
            total: result.total,
            hasMore: result.hasMore,
            loadedCount: offset + result.comments.length,
            loaded: true,
          },
        };
      });
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setLoadingComments((current) => ({ ...current, [postId]: false }));
    }
  }

  function toggleComments(postId) {
    if (expandedComments.has(postId)) {
      setExpandedComments((current) => {
        const next = new Set(current);
        next.delete(postId);
        return next;
      });
      return;
    }

    setExpandedComments((current) => new Set(current).add(postId));
    if (!commentsByPost[postId]?.loaded) {
      loadComments(postId);
    }
  }

  function openCommentDialog(postId) {
    setActiveCommentPostId(postId);
    commentDialogRef.current?.showModal();
  }

  async function handleCommentSubmit(event, postId) {
    event.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    const nickname = (commentNames[postId] || "").trim();

    if (text.length < 3 || text.length > 500) {
      showToast("اكتب تعليقًا من 3 إلى 500 حرف.", "error");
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

    setSubmittingComments((current) => ({ ...current, [postId]: true }));
    try {
      const result = await apiRequest(`/posts/${postId}/comments`, {
        method: "POST",
        body: JSON.stringify({ text, name: nickname }),
      });
      setCommentsByPost((current) => {
        const previous = current[postId] || {
          items: [],
          total: 0,
          hasMore: false,
          loadedCount: 0,
          loaded: false,
        };
        return {
          ...current,
          [postId]: {
            ...previous,
            items: [...previous.items, result.comment].sort(
              (first, second) =>
                new Date(first.createdAt).getTime() -
                new Date(second.createdAt).getTime(),
            ),
            total: previous.total + 1,
          },
        };
      });
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, commentCount: (post.commentCount || 0) + 1 }
            : post,
        ),
      );
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      showToast("تمت إضافة تعليقك.");
      commentDialogRef.current?.close();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setSubmittingComments((current) => ({ ...current, [postId]: false }));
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

  async function handleAvatarStyleChange(event) {
    const style = event.target.value;
    setIsSavingAvatarStyle(true);
    try {
      const result = await apiRequest("/admin/settings/avatar", {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify({ style }),
      });
      setAvatarStyle(result.style);
      showToast("تم تحديث مظهر صور المستخدمين.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setIsSavingAvatarStyle(false);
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

  async function handleRemoveComment(postId, commentId) {
    if (!window.confirm("متأكد إنك تبي تحذف التعليق؟")) {
      return;
    }

    setRemovingCommentId(commentId);
    try {
      await apiRequest(`/admin/comments/${commentId}`, {
        method: "DELETE",
        headers: { "x-admin-key": adminKey },
      });
      setCommentsByPost((current) => {
        const previous = current[postId];
        if (!previous) return current;

        const commentIndex = previous.items.findIndex((comment) => comment.id === commentId);
        const total = Math.max(previous.total - 1, 0);
        const loadedCount = Math.max(
          previous.loadedCount -
            (commentIndex >= 0 && commentIndex < previous.loadedCount ? 1 : 0),
          0,
        );
        return {
          ...current,
          [postId]: {
            ...previous,
            items: previous.items.filter((comment) => comment.id !== commentId),
            total,
            loadedCount,
            hasMore: total > loadedCount,
          },
        };
      });
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, commentCount: Math.max((post.commentCount || 0) - 1, 0) }
            : post,
        ),
      );
      showToast("تم حذف التعليق.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setRemovingCommentId("");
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
        <section className="hero" aria-labelledby="hero-title">
          <p className="hero-kicker">
            <span className="status-dot" /> مساحة لكلامك
          </p>
          <h1 id="hero-title">اكتب الرساله اللي ما راح ترسلها حق احد</h1>
          <p className="subtitle">كل شي هني مسموح أخذ راحتك</p>
          <p className="intro muted">اكتب. شارك. اقرأ. يمكن تلقى أحد يحس بنفس شعورك.</p>
        </section>

        <section className="composer-card" aria-labelledby="composer-title">
          <div className="composer-copy">
            <span className="composer-label">مساحة مجهولة، صوتك مسموع</span>
            <h2 id="composer-title">شنو ودك تقولنا اليوم</h2>
            <p className="muted">مساحة تنتظر كلماتك...</p>
          </div>
          <button
            className="button button-primary composer-cta"
            type="button"
            onClick={openComposer}>
            ← اكتب اللي بخاطرك
          </button>
        </section>

        <section className="feed-section" aria-labelledby="feed-title">
          <div className="feed-heading">
            <div>
              <span className="section-kicker">مساحة مشتركة</span>
              <h2 className="section-title" id="feed-title">
                من أفكار الناس اليوم
              </h2>
            </div>
          </div>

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
                    {avatarStyle === "image" ? (
                      <img className="avatar avatar-image" src={avatarImage} alt="" />
                    ) : (
                      <i className="avatar" aria-hidden="true">
                        {post.name ? initial : "؟"}
                      </i>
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
                      <button
                        className="comments-toggle"
                        type="button"
                        disabled={loadingComments[post.id] && !commentsByPost[post.id]}
                        aria-expanded={expandedComments.has(post.id)}
                        onClick={() => toggleComments(post.id)}>
                        التعليقات ({post.commentCount || 0})
                      </button>
                    </div>
                  </div>
                  {expandedComments.has(post.id) && (
                    <section className="comments-panel" aria-label="تعليقات الرسالة">
                      <h3>التعليقات</h3>
                      {loadingComments[post.id] && !commentsByPost[post.id] && (
                        <p className="muted">جارٍ تحميل التعليقات…</p>
                      )}
                      {!loadingComments[post.id] && !commentsByPost[post.id]?.loaded && (
                        <button
                          className="text-button load-comments"
                          type="button"
                          onClick={() => loadComments(post.id)}>
                          إعادة تحميل التعليقات
                        </button>
                      )}
                      {commentsByPost[post.id]?.items.map((comment) => (
                        <article className="comment" key={comment.id}>
                          <p>{comment.text}</p>
                          <div className="comment-meta">
                            <b>{comment.name || "شخص مجهول"}</b>
                            <span>{formatAge(comment.createdAt)}</span>
                            {adminEnabled && (
                              <button
                                className="text-button comment-delete-button"
                                type="button"
                                aria-label="حذف التعليق"
                                disabled={removingCommentId === comment.id}
                                onClick={() => handleRemoveComment(post.id, comment.id)}>
                                {removingCommentId === comment.id ? "جارٍ الحذف…" : "حذف"}
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                      {commentsByPost[post.id] &&
                        commentsByPost[post.id].items.length === 0 &&
                        !loadingComments[post.id] && (
                          <p className="muted">ما فيه تعليقات. كن أول من يكتب.</p>
                        )}
                      {commentsByPost[post.id]?.hasMore && (
                        <button
                          className="text-button load-comments"
                          type="button"
                          disabled={loadingComments[post.id]}
                          onClick={() =>
                            loadComments(post.id, commentsByPost[post.id].loadedCount)
                          }>
                          {loadingComments[post.id] ? "جارٍ التحميل…" : "تحميل تعليقات أقدم"}
                        </button>
                      )}
                      <button
                        className="button button-primary comment-compose-trigger"
                        type="button"
                        onClick={() => openCommentDialog(post.id)}>
                        اكتب تعليقًا
                      </button>
                    </section>
                  )}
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
          {adminEnabled && (
            <label className="admin-avatar-setting" htmlFor="avatar-style">
              <span>مظهر صور المستخدمين</span>
              <select
                id="avatar-style"
                value={avatarStyle}
                onChange={handleAvatarStyleChange}
                disabled={isLoadingAvatarStyle || isSavingAvatarStyle}>
                <option value="image">صورة pa.jpg</option>
                <option value="initial">الحرف الأول</option>
              </select>
              <small>سيظهر الاختيار نفسه للزوار جميعًا.</small>
            </label>
          )}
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

      {isAtPageBottom && (
        <button className="share-fab" type="button" onClick={openComposer}>
          <FaPlus aria-hidden="true" />
          <span>شارك فكرتك الآن</span>
        </button>
      )}

      <dialog
        ref={commentDialogRef}
        className="composer-dialog comment-dialog"
        aria-labelledby="comment-dialog-title"
        onClose={() => setActiveCommentPostId(null)}
        onClick={(event) => {
          if (event.target === commentDialogRef.current) {
            commentDialogRef.current.close();
          }
        }}>
        {activeCommentPostId && toastElement}
        <h2 id="comment-dialog-title">اكتب تعليقك</h2>
        <form
          className="comment-form"
          onSubmit={(event) => handleCommentSubmit(event, activeCommentPostId)}>
          <textarea
            value={activeCommentPostId ? commentDrafts[activeCommentPostId] || "" : ""}
            onChange={(event) =>
              setCommentDrafts((current) => ({
                ...current,
                [activeCommentPostId]: event.target.value,
              }))
            }
            maxLength={500}
            placeholder="اكتب تعليقك..."
            aria-label="تعليقك"
            autoFocus
            required
          />
          <input
            value={activeCommentPostId ? commentNames[activeCommentPostId] || "" : ""}
            onChange={(event) =>
              setCommentNames((current) => ({
                ...current,
                [activeCommentPostId]: event.target.value,
              }))
            }
            maxLength={30}
            placeholder="اسم مستعار (اختياري)"
            aria-label="اسم مستعار للتعليق (اختياري)"
          />
          <button
            className="button button-primary button-wide"
            type="submit"
            disabled={!activeCommentPostId || submittingComments[activeCommentPostId]}>
            {activeCommentPostId && submittingComments[activeCommentPostId]
              ? "جارٍ الإرسال…"
              : "أضف تعليقًا"}
          </button>
        </form>
        <button
          className="text-button close-button"
          type="button"
          onClick={() => commentDialogRef.current?.close()}>
          إغلاق
        </button>
      </dialog>

      {!isComposerOpen && !activeCommentPostId && toastElement}
    </>
  );
}

export default App;
