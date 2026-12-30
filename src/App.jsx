import React, { useEffect, useMemo, useRef, useState } from "react";
import { LottieLight } from "lottie-react";
import {
  FaCheckCircle,
  FaMoon,
  FaSun,
  FaThumbtack,
  FaThumbsDown,
  FaThumbsUp,
  FaTwitter,
} from "react-icons/fa";
import anonymousAvatar from "./x.jpeg";
import loaderAnimation from "./loader.json";
import paAvatar from "../pa.jpg";

function LoadingIndicator({ message }) {
  return (
    <div className="feed-message muted loading-indicator" role="status" aria-live="polite">
      <LottieLight
        src={loaderAnimation}
        autoplay
        loop
        className="loading-animation"
        aria-hidden="true"
      />
      <span>{message}</span>
    </div>
  );
}

const avatarOptions = Object.entries(
  import.meta.glob("./avatar/*.webp", { eager: true, import: "default" }),
)
  .map(([path, src]) => ({
    id: path.replace("./avatar/", "").replace(".webp", ""),
    src,
  }))
  .sort((first, second) => Number(first.id) - Number(second.id));
const avatarImages = Object.fromEntries(avatarOptions.map(({ id, src }) => [id, src]));

function AvatarPicker({ selectedId, onSelect }) {
  return (
    <fieldset className="avatar-picker">
      <legend>اختر صورة رمزية (اختياري)</legend>
      <div className="avatar-options">
        <button
          className={`avatar-option${selectedId === "" ? " selected" : ""}`}
          type="button"
          aria-label="الصورة الافتراضية"
          aria-pressed={selectedId === ""}
          onClick={() => onSelect("")}>
          <img src={anonymousAvatar} alt="" />
        </button>
        {avatarOptions.map(({ id, src }) => (
          <button
            className={`avatar-option${selectedId === id ? " selected" : ""}`}
            key={id}
            type="button"
            aria-label={`الصورة الرمزية ${id}`}
            aria-pressed={selectedId === id}
            onClick={() => onSelect(id)}>
            <img src={src} alt="" />
          </button>
        ))}
      </div>
    </fieldset>
  );
}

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
  invalid_strikethrough_range: "حدد نصًا صالحًا للشطب.",
  invalid_avatar_style: "اختيار الصورة غير صالح.",
  invalid_avatar_id: "اختيار الصورة غير صالح.",
  invalid_pin_state: "تعذر تغيير حالة التثبيت.",
  invalid_verification_state: "تعذر تغيير حالة التوثيق.",
  invalid_comments_state: "تعذر تغيير حالة التعليقات.",
  comments_closed: "التعليقات مغلقة لهذه الفكرة.",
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

function getSelectedTextRange(element) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
    return null;
  }

  function getOffset(container, offset) {
    const precedingText = document.createRange();
    precedingText.selectNodeContents(element);
    precedingText.setEnd(container, offset);
    return precedingText.toString().length;
  }

  const start = getOffset(range.startContainer, range.startOffset);
  const end = getOffset(range.endContainer, range.endOffset);
  return end > start ? { start, end } : null;
}

function isRangeStruck(struckRanges = [], selectedRange) {
  return Boolean(
    selectedRange &&
      struckRanges.some(
        (range) => selectedRange.start < range.end && selectedRange.end > range.start,
      ),
  );
}

