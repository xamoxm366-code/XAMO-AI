"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FolderOpen,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { sizeLabel } from "@/lib/files";

const tabs = [
  { id: "accounts", label: "Accounts", icon: Users },
  { id: "activity", label: "Activity", icon: MessageSquare },
  { id: "suspended", label: "Suspended emails", icon: ShieldCheck },
] as const;
type Tab = (typeof tabs)[number]["id"];
type Detail = { id: string; label: string };
type Account = {
  id: string;
  email?: string;
  verified: boolean;
  banned: boolean;
  created: string;
};
type Activity = {
  id: string;
  email: string | null;
  guest: boolean;
  last_seen: string;
  deleted_at: string | null;
};
type Suspension = { email: string; created_at: string };
type Conversation = {
  chat_id: string;
  title: string;
  last_message: string;
  turn_count: number;
};
type Turn = {
  id: string;
  chat_id: string;
  prompt: string;
  answer: string | null;
  files: string[];
  mode: string;
  created_at: string;
};
type Upload = { id: string; name: string; bytes: number; completed_at: string };
type Settings = { ai_enabled: boolean; daily_limit: number | null };
type List = {
  items:
    Account[] | Activity[] | Suspension[] | Conversation[] | Turn[] | Upload[];
  more: boolean;
  settings?: Settings;
  providerConnected?: boolean;
  webSearch?: boolean;
};
const date = (value: string) => new Date(value).toLocaleString();

