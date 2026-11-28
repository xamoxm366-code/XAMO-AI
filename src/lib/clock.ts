export type ClockRequest = { zone?: string };

// Only intercept direct current-time requests. Leave planning, conversions,
// and questions with other instructions to the assistant.
export function parseClockRequest(message: string): ClockRequest | null {
  const text = message.trim().replace(/\s+/g, " ").replace(/[?!.,]+$/, "").trim();
  const match = text.match(
    /^(?:(?:please )?(?:what(?:'s| is)?|tell me|give me|gimme|show me|can you tell me|could you tell me)\s+)?(?:the\s+)?(?:(?:current|local)\s+)?(?:date and )?time(?:\s+is it)?(?:\s+(?:right now|now))?(?:\s+(?:in|at|for)\s+(.+?))?(?:\s+(?:right now|now|today))?$/i,
  );
  if (match) {
    const zone = match[1]?.trim().replace(/\s+please$/i, "");
    if (zone && /\b(and|also|then|plus)\b/i.test(zone)) return null;
    return { zone };
  }
  // Preserve the existing UTC clock shortcuts for date and day queries.
  const utc = text.match(
    /^(?:(?:what(?:'s| is)? )?(?:the )?)?(?:(?:current|today's) )?utc (?:date(?: and time)?|time|day)(?: is it)?(?: now| today)?$/i,
  );
  if (utc) return { zone: "UTC" };
  const date = text.match(
    /^(?:(?:what(?:'s| is)? )?(?:the )?)?(?:(?:current|today's) )?(?:date|day)(?: is it)?(?: now| today| in utc| utc)?$/i,
  );
  return date ? { zone: "UTC" } : null;
}

const zones: Record<string, { timeZone: string; label: string }> = {
  ist: { timeZone: "Asia/Kolkata", label: "India (IST)" },
  "indian standard time": { timeZone: "Asia/Kolkata", label: "India (IST)" },
  india: { timeZone: "Asia/Kolkata", label: "India (IST)" },
  delhi: { timeZone: "Asia/Kolkata", label: "Delhi, India" },
  "new delhi": { timeZone: "Asia/Kolkata", label: "New Delhi, India" },
  mumbai: { timeZone: "Asia/Kolkata", label: "Mumbai, India" },
  kolkata: { timeZone: "Asia/Kolkata", label: "Kolkata, India" },
  utc: { timeZone: "UTC", label: "UTC" },
  gmt: { timeZone: "UTC", label: "GMT" },
  pakistan: { timeZone: "Asia/Karachi", label: "Pakistan" },
  pkt: { timeZone: "Asia/Karachi", label: "Pakistan (PKT)" },
  karachi: { timeZone: "Asia/Karachi", label: "Karachi, Pakistan" },
  lahore: { timeZone: "Asia/Karachi", label: "Lahore, Pakistan" },
  london: { timeZone: "Europe/London", label: "London" },
  uk: { timeZone: "Europe/London", label: "United Kingdom" },
  "united kingdom": { timeZone: "Europe/London", label: "United Kingdom" },
  "new york": { timeZone: "America/New_York", label: "New York" },
  "los angeles": { timeZone: "America/Los_Angeles", label: "Los Angeles" },
  tokyo: { timeZone: "Asia/Tokyo", label: "Tokyo" },
  dubai: { timeZone: "Asia/Dubai", label: "Dubai" },
};

export function clockReply(request: ClockRequest, localZone?: string, now = new Date()) {
  const requested = request.zone;
  const match = requested && Object.hasOwn(zones, requested.toLowerCase())
    ? zones[requested.toLowerCase()] : undefined;
  // A unique IANA city name can be used directly, with daylight saving rules.
  const cities = requested && !match && !requested.includes("/")
    ? Intl.supportedValuesOf("timeZone").filter((zone) =>
        zone.split("/").at(-1)?.replace(/_/g, " ").toLowerCase() === requested.toLowerCase(),
      )
    : [];
  // Accept IANA identifiers, but avoid guessing the meaning of other abbreviations.
  const timeZone = match?.timeZone || (requested?.includes("/") ? requested : undefined) ||
    (cities.length === 1 ? cities[0] : undefined) || (!requested ? localZone || "UTC" : undefined);
  if (!timeZone) {
    return "I couldn't identify that time zone. Please name a city or use a time zone such as IST, UTC, or Asia/Kolkata.";
  }
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone, dateStyle: "full", timeStyle: "long",
    }).format(now);
    return `The current time in **${match?.label || (cities.length === 1 ? requested : timeZone)}** is **${formatted}**.`;
  } catch {
    return "I couldn't identify that time zone. Please name a city or use a time zone such as IST, UTC, or Asia/Kolkata.";
  }
}
