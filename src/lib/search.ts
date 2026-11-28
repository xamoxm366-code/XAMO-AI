import { safeUrl } from "./chat";

export type SearchSource = { url: string; title: string; content: string };

export class SearchError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function searchTavily(
  userMessage: string,
  key: string,
): Promise<SearchSource[]> {
  // Attached files are meant for the assistant, not for the search query.
  const query = userMessage
    .split("\n\nAttached file: ")[0]
    .slice(0, 400)
    .trim();
  if (!query)
    throw new SearchError("Please enter a question to search for.", 400);

  let response: Response;
  try {
    response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        auto_parameters: false,
        max_results: 5,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new SearchError("Web search is unavailable. Please try again.", 502);
  }
  if (!response.ok) {
    if (response.status === 429 || response.status === 432)
      throw new SearchError(
        "Web search has reached its usage limit. Please try later.",
        429,
      );
    throw new SearchError(
      "Web search is unavailable. Please try again later.",
      502,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new SearchError(
      "Web search returned an invalid response. Please try again.",
      502,
    );
  }
  const results = (data as { results?: unknown })?.results;
  if (!Array.isArray(results))
    throw new SearchError(
      "Web search returned an invalid response. Please try again.",
      502,
    );
  const sources: SearchSource[] = [];
  for (const result of results.slice(0, 5)) {
    if (
      !result ||
      typeof result.url !== "string" ||
      result.url.length > 2048 ||
      !safeUrl(result.url) ||
      typeof result.content !== "string" ||
      !result.content.trim()
    )
      continue;
    sources.push({
      url: result.url,
      title:
        typeof result.title === "string"
          ? result.title.slice(0, 200)
          : "Source",
      content: result.content.slice(0, 2000),
    });
  }
  if (!sources.length)
    throw new SearchError(
      "Web search found no usable sources. Try a different question.",
      422,
    );
  return sources;
}

const stopWords = new Set(
  "a an the i me please tell show find search for about what who how when is are was were did does do on of in to from latest news today current this recent now live web give update updates".split(
    " ",
  ),
);
function topicWords(value: string) {
  return (value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
    (word) => word.length > 1 && !stopWords.has(word),
  );
}
function clean(value: string, limit: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}
async function searchDocument(url: URL, signal: AbortSignal) {
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    headers: {
      "User-Agent": "XAMO-AI/1.0 (https://github.com/xamoxm366-code/XAMO-AI)",
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
  });
  if (response.status !== 200 || !response.body)
    throw new Error("Search unavailable");
  const reader = response.body.getReader();
  let size = 0;
  let result = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return result + decoder.decode();
      size += value.byteLength;
      if (size > 1_000_000) throw new Error("Search response too large");
      result += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export async function searchPublicWeb(
  message: string,
  signal: AbortSignal,
): Promise<SearchSource[]> {
  const query = message.split("\n\nAttached file: ")[0].slice(0, 400).trim();
  const words = [...new Set(topicWords(query))];
  const fresh = /\b(today|latest|recent|current|now|news|live)\b/i.test(query);
  const news = /\b(news|headlines)\b/i.test(query);
  const topic = words.join(" ") || query;
  if (!query)
    throw new SearchError("Please enter a question to search for.", 400);
  const { load } = await import("cheerio");
  const ddg = new URL("https://html.duckduckgo.com/html/");
  ddg.searchParams.set("q", query);
  const newsUrl = new URL("https://news.google.com/rss/search");
  newsUrl.searchParams.set("hl", "en-US");
  newsUrl.searchParams.set("gl", "US");
  newsUrl.searchParams.set("ceid", "US:en");
  newsUrl.searchParams.set(
    "q",
    `${topic} when:${/\btoday\b/i.test(query) ? "1d" : "30d"}`,
  );
  const wiki = new URL("https://en.wikipedia.org/w/api.php");
  wiki.search = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: topic,
    gsrlimit: "5",
    format: "json",
    prop: "extracts",
    exintro: "1",
    exsentences: "2",
    explaintext: "1",
    exlimit: "5",
  }).toString();
  const results = await Promise.allSettled([
    searchDocument(ddg, signal).then((html) => {
      const $ = load(html);
      return $(".result")
        .toArray()
        .flatMap((row) => {
          const anchor = $(row).find(".result__a").first();
          const href = anchor.attr("href");
          if (!href || $(row).hasClass("result--ad")) return [];
          let link: URL;
          try {
            link = new URL(href, ddg);
          } catch {
            return [];
          }
          const url =
            link.hostname === "duckduckgo.com" ||
            link.hostname.endsWith(".duckduckgo.com")
              ? link.searchParams.get("uddg")
              : link.href;
          return url
            ? [
                {
                  url,
                  title: anchor.text(),
                  content: $(row).find(".result__snippet").text(),
                },
              ]
            : [];
        });
    }),
    fresh
      ? searchDocument(newsUrl, signal).then((xml) => {
          const $ = load(xml, { xml: true });
          return $("channel > item")
            .toArray()
            .slice(0, 50)
            .map((item) => {
              const title = $(item).children("title").text();
              const date = Date.parse($(item).children("pubDate").text());
              const published = Number.isFinite(date)
                ? ` (${new Date(date).toISOString().slice(0, 10)})`
                : "";
              return {
                url: $(item).children("link").text(),
                title,
                content: title + published,
              };
            });
        })
      : Promise.resolve([]),
    fresh
      ? Promise.resolve([])
      : searchDocument(wiki, signal).then((body) => {
          const pages: {
            pageid: number;
            title: string;
            extract?: string;
            index?: number;
          }[] = Object.values(JSON.parse(body).query?.pages || {});
          return pages
            .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
            .map((page) => ({
              url: `https://en.wikipedia.org/?curid=${page.pageid}`,
              title: page.title,
              content: page.extract || "",
            }));
        }),
  ]);
  const seen = new Set<string>();
  const ordered = fresh ? [results[1], results[0]] : [results[0], results[2]];
  const sources = ordered
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .map(({ url, title, content }) => ({
      url: url.trim(),
      title: clean(title, 200),
      content: clean(content, 1000),
    }))
    .filter(({ url, title, content }) => {
      if (
        !title ||
        !content ||
        url.length > 2048 ||
        !safeUrl(url) ||
        seen.has(url)
      )
        return false;
      const matches = topicWords(title + " " + content);
      const hits = words.filter((word) => matches.includes(word)).length;
      if (words.length && hits < Math.ceil(words.length / 2)) return false;
      if (!words.length && !news) return false;
      seen.add(url);
      return true;
    })
    .slice(0, 5);
  if (!sources.length) {
    const available = ordered.some((result) => result.status === "fulfilled");
    throw new SearchError(
      available
        ? "Live search found no relevant sources. Try a shorter, more specific question."
        : "Live web search is temporarily unavailable. Please try again.",
      available ? 422 : 502,
    );
  }
  return sources;
}
export function searchExcerpt(sources: SearchSource[]) {
  const escape = (text: string) => text.replace(/[\\`*_{}\[\]<>#+!|]/g, "\\$&");
  return [
    "Here’s what live web search found:",
    ...sources
      .slice(0, 3)
      .map((source, index) => `${index + 1}. ${escape(source.content)}`),
    "_These are source excerpts or headlines. Open the sources to check the full context._",
  ].join("\n\n");
}
