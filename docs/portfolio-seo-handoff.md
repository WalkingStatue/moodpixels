# Portfolio SEO handoff — `dhruvsaija.in`

Two changes requested on the **portfolio repo** (`dhruvsaija.in`, hosted on Vercel).
Neither touches the MoodPixels site, which is a separate repo.

All findings below were verified live on **27 September 2026**. Re-check before acting —
anything may have changed since.

---

## Context

**MoodPixels** is a private, offline Android mood journal. Its public site went live today at
`https://moodpixels.dhruvsaija.in` — a subdomain of the portfolio's domain, hosted separately
on GitHub Pages.

It is brand new, so Google has not indexed it yet. Google finds new sites mainly by following
links, and the portfolio is the single best available source: already indexed, topically
related, and on the same registrable domain.

---

## Task 1 — Link to MoodPixels from the portfolio  (the important one)

**Verified:** the portfolio homepage currently contains **zero** mentions of MoodPixels.

```bash
curl -s https://www.dhruvsaija.in/ | grep -oiE "moodpixels[a-z.:/]*" | sort -u
# (no output)
```

### What to add

Add MoodPixels as a project entry, with a real link to `https://moodpixels.dhruvsaija.in`.

**Requirements:**

- Use a plain, crawlable `<a href="https://moodpixels.dhruvsaija.in">`.
  - **Not** a button with an `onClick` handler, and not a JS-only router push. It must be a
    real anchor with a real `href` in the server-rendered HTML.
- **Do not** add `rel="nofollow"`, `rel="sponsored"`, or `rel="ugc"`. These tell Google not to
  pass authority, which defeats the entire purpose of the link.
- `target="_blank"` is fine. If used, pair it with `rel="noopener"` (or `noreferrer`).
- Use descriptive anchor text, not a bare URL or a generic label.

**Good anchor text:**

> MoodPixels — a private mood journal for Android

**Avoid:** "Link", "Demo", "View project", "Click here", or the raw URL. Anchor text is a
ranking signal; generic text wastes it.

### Suggested copy for the project entry

> **MoodPixels** — A private, offline mood journal for Android. Log how your day felt, watch a
> year fill with colour, and keep every entry on your own device. No account, no cloud, no ads.
> Built with Expo, React Native and SQLite.

### Verifying it worked

The link must be present **without JavaScript** — that is how a crawler sees the page:

```bash
curl -s https://www.dhruvsaija.in/ | grep -o 'href="https://moodpixels.dhruvsaija.in[^"]*"'
```

If that returns nothing but the link appears in a browser, it is client-rendered and will not
reliably be followed. Move it into the server-rendered markup.

---

## Task 2 — Fix the host canonicalisation conflict

The portfolio currently points in two directions at once.

**Verified behaviour:**

| Check | Result |
| --- | --- |
| `https://dhruvsaija.in/` | **307** → `https://www.dhruvsaija.in/` |
| `https://www.dhruvsaija.in/` | 200 (serves the site) |
| `<link rel="canonical">` on that page | `https://dhruvsaija.in/` — the **non-www** host |
| `robots.txt` sitemap directive | `https://dhruvsaija.in/sitemap.xml` — **non-www** |
| `https://dhruvsaija.in/sitemap.xml` | **307** → `https://www.dhruvsaija.in/sitemap.xml` |

So the server redirects visitors to **www**, while the page's own canonical tag and the
sitemap declaration both name the **non-www** host. The site is telling Google "the real
address is non-www" while refusing to serve that address.

Google usually resolves this on its own, but it is an unnecessary ambiguity that can split
signals between two hosts and produce confusing Search Console reporting.

### The fix — pick one host and make everything agree

The existing canonical tag already says **non-www**, so the smaller, lower-risk change is to
make the redirect match it rather than rewriting every canonical.

**Option A — apex canonical (recommended, matches the current canonical tag):**

1. Redirect `www.dhruvsaija.in` → `dhruvsaija.in` (a **301**, permanent).
2. Serve the site directly on the apex.
3. Leave `rel="canonical"` as `https://dhruvsaija.in/...`.
4. Leave the robots.txt sitemap directive as `https://dhruvsaija.in/sitemap.xml`.

**Option B — www canonical:** keep the apex → www redirect, but then update **every**
`rel="canonical"`, the robots.txt `Sitemap:` line, and every `<loc>` in the sitemap to the
`www` host.

Either is valid. **Do not mix them.** Whichever is chosen, these four must name the same host:

- the host that serves a 200 (everything else redirects to it)
- every `rel="canonical"`
- the `Sitemap:` line in `robots.txt`
- every `<loc>` in `sitemap.xml`

Also prefer **301** over the current **307** for the permanent host redirect. A 307 is a
temporary redirect; it works, but 301 is the correct signal for a permanent canonical host
choice. (On Vercel, this is `permanent: true` in a `redirects()` entry, or the equivalent
`vercel.json` rule.)

### Verifying

```bash
# The non-canonical host should 301 to the canonical one:
curl -s -o /dev/null -w "%{http_code} -> %{redirect_url}\n" https://www.dhruvsaija.in/

# The canonical host should return 200 with no redirect:
curl -s -o /dev/null -w "%{http_code} redirects=%{num_redirects}\n" https://dhruvsaija.in/

# Canonical tag must name the host that serves 200:
curl -sL https://dhruvsaija.in/ | grep -o 'rel="canonical" href="[^"]*"'

# robots.txt sitemap directive must name the same host:
curl -sL https://dhruvsaija.in/robots.txt | grep -i sitemap
```

---

## Explicitly NOT a task — do not add the subdomain to the portfolio sitemap

This was asked about, and the answer is **no**.

The portfolio already has a working sitemap at `https://dhruvsaija.in/sitemap.xml` (HTTP 200,
currently listing the homepage). It correctly contains **zero** MoodPixels entries.

**Leave it that way.** Sitemaps are scoped to the host they are served from. Google treats
`moodpixels.dhruvsaija.in` as a separate site from `dhruvsaija.in`, so subdomain URLs placed in
the apex sitemap are ignored at best and flagged as errors at worst.

MoodPixels already serves its own sitemap at `https://moodpixels.dhruvsaija.in/sitemap.xml`,
declared in its own `robots.txt`. Nothing further is needed, and the existing Search Console
**Domain property** for `dhruvsaija.in` already reports on both hosts together.

---

## Summary

| # | Task | Priority |
| --- | --- | --- |
| 1 | Add a crawlable, followed, descriptively-anchored link to `https://moodpixels.dhruvsaija.in` | **High** — this is the real goal |
| 2 | Make redirect, canonical, robots.txt and sitemap agree on one host; use 301 not 307 | Medium — tidy-up |
| — | Add subdomain URLs to the apex sitemap | **Do not do this** |

Task 1 is the one that matters. Task 2 is housekeeping that can ship separately.