function renderPostText(text, struckRanges = []) {
  const ranges = struckRanges
    .filter(
      (range) =>
        Number.isInteger(range.start) &&
        Number.isInteger(range.end) &&
        range.start >= 0 &&
        range.end > range.start &&
        range.start < text.length,
    )
    .sort((first, second) => first.start - second.start);
  const content = [];
  let cursor = 0;

  for (const range of ranges) {
    const start = Math.max(cursor, range.start);
    const end = Math.min(text.length, range.end);
    if (start > cursor) {
      content.push(text.slice(cursor, start));
    }
    if (end > start) {
      content.push(
        <span className="struck-text" key={`${start}-${end}`}>
          {text.slice(start, end)}
        </span>,
      );
      cursor = end;
    }
  }

  if (cursor < text.length) {
    content.push(text.slice(cursor));
  }
  return content;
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
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentNames, setCommentNames] = useState({});
  const [loadingComments, setLoadingComments] = useState({});
  const [submittingComments, setSubmittingComments] = useState({});
  const [removingCommentId, setRemovingCommentId] = useState("");
  const [activeCommentPostId, setActiveCommentPostId] = useState(null);
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.search).get("q") || "",
  );
  const [draft, setDraft] = useState("");
  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState("");
  const [commentAvatarIds, setCommentAvatarIds] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [adminKey, setAdminKey] = useState("");
  const [adminReports, setAdminReports] = useState([]);
  const [adminEnabled, setAdminEnabled] = useState(false);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [selectedPostTextRanges, setSelectedPostTextRanges] = useState({});
  const [removingPostId, setRemovingPostId] = useState("");
  const [updatingAvatarPostId, setUpdatingAvatarPostId] = useState("");
  const [updatingPinPostId, setUpdatingPinPostId] = useState("");
  const [updatingVerificationPostId, setUpdatingVerificationPostId] = useState("");
  const [updatingCommentsPostId, setUpdatingCommentsPostId] = useState("");
  const [updatingStrikethroughPostId, setUpdatingStrikethroughPostId] = useState("");
  const [toast, setToast] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [routePostId, setRoutePostId] = useState(() => {
    const match = window.location.pathname.match(/^\/posts\/([^/]+)\/?$/);
    return match ? decodeURIComponent(match[1]) : null;
  });
  const [detailPost, setDetailPost] = useState(null);
  const [detailLoading, setDetailLoading] = useState(Boolean(routePostId));
  const isDarkTheme = theme === "dark";

  function showToast(message, type = "success") {
    setToast({ message, type });
  }

  function captureSelectedPostTextRange(postId, event) {
    const range = getSelectedTextRange(event.currentTarget);
    setSelectedPostTextRanges((current) => ({ ...current, [postId]: range }));
  }

  useEffect(() => {
    if (theme) {
      document.documentElement.dataset.theme = theme;
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  useEffect(() => {
    const updateRoute = () => {
      const match = window.location.pathname.match(/^\/posts\/([^/]+)\/?$/);
      setRoutePostId(match ? decodeURIComponent(match[1]) : null);
    };
    window.addEventListener("popstate", updateRoute);
    return () => window.removeEventListener("popstate", updateRoute);
  }, []);

  useEffect(() => {
    if (!routePostId) {
      setDetailPost(null);
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setDetailPost(null);

    Promise.all([
      apiRequest(`/posts/${encodeURIComponent(routePostId)}`, { signal: controller.signal }),
      apiRequest(
        `/posts/${encodeURIComponent(routePostId)}/comments?limit=100&offset=0`,
        { signal: controller.signal },
      ),
    ])
      .then(([postResult, commentsResult]) => {
        setDetailPost(postResult.post);
        setCommentsByPost((current) => ({
          ...current,
          [routePostId]: {
            items: commentsResult.comments,
            total: commentsResult.total,
            hasMore: commentsResult.hasMore,
            loadedCount: commentsResult.comments.length,
            loaded: true,
          },
        }));
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          showToast(getErrorMessage(error), "error");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [routePostId]);

  useEffect(() => {
    if (routePostId) return undefined;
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
  }, [query, refreshVersion, routePostId]);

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

    function applyTheme() {
      document.documentElement.dataset.theme = nextTheme;
      setTheme(nextTheme);
    }

    if (
      document.startViewTransition &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document.startViewTransition(applyTheme);
    } else {
      applyTheme();
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    if (routePostId) {
      const search = query.trim();
      window.location.assign(search ? `/?q=${encodeURIComponent(search)}` : "/");
    }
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
        body: JSON.stringify({ text, name: nickname, avatarId }),
      });
      setDraft("");
      setName("");
      setAvatarId("");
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
      setDetailPost((current) =>
        current?.id === postId ? { ...current, [field]: (current[field] || 0) + 1 } : current,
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
                new Date(second.createdAt).getTime() -
                new Date(first.createdAt).getTime(),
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
        body: JSON.stringify({
          text,
          name: nickname,
          avatarId: commentAvatarIds[postId] || "",
        }),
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
                new Date(second.createdAt).getTime() -
                new Date(first.createdAt).getTime(),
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
      setDetailPost((current) =>
        current?.id === postId
          ? { ...current, commentCount: (current.commentCount || 0) + 1 }
          : current,
      );
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      setCommentAvatarIds((current) => ({ ...current, [postId]: "" }));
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

  async function handleAvatarChange(post) {
    const style = post.avatarStyle === "pa" ? "default" : "pa";
    setUpdatingAvatarPostId(post.id);
    try {
      const result = await apiRequest(`/admin/posts/${post.id}/avatar`, {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify({ style }),
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, avatarStyle: result.style, avatarId: result.avatarId }
            : item,
        ),
      );
      setDetailPost((current) =>
        current?.id === post.id
          ? { ...current, avatarStyle: result.style, avatarId: result.avatarId }
          : current,
      );
      showToast(style === "pa" ? "تم تعيين صورة pa.jpg." : "تمت استعادة الصورة الافتراضية.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setUpdatingAvatarPostId("");
    }
  }

  async function handleTogglePin(post) {
    const isPinned = !post.isPinned;
    setUpdatingPinPostId(post.id);
    try {
      const result = await apiRequest(`/admin/posts/${post.id}/pin`, {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify({ isPinned }),
      });
      setPosts((current) =>
        current
          .map((item) =>
            item.id === post.id ? { ...item, isPinned: result.isPinned } : item,
          )
          .sort(
            (first, second) =>
              Number(second.isPinned) - Number(first.isPinned) ||
              new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
          ),
      );
      setDetailPost((current) =>
        current?.id === post.id ? { ...current, isPinned: result.isPinned } : current,
      );
      showToast(result.isPinned ? "تم تثبيت الفكرة." : "تم إلغاء تثبيت الفكرة.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setUpdatingPinPostId("");
    }
  }

  async function handleToggleVerification(post) {
    const isVerified = !post.isVerified;
    setUpdatingVerificationPostId(post.id);
    try {
      const result = await apiRequest(`/admin/posts/${post.id}/verification`, {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify({ isVerified }),
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id ? { ...item, isVerified: result.isVerified } : item,
        ),
      );
      setDetailPost((current) =>
        current?.id === post.id
          ? { ...current, isVerified: result.isVerified }
          : current,
      );
      showToast(result.isVerified ? "تم توثيق صاحب الفكرة." : "تم إلغاء التوثيق.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setUpdatingVerificationPostId("");
    }
  }

  async function handleToggleComments(post) {
    const commentsClosed = !post.commentsClosed;
    setUpdatingCommentsPostId(post.id);
    try {
      const result = await apiRequest(`/admin/posts/${post.id}/comments`, {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify({ commentsClosed }),
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, commentsClosed: result.commentsClosed }
            : item,
        ),
      );
      setDetailPost((current) =>
        current?.id === post.id
          ? { ...current, commentsClosed: result.commentsClosed }
          : current,
      );
      showToast(
        result.commentsClosed ? "تم إغلاق التعليقات." : "تم فتح التعليقات.",
      );
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setUpdatingCommentsPostId("");
    }
  }

  async function handleTogglePostStrikethrough(post) {
    const selectedRange = selectedPostTextRanges[post.id];
    if (!selectedRange) {
      showToast("حدد الكلمات التي تبي تشطبها أولًا.", "error");
      return;
    }

    setUpdatingStrikethroughPostId(post.id);
    try {
      const result = await apiRequest(`/admin/posts/${post.id}/strikethrough`, {
        method: "PUT",
        headers: { "x-admin-key": adminKey },
        body: JSON.stringify(selectedRange),
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id ? { ...item, struckRanges: result.struckRanges } : item,
        ),
      );
      setDetailPost((current) =>
        current?.id === post.id ? { ...current, struckRanges: result.struckRanges } : current,
      );
      setSelectedPostTextRanges((current) => ({ ...current, [post.id]: null }));
      window.getSelection()?.removeAllRanges();
      showToast(
        result.isStruck ? "تم شطب النص المحدد." : "تم إلغاء الشطب عن النص المحدد.",
      );
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setUpdatingStrikethroughPostId("");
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
      setPosts((current) => current.filter((post) => post.id !== postId));
      setAdminReports((current) => current.filter((report) => report.post.id !== postId));
      setRefreshVersion((version) => version + 1);
      showToast("تم حذف الرسالة.");
      if (routePostId === postId) {
        window.history.replaceState({}, "", "/");
        setRoutePostId(null);
        setDetailPost(null);
      }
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
      setDetailPost((current) =>
        current?.id === postId
          ? { ...current, commentCount: Math.max((current.commentCount || 0) - 1, 0) }
          : current,
      );
      showToast("تم حذف التعليق.");
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setRemovingCommentId("");
    }
  }

  if (routePostId) {
    const detailComments = commentsByPost[routePostId];
    const detailInitial = detailPost?.name ? Array.from(detailPost.name)[0] : "؟";

    return (
      <>
        <header className="site-header">
          <a className="brand" href="/" aria-label="توافق فكري، الرئيسية">
            توافق فكري.
          </a>
          <form className="header-search" role="search" onSubmit={handleSearchSubmit}>
            <input
              id="detail-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث في الرسائل..."
              aria-label="ابحث في الرسائل"
            />
          </form>
          <button
            className="theme-toggle"
            type="button"
            onClick={toggleTheme}
            aria-label={isDarkTheme ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
            title={isDarkTheme ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}>
            {isDarkTheme ? <FaSun aria-hidden="true" /> : <FaMoon aria-hidden="true" />}
          </button>
        </header>

        <main className="detail-main">
          {detailLoading && <LoadingIndicator message="لحظة…" />}
          {!detailLoading && !detailPost && (
            <p className="feed-message muted">الرسالة غير موجودة أو تم حذفها.</p>
          )}
          {detailPost && (
            <article className="post-card detail-post-card">
              {detailPost.isPinned && (
                <div className="pinned-indicator" aria-label="فكرة مثبتة">
                  <FaThumbtack aria-hidden="true" />
                  <span>مثبتة</span>
                </div>
              )}
              <div className="post-meta">
                {avatarImages[detailPost.avatarId] ? (
                  <img className="avatar" src={avatarImages[detailPost.avatarId]} alt="" />
                ) : detailPost.avatarStyle === "pa" ? (
                  <img className="avatar" src={paAvatar} alt="" />
                ) : detailPost.name ? (
                  <i className="avatar" aria-hidden="true">{detailInitial}</i>
                ) : (
                  <img className="avatar" src={anonymousAvatar} alt="" />
                )}
                <div className="post-author">
                  <b>
                    {detailPost.name || (
                      <>مجهول <span className="anonymous-number">#{detailPost.anonymousNumber}</span></>
                    )}
                    {detailPost.isVerified && (
                      <FaCheckCircle className="verification-icon" aria-label="موثق" />
                    )}
                  </b>
                </div>
              </div>
              <p
                className="post-text"
                onMouseUp={(event) => captureSelectedPostTextRange(detailPost.id, event)}
                onKeyUp={(event) => captureSelectedPostTextRange(detailPost.id, event)}>
                {renderPostText(detailPost.text, detailPost.struckRanges)}
              </p>
              <div className="post-footer">
                <time className="post-date" dateTime={detailPost.createdAt}>
                  {formatAge(detailPost.createdAt)}
                </time>
                <div className="post-actions">
                  {adminEnabled && (
                    <>
                      <button
                        className="avatar-admin-toggle"
                        type="button"
                        disabled={Boolean(updatingAvatarPostId)}
                        onClick={() => handleAvatarChange(detailPost)}>
                        {updatingAvatarPostId === detailPost.id
                          ? "جارٍ التغيير…"
                          : detailPost.avatarStyle === "pa"
                            ? "استعادة الصورة"
                            : "تعيين pa.jpg"}
                      </button>
                      <button
                        className="avatar-admin-toggle"
                        type="button"
                        disabled={updatingVerificationPostId === detailPost.id}
                        onClick={() => handleToggleVerification(detailPost)}>
                        {updatingVerificationPostId === detailPost.id
                          ? "جارٍ التغيير…"
                          : detailPost.isVerified
                            ? "إلغاء التوثيق"
                            : "توثيق"}
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        disabled={updatingPinPostId === detailPost.id}
                        onClick={() => handleTogglePin(detailPost)}>
                        {updatingPinPostId === detailPost.id
                          ? "جارٍ التغيير…"
                          : detailPost.isPinned
                            ? "إلغاء التثبيت"
                            : "تثبيت"}
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        disabled={updatingCommentsPostId === detailPost.id}
                        onClick={() => handleToggleComments(detailPost)}>
                        {updatingCommentsPostId === detailPost.id
                          ? "جارٍ التغيير…"
                          : detailPost.commentsClosed
                            ? "فتح التعليقات"
                            : "إغلاق التعليقات"}
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        disabled={
                          !selectedPostTextRanges[detailPost.id] ||
                          updatingStrikethroughPostId === detailPost.id
                        }
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => handleTogglePostStrikethrough(detailPost)}>
                        {updatingStrikethroughPostId === detailPost.id
                          ? "جارٍ التغيير…"
                          : isRangeStruck(
                                detailPost.struckRanges,
                                selectedPostTextRanges[detailPost.id],
                              )
                            ? "إلغاء الشطب"
                            : "شطب المحدد"}
                      </button>
                      <button
                        className="text-button comment-delete-button"
                        type="button"
                        disabled={removingPostId === detailPost.id}
                        onClick={() => handleRemove(detailPost.id)}>
                        {removingPostId === detailPost.id ? "جارٍ الحذف…" : "حذف الفكرة"}
                      </button>
                    </>
                  )}
                  <div className="post-reactions" aria-label="التفاعل مع الرسالة">
                    <button
                      className="reaction-button"
                      type="button"
                      aria-label={`إعجاب، ${detailPost.likes || 0}`}
                      onClick={() => handleReaction(detailPost.id, "like")}>
                      <FaThumbsUp aria-hidden="true" />
                      <span>{detailPost.likes || 0}</span>
                    </button>
                    <button
                      className="reaction-button"
                      type="button"
                      aria-label={`عدم إعجاب، ${detailPost.dislikes || 0}`}
                      onClick={() => handleReaction(detailPost.id, "dislike")}>
                      <FaThumbsDown aria-hidden="true" />
                      <span>{detailPost.dislikes || 0}</span>
                    </button>
                  </div>
                </div>
              </div>

              <section className="comments-panel" aria-label="تعليقات الرسالة">
                <h3>التعليقات ({detailPost.commentCount || 0})</h3>
                {detailPost.commentsClosed && (
                  <p className="comments-closed-note">التعليقات مغلقة لهذه الفكرة.</p>
                )}
                {detailComments?.items.map((comment) => (
                  <article className="comment" key={comment.id}>
                    <div className="comment-meta">
                      {avatarImages[comment.avatarId] ? (
                        <img
                          className="avatar comment-avatar"
                          src={avatarImages[comment.avatarId]}
                          alt=""
                        />
                      ) : comment.name ? (
                        <i className="avatar comment-avatar" aria-hidden="true">
                          {Array.from(comment.name)[0]}
                        </i>
                      ) : (
                        <img className="avatar comment-avatar" src={anonymousAvatar} alt="" />
                      )}
                      <b>
                        {comment.name || (
                          <>مجهول <span className="anonymous-number">#{comment.anonymousNumber}</span></>
                        )}
                      </b>
                    </div>
                    <p>{comment.text}</p>
                    <div className="comment-footer">
                      <time className="comment-date" dateTime={comment.createdAt}>
                        {formatAge(comment.createdAt)}
                      </time>
                      {adminEnabled && (
                        <button
                          className="text-button comment-delete-button"
                          type="button"
                          aria-label="حذف التعليق"
                          disabled={removingCommentId === comment.id}
                          onClick={() => handleRemoveComment(detailPost.id, comment.id)}>
                          {removingCommentId === comment.id ? "جارٍ الحذف…" : "حذف"}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
                {detailComments &&
                  detailComments.items.length === 0 &&
                  <p className="muted">ما فيه تعليقات. كن أول من يكتب.</p>}
                {detailComments?.hasMore && (
                  <button
                    className="text-button load-comments"
                    type="button"
                    disabled={loadingComments[routePostId]}
                    onClick={() => loadComments(routePostId, detailComments.loadedCount)}>
                    {loadingComments[routePostId] ? "جارٍ التحميل…" : "تحميل تعليقات أقدم"}
                  </button>
                )}
                {!detailPost.commentsClosed && (
                  <button
                    className="button button-primary comment-compose-trigger"
                    type="button"
                    onClick={() => openCommentDialog(detailPost.id)}>
                    اكتب تعليقًا
                  </button>
                )}
              </section>
            </article>
          )}
          <details className="admin-tools detail-admin-tools">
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
              <button
                className="button button-primary"
                type="submit"
                disabled={isLoadingAdmin}>
                {isLoadingAdmin
                  ? "جارٍ التحقق…"
                  : adminEnabled
                    ? "تحديث صلاحيات المشرف"
                    : "دخول المشرف"}
              </button>
            </form>
            {adminEnabled && <p className="muted">وضع الإشراف مفعّل لهذه الجلسة.</p>}
          </details>
        </main>

        <dialog
          ref={commentDialogRef}
          className="composer-dialog comment-dialog"
          aria-labelledby="comment-dialog-title"
          onClose={() => setActiveCommentPostId(null)}
          onClick={(event) => {
            if (event.target === commentDialogRef.current) commentDialogRef.current.close();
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

        {!activeCommentPostId && toastElement}
      </>
    );
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="/" aria-label="توافق فكري، الرئيسية">
          توافق فكري.
        </a>
        <form className="header-search" role="search" onSubmit={handleSearchSubmit}>
          <input
            id="search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في الرسائل..."
            aria-label="ابحث في الرسائل"
          />
        </form>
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
          </div>
          <button
            className="button button-primary composer-cta"
            type="button"
            onClick={openComposer}>
            ← اهبد اللي براسك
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

          {isLoading && <LoadingIndicator message="لحظة…" />}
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
                  {post.isPinned && (
                    <div className="pinned-indicator" aria-label="فكرة مثبتة">
                      <FaThumbtack aria-hidden="true" />
                      <span>مثبتة</span>
                    </div>
                  )}
                  <div className="post-meta">
                    {avatarImages[post.avatarId] ? (
                      <img className="avatar" src={avatarImages[post.avatarId]} alt="" />
                    ) : post.avatarStyle === "pa" ? (
                      <img className="avatar" src={paAvatar} alt="" />
                    ) : post.name ? (
                      <i className="avatar" aria-hidden="true">
                        {initial}
                      </i>
                    ) : (
                      <img className="avatar" src={anonymousAvatar} alt="" />
                    )}
                    <div className="post-author">
                      <b>
                        {post.name || (
                          <>مجهول <span className="anonymous-number">#{post.anonymousNumber}</span></>
                        )}
                        {post.isVerified && (
                          <FaCheckCircle className="verification-icon" aria-label="موثق" />
                        )}
                      </b>
                    </div>
                  </div>
                  <a
                    className="post-text post-thought-link"
                    href={`/posts/${post.id}`}
                    aria-label="فتح الرسالة والتعليقات"
                    onMouseUp={(event) => captureSelectedPostTextRange(post.id, event)}
                    onKeyUp={(event) => captureSelectedPostTextRange(post.id, event)}
                    onClick={(event) => {
                      if (window.getSelection()?.toString()) {
                        event.preventDefault();
                      }
                    }}>
                    {renderPostText(post.text, post.struckRanges)}
                  </a>
                  <div className="post-footer">
                    <div className="post-footer-meta">
                      <time className="post-date" dateTime={post.createdAt}>
                        {formatAge(post.createdAt)}
                      </time>
                      {adminEnabled && reportCount > 0 && (
                        <small className="report-count">عليها {reportCount} بلاغ</small>
                      )}
                    </div>
                    <div className="post-actions">
                      {adminEnabled && (
                        <button
                          className="avatar-admin-toggle"
                          type="button"
                          disabled={Boolean(updatingAvatarPostId)}
                          onClick={() => handleAvatarChange(post)}>
                          {updatingAvatarPostId === post.id
                            ? "جارٍ التغيير…"
                            : post.avatarStyle === "pa"
                              ? "استعادة الصورة"
                              : "تعيين pa.jpg"}
                        </button>
                      )}
                      {adminEnabled && (
                        <button
                          className="avatar-admin-toggle"
                          type="button"
                          disabled={updatingVerificationPostId === post.id}
                          onClick={() => handleToggleVerification(post)}>
                          {updatingVerificationPostId === post.id
                            ? "جارٍ التغيير…"
                            : post.isVerified
                              ? "إلغاء التوثيق"
                              : "توثيق"}
                        </button>
                      )}
                      {adminEnabled && (
                        <button
                          className="text-button"
                          type="button"
                          disabled={updatingPinPostId === post.id}
                          onClick={() => handleTogglePin(post)}>
                          {updatingPinPostId === post.id
                            ? "جارٍ التغيير…"
                            : post.isPinned
                              ? "إلغاء التثبيت"
                              : "تثبيت"}
                        </button>
                      )}
                      {adminEnabled && (
                        <button
                          className="text-button"
                          type="button"
                          disabled={updatingCommentsPostId === post.id}
                          onClick={() => handleToggleComments(post)}>
                          {updatingCommentsPostId === post.id
                            ? "جارٍ التغيير…"
                            : post.commentsClosed
                              ? "فتح التعليقات"
                              : "إغلاق التعليقات"}
                        </button>
                      )}
                      {adminEnabled && (
                        <button
                          className="text-button"
                          type="button"
                          disabled={
                            !selectedPostTextRanges[post.id] ||
                            updatingStrikethroughPostId === post.id
                          }
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => handleTogglePostStrikethrough(post)}>
                          {updatingStrikethroughPostId === post.id
                            ? "جارٍ التغيير…"
                            : isRangeStruck(
                                  post.struckRanges,
                                  selectedPostTextRanges[post.id],
                                )
                              ? "إلغاء الشطب"
                              : "شطب المحدد"}
                        </button>
                      )}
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
                      <a
                        className="comments-toggle"
                        href={`/posts/${post.id}`}
                        aria-label={`فتح الرسالة والتعليقات، ${post.commentCount || 0} تعليقًا`}
                        title="التعليقات">
                        التعليقات ({post.commentCount || 0})
                      </a>
                      {post.commentsClosed && (
                        <small className="comments-closed-badge">مغلقة</small>
                      )}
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
          <AvatarPicker selectedId={avatarId} onSelect={setAvatarId} />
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
          <AvatarPicker
            selectedId={activeCommentPostId ? commentAvatarIds[activeCommentPostId] || "" : ""}
            onSelect={(selectedId) =>
              setCommentAvatarIds((current) => ({
                ...current,
                [activeCommentPostId]: selectedId,
              }))
            }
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