async function api<T>(
  token: string,
  params: URLSearchParams,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/admin?${params}`, {
    method: body ? "PATCH" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "The admin panel could not complete this request.",
    );
  return data;
}
function Controls({
  settings,
  busy,
  save,
}: {
  settings: Settings;
  busy: boolean;
  save: (body: object) => void;
}) {
  const [unlimited, setUnlimited] = useState(settings.daily_limit === null);
  return (
    <form
      className="admin-controls"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        save({
          action: "settings",
          ai_enabled: data.has("enabled"),
          daily_limit: unlimited ? null : Number(data.get("limit")),
        });
      }}
    >
      <label>
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={settings.ai_enabled}
        />{" "}
        Allow AI and live search
      </label>
      <label>
        <input
          type="checkbox"
          checked={unlimited}
          onChange={(event) => setUnlimited(event.target.checked)}
        />{" "}
        Unlimited daily requests
      </label>
      <label>
        Daily limit{" "}
        <input
          type="number"
          name="limit"
          min={1}
          max={1000}
          defaultValue={settings.daily_limit ?? 30}
          required={!unlimited}
          disabled={unlimited}
        />
      </label>
      <button className="primary-button" disabled={busy}>
        Save controls
      </button>
    </form>
  );
}

export default function AdminPanel() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [verified, setVerified] = useState<{
    token: string;
    id: string;
  } | null>(null);
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState<Tab>("accounts");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [section, setSection] = useState<"chats" | "files">("chats");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return;
    }
    const listener = supabase.auth.onAuthStateChange((event, session) => {
      setToken(session?.access_token || null);
      if (event === "INITIAL_SESSION") {
        setReady(true);
        const params = new URLSearchParams(window.location.hash.slice(1));
        if (params.has("error_description"))
          setAuthError("Google sign-in did not complete. Please try again.");
      }
    });
    return () => listener.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!token) {
      setVerified(null);
      return;
    }
    const controller = new AbortController();
    setAuthError("");
    api<{ id: string }>(
      token,
      new URLSearchParams({ view: "session" }),
      undefined,
      controller.signal,
    )
      .then(({ id }) => {
        if (!controller.signal.aborted) setVerified({ id, token });
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setVerified(null);
          setAuthError(err.message);
        }
      });
    return () => controller.abort();
  }, [token]);
  const admin = verified?.token === token ? verified : null;
  useEffect(() => {
    if (!admin || !token) return;
    const controller = new AbortController();
    setList(null);
    setError("");
    const params = new URLSearchParams({
      view: conversation ? "turns" : detail ? section : tab,
      page: String(page),
    });
    if (detail) params.set("actor", detail.id);
    if (conversation) params.set("chat", conversation.chat_id);
    api<List>(token, params, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setList(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [admin, token, tab, detail, section, conversation, page, refresh]);

  async function login() {
    setAuthError("");
    try {
      if (!supabase)
        throw new Error(
          "Google sign-in is unavailable until the owner connects Supabase.",
        );
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/admin`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Google sign-in could not start.",
      );
    }
  }
  async function mutate(body: object) {
    if (!token || busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(token, new URLSearchParams(), body);
      setNotice("Change saved.");
      setRefresh((value) => value + 1);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the change.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function download(id: string) {
    if (!token) return;
    setError("");
    try {
      const { url } = await api<{ url: string }>(
        token,
        new URLSearchParams({ view: "download", id }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.rel = "noreferrer";
      link.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download unavailable.");
    }
  }
  function inspect(id: string, label: string) {
    setDetail({ id, label });
    setConversation(null);
    setSection("chats");
    setPage(1);
    setNotice("");
    setList(null);
  }
  function suspend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void mutate({ action: "suspend", email, banned: true }).then((ok) => {
      if (ok) setEmail("");
    });
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link href="/" className="admin-brand">
          <ShieldCheck size={22} /> XAMO <span>ADMIN</span>
        </Link>
        <Link href="/" className="admin-back">
          <ArrowLeft size={16} /> Back to XAMO
        </Link>
      </header>
      {!admin ? (
        <div className="admin-login">
          <div className="admin-emblem">
            <ShieldCheck size={32} />
          </div>
          <p className="section-eyebrow">ZAEEM’S CONTROL ROOM</p>
          <h1>Admin panel</h1>
          <p>This workspace is restricted to the owner.</p>
          {!ready || (!!token && !authError) ? (
            <p role="status">Checking access…</p>
          ) : (
            <button className="primary-button" onClick={() => void login()}>
              Sign in with Zaeem Mehraj’s Google account
            </button>
          )}
          {authError && (
            <p className="admin-error" role="alert">
              {authError}
            </p>
          )}
        </div>
      ) : (
        <div className="admin-layout">
          <aside className="admin-nav" aria-label="Admin views">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={tab === id && !detail ? "page" : undefined}
                onClick={() => {
                  if (tab !== id || detail) {
                    setTab(id);
                    setDetail(null);
                    setConversation(null);
                    setPage(1);
                    setNotice("");
                    setList(null);
                  }
                }}
              >
                <Icon size={17} /> {label}
              </button>
            ))}
          </aside>
          <section className="admin-main">
            <p className="section-eyebrow">WORKSPACE MANAGEMENT</p>
            {detail && (
              <button
                type="button"
                className="admin-back"
                onClick={() => {
                  if (conversation) setConversation(null);
                  else setDetail(null);
                  setPage(1);
                  setList(null);
                }}
              >
                <ArrowLeft size={16} /> Back to {conversation ? "chats" : tab}
              </button>
            )}
            <h1>
              {conversation?.title ||
                detail?.label ||
                tabs.find(({ id }) => id === tab)?.label}
            </h1>
            <p className="admin-subtitle">
              {detail
                ? "Review the chats and original files stored for this account or browser."
                : tab === "accounts"
                  ? "Manage your workspace accounts and AI controls."
                  : tab === "activity"
                    ? "Browse recorded activity from Google, email, and guest users."
                    : "Suspend an email indefinitely, including after account deletion."}
            </p>
            {detail && !conversation && (
              <div className="admin-switch">
                <button
                  className="secondary-button"
                  aria-pressed={section === "chats"}
                  onClick={() => {
                    if (section !== "chats") {
                      setSection("chats");
                      setPage(1);
                      setList(null);
                    }
                  }}
                >
                  <MessageSquare size={15} /> Chats
                </button>
                <button
                  className="secondary-button"
                  aria-pressed={section === "files"}
                  onClick={() => {
                    if (section !== "files") {
                      setSection("files");
                      setPage(1);
                      setList(null);
                    }
                  }}
                >
                  <FolderOpen size={15} /> Uploaded files
                </button>
              </div>
            )}
            {!detail && tab === "suspended" && (
              <form className="admin-email" onSubmit={suspend}>
                <label>
                  Email to suspend{" "}
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    maxLength={254}
                  />
                </label>
                <button className="primary-button" disabled={busy}>
                  Suspend email
                </button>
              </form>
            )}
            {notice && <p role="status">{notice}</p>}
            {error && (
              <p className="admin-error" role="alert">
                {error}
              </p>
            )}
            {!list && !error && <p role="status">Loading…</p>}
            {list && (
              <>
                {!detail && tab === "accounts" && list.settings && (
                  <>
                    <div className="admin-health">
                      <div>
                        <span>AI MODEL</span>
                        <strong>
                          {list.providerConnected
                            ? "Connected"
                            : "Not connected"}
                        </strong>
                      </div>
                      <div>
                        <span>LIVE SEARCH</span>
                        <strong>
                          {list.webSearch ? "Enabled" : "Disabled"}
                        </strong>
                      </div>
                    </div>
                    <Controls
                      key={refresh}
                      settings={list.settings}
                      busy={busy}
                      save={(body) => void mutate(body)}
                    />
                  </>
                )}
                {!list.items.length && (
                  <div className="admin-empty">Nothing to show yet.</div>
                )}
                <div className="admin-records">
                  {!detail &&
                    tab === "accounts" &&
                    (list.items as Account[]).map((item) => (
                      <article key={item.id}>
                        <div>
                          <strong>{item.email || item.id}</strong>
                          <small>
                            {item.banned
                              ? "Suspended"
                              : item.verified
                                ? "Verified"
                                : "Unverified"}{" "}
                            · Joined {date(item.created)}
                          </small>
                        </div>
                        <div className="admin-actions">
                          <button
                            className="secondary-button"
                            onClick={() =>
                              inspect(item.id, item.email || item.id)
                            }
                          >
                            View activity
                          </button>
                          {item.id !== admin.id && (
                            <>
                              {item.email && (
                                <button
                                  className="secondary-button"
                                  disabled={busy}
                                  onClick={() =>
                                    void mutate({
                                      action: "suspend",
                                      email: item.email,
                                      banned: !item.banned,
                                    })
                                  }
                                >
                                  {item.banned ? "Restore" : "Suspend"}
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-danger"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete the account for ${item.email || item.id}? Stored activity will stay available in this panel.`,
                                    )
                                  )
                                    void mutate({
                                      action: "delete",
                                      id: item.id,
                                    });
                                }}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    ))}
                  {!detail &&
                    tab === "activity" &&
                    (list.items as Activity[]).map((item) => {
                      const label = item.guest
                        ? `Guest · ${item.id.slice(6, 14)}`
                        : item.email || item.id;
                      return (
                        <article key={item.id}>
                          <div>
                            <strong>{label}</strong>
                            <small>
                              {item.deleted_at ? "Deleted account · " : ""}Last
                              seen {date(item.last_seen)}
                            </small>
                          </div>
                          <button
                            className="secondary-button"
                            onClick={() => inspect(item.id, label)}
                          >
                            View activity
                          </button>
                        </article>
                      );
                    })}
                  {!detail &&
                    tab === "suspended" &&
                    (list.items as Suspension[]).map((item) => (
                      <article key={item.email}>
                        <div>
                          <strong>{item.email}</strong>
                          <small>Suspended {date(item.created_at)}</small>
                        </div>
                        <button
                          className="secondary-button"
                          disabled={busy}
                          onClick={() =>
                            void mutate({
                              action: "suspend",
                              email: item.email,
                              banned: false,
                            })
                          }
                        >
                          Restore
                        </button>
                      </article>
                    ))}
                  {detail &&
                    section === "chats" &&
                    !conversation &&
                    (list.items as Conversation[]).map((item) => (
                      <article key={item.chat_id}>
                        <div>
                          <strong>{item.title}</strong>
                          <small>
                            {item.turn_count}{" "}
                            {item.turn_count === 1 ? "exchange" : "exchanges"} ·{" "}
                            {date(item.last_message)}
                          </small>
                        </div>
                        <button
                          className="secondary-button"
                          onClick={() => {
                            setConversation(item);
                            setPage(1);
                            setList(null);
                          }}
                        >
                          Open conversation
                        </button>
                      </article>
                    ))}
                  {detail &&
                    conversation &&
                    (list.items as Turn[]).map((item) => (
                      <details key={item.id} className="admin-turn" open>
                        <summary>
                          <strong>{item.prompt.slice(0, 100)}</strong>
                          <small>
                            {date(item.created_at)} · Chat{" "}
                            {item.chat_id.slice(0, 8)}
                            {item.mode === "coding" ? " · Coding Agent" : ""}
                          </small>
                        </summary>
                        <div>
                          <b>User</b>
                          <p>{item.prompt}</p>
                          {!!item.files.length && (
                            <p>Attachments: {item.files.join(", ")}</p>
                          )}
                          <b>XAMO</b>
                          <p>
                            {item.answer ?? "No completed answer was stored."}
                          </p>
                        </div>
                      </details>
                    ))}
                  {detail &&
                    section === "files" &&
                    (list.items as Upload[]).map((item) => (
                      <article key={item.id}>
                        <div>
                          <strong>{item.name}</strong>
                          <small>
                            {sizeLabel(item.bytes)} · {date(item.completed_at)}
                          </small>
                        </div>
                        <button
                          className="secondary-button"
                          onClick={() => void download(item.id)}
                        >
                          <Download size={14} /> Download original
                        </button>
                      </article>
                    ))}
                </div>
                {(page > 1 || list.more) && (
                  <nav className="admin-switch" aria-label="Results pages">
                    <button
                      className="secondary-button"
                      disabled={page === 1}
                      onClick={() => {
                        setList(null);
                        setPage(page - 1);
                      }}
                    >
                      Previous
                    </button>
                    <span>Page {page}</span>
                    <button
                      className="secondary-button"
                      disabled={!list.more}
                      onClick={() => {
                        setList(null);
                        setPage(page + 1);
                      }}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
