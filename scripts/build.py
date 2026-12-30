import argparse
import datetime as dt
import hashlib
import ipaddress
import json
import re
import shutil
import tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("index.html", "series-xuzidong.html", "video-library.html")
SECTIONS = ("primary", "discoveryPrograms", "discoveryWorld")
ASSET_DIRS = ("css", "js", "assets", "data")
EXTENSIONS = {".css", ".js", ".svg", ".json"}
LINK_FIELDS = {"url", "sourceUrl", "embedUrl", "fallbackEmbedUrl", "audio", "mediaUrl", "href"}
DATE_FIELDS = {"date", "recommendedDate", "originalPublishedDate",
               "versionPublishedDate", "scheduledDate", "proposedDate"}
FENCE = re.compile(r"^```json[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
PRIVATE = re.compile(
    r"-----BEGIN .*PRIVATE KEY|\bgh[pousr]_[\w]{20,}|\bsk-[\w-]{20,}"
    r"|(?:/home/|(?<![\w])[A-Z]:[\\/](?![\\/]))[^\s]+|\.openclaw[/\\]", re.I
)


def parse_json(text):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            if key in obj:
                raise ValueError(f"Duplicate JSON key {key}")
            obj[key] = value
        return obj
    def invalid_constant(token):
        raise ValueError(f"Invalid JSON constant {token}")
    return json.loads(text, object_pairs_hook=unique, parse_constant=invalid_constant)


def read(path):
    try:
        return parse_json(path.read_text(encoding="utf-8-sig"))
    except ValueError as e:
        raise ValueError(f"{path.name}: {e}") from e


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8")


def date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError(f"Invalid ISO date {value!r}")
    return dt.date.fromisoformat(value).isoformat()


def public_url(value, https=False):
    if not isinstance(value, str) or re.search(r'[\s<>"\x27\\]', value):
        raise ValueError("Malformed public URL")
    url = urlsplit(value)
    if url.scheme not in ({"https"} if https else {"http", "https"}) or not url.hostname:
        raise ValueError("Expected public HTTP(S) URL")
    if url.username or url.password or "." not in url.hostname or url.hostname.endswith((".local", ".ts.net", ".internal")):
        raise ValueError("Non-public URL")
    try:
        ipaddress.ip_address(url.hostname)
    except ValueError:
        pass
    else:
        raise ValueError("IP-literal URL")
    if re.search(r"(^|&)(token|auth|api_key|access_token|signature|sig|expires)=", url.query, re.I):
        raise ValueError("Sensitive URL parameters")
    return value


def identity(item):
    url = item.get("sourceUrl") or item.get("url") or item.get("audio")
    if item.get("id"):
        return str(item["id"])
    if url:
        stable = urlsplit(url)
        return "source-" + hashlib.sha256((stable.netloc.lower() + stable.path
                                          + ("?" + stable.query if stable.query else ""))
                                         .encode()).hexdigest()[:24]
    return None


def normalized_item(raw):
    title = raw.get("title")
    if not isinstance(title, str) or not title.strip() or re.search(r'[<>]', title):
        raise ValueError("Expected plain-text episode title")
    url = public_url(raw.get("sourceUrl") or raw.get("url"), https=True)
    rights = raw.get("rights")
    if rights not in {"link-only", "publisher-playback"}:
        raise ValueError("Declare rights as link-only or publisher-playback")
    kind = raw.get("type", "podcast")
    if kind not in {"podcast", "video"}:
        raise ValueError("Unsupported programme type")
    episode = {k: raw[k] for k in ("title", "source", "duration", "durationSeconds",
                                   "category", "originalPublishedDate", "versionPublishedDate")
               if k in raw}
    episode.update(id=identity({**raw, "url": url}), type=kind, url=url,
                   linkLabel="查看官方节目 ↗")
    # Keep the publisher GUID used by the historical InvestED catalogue.
    if not isinstance(episode["id"], str) or not re.fullmatch(
            r"[\w:./-]{1,180}|tag:soundcloud,2010:tracks/\d{1,32}", episode["id"]):
        raise ValueError("Invalid episode identifier")
    if rights == "publisher-playback":
        public_url(raw.get("rightsEvidence"), https=True)
        for field in ("audio", "embedUrl"):
            if raw.get(field):
                episode[field] = public_url(raw[field], https=True)
        if raw.get("fallbackEmbedUrl"):
            fallback = public_url(raw["fallbackEmbedUrl"], https=True)
            if not episode.get("audio") or episode.get("embedUrl") or not re.fullmatch(r"https://embed\.podcasts\.apple\.com/[a-z]{2}/episode/\d+", fallback):
                raise ValueError("Fallback requires direct audio and an Apple episode player")
            episode["fallbackEmbedUrl"] = fallback
        if not (episode.get("audio") or episode.get("embedUrl")):
            raise ValueError("Publisher playback requires a media or player URL")
    elif raw.get("audio") or raw.get("embedUrl") or raw.get("fallbackEmbedUrl"):
        raise ValueError("Link-only input contains playable media")
    return episode


def read_input(path):
    text = path.read_text(encoding="utf-8-sig")
    if path.suffix == ".md":
        blocks = FENCE.findall(text.replace("\r\n", "\n"))
        if len(blocks) != 1:
            raise ValueError(f"{path.name}: expected exactly one fenced JSON block")
        text = blocks[0]
    raw = parse_json(text)
    if "days" in raw:
        if len(raw["days"]) != 1:
            raise ValueError("Expected one dated edition in legacy input")
        day, entry = next(iter(raw["days"].items()))
        entries = [{**item, "section": section} for section in ("primary", "discovery")
                   for item in entry.get("dad" if section == "primary" else "amandaPrograms", entry.get("primary" if section == "primary" else "discoveryPrograms", []))]
        raw = {"date": day, "theme": entry.get("theme"), "items": entries}
    day = date(raw.get("date") or raw.get("recommendedDate"))
    if path.stem != day:
        raise ValueError(f"{path.name}: filename must match edition date")
    theme = raw.get("theme")
    if not isinstance(theme, str) or not theme.strip() or re.search(r"[<>]", theme):
        raise ValueError("Expected plain-text edition theme")
    if not isinstance(raw.get("items"), list) or not raw["items"]:
        raise ValueError("Expected a nonempty items list")
    edition = {"editionType": "discovery-radio", "theme": theme, "primaryTheme": "",
               "discoveryTheme": "", "primary": [], "discoveryPrograms": []}
    seen = set()
    for item in raw["items"]:
        section = item.get("section", "primary")
        if section not in {"primary", "discovery"}:
            raise ValueError("Expected primary or discovery section")
        normalized = normalized_item(item)
        if normalized["id"] in seen:
            raise ValueError("Duplicate episode ID in editorial input")
        seen.add(normalized["id"])
        edition["primary" if section == "primary" else "discoveryPrograms"].append(normalized)
    return day, edition


def episode_rows(edition):
    for key in SECTIONS:
        yield from (x for x in edition.get(key, []) if isinstance(x, dict))


def reconcile(output, inbox):
    manifest_path = output / "data/archive-index.json"
    current_path = output / "data/week.json"
    manifest = read(manifest_path)
    current = read(current_path)
    days_seen = set()
    for path in sorted(inbox.iterdir()):
        if path.suffix not in {".json", ".md"} or path.name == "README.md":
            continue
        day, edition = read_input(path)
        if day in days_seen:
            raise ValueError(f"More than one input for {day}")
        days_seen.add(day)
        existing = manifest["editions"].get(day)
        if not existing:
            write(output / f"data/weeks/{day}.json", {"schemaVersion": "1.0",
                  "meta": {}, "week": {"theme": edition["theme"]}, "days": {day: edition}})
            manifest["editions"][day] = {"archive": day}
            current["days"][day] = edition
            continue
        archive = read(output / f"data/weeks/{date(existing['archive'])}.json")
        existing_day = archive["days"][day]
        append_to = output / f"data/supplements/{day}.json"
        supplement = read(append_to) if append_to.exists() else {
            "schemaVersion": "1.0", "meta": {}, "week": {}, "days": {
                day: {**edition, "primary": [], "discoveryPrograms": []}}}
        published = supplement["days"][day]
        known = {identity(row) for item in (existing_day, published)
                 for row in episode_rows(item) if identity(row)}
        seen_urls = {row.get("url") for item in (existing_day, published)
                     for row in episode_rows(item) if row.get("url")}
        added = 0
        for section in ("primary", "discoveryPrograms"):
            for row in edition[section]:
                if identity(row) not in known and row["url"] not in seen_urls:
                    known.add(identity(row))
                    seen_urls.add(row["url"])
                    published.setdefault(section, []).append(row)
                    added += 1
        if added:
            existing["supplement"] = True
            write(append_to, supplement)
    manifest["editions"] = dict(sorted(manifest["editions"].items()))
    current["days"] = dict(sorted(current["days"].items()))
    write(manifest_path, manifest)
    write(current_path, current)


class StaticLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {"src", "href"} and value:
                self.targets.append(value)


def check_link(root, value):
    if value.startswith(("#", "?")):
        return
    if value.startswith(("http:", "https:")):
        public_url(value)
        return
    path = unquote(urlsplit(value).path)
    if path.startswith("/") or ".." in Path(path).parts:
        raise ValueError("Asset must be relative to the Pages base path")
    if path and not (root / path).exists():
        raise ValueError(f"Missing local asset {path}")


def validate(root):
    manifest = read(root / "data/archive-index.json")
    date(manifest["startMonth"] + "-01")
    payloads = {}
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if PRIVATE.search(path.read_text(encoding="utf-8-sig")):
            raise ValueError(f"Sensitive pattern in {path.relative_to(root)}")
        if path.suffix == ".json":
            payloads[path.relative_to(root).as_posix()] = read(path)
        if path.suffix == ".html":
            parser = StaticLinks()
            parser.feed(path.read_text(encoding="utf-8-sig"))
            for link in parser.targets:
                check_link(root, link)
    for day, entry in manifest["editions"].items():
        date(day)
        archive = payloads[f"data/weeks/{date(entry['archive'])}.json"]
        if day not in archive["days"]:
            raise ValueError(f"No calendar content for {day}")
        if entry.get("supplement") and day not in payloads[f"data/supplements/{day}.json"]["days"]:
            raise ValueError(f"No supplement for {day}")
    for path, payload in payloads.items():
        for day, edition in payload.get("days", {}).items():
            date(day)
            ids = [identity(row) for row in episode_rows(edition) if identity(row)]
            if len(ids) != len(set(ids)):
                raise ValueError(f"Repeated programme in {path} on {day}")
        validate_values(root, payload, path)
    print(f"Validated {len(payloads)} JSON assets and {len(manifest['editions'])} calendar dates.")


def validate_values(root, value, source, key=""):
    if isinstance(value, dict):
        for field, child in value.items():
            validate_values(root, child, source, field)
    elif isinstance(value, list):
        for child in value:
            validate_values(root, child, source, key)
    elif isinstance(value, str) and value:
        try:
            if key in DATE_FIELDS:
                date(value)
            if key in LINK_FIELDS:
                check_link(root, value)
        except ValueError as e:
            raise ValueError(f"{source} {key}: {e}") from e


def build(target):
    if target.exists():
        raise ValueError("Build output already exists. Choose a fresh output directory.")
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".104km-", dir=target.parent) as temp:
        stage = Path(temp) / "site"
        stage.mkdir()
        for name in PAGES:
            shutil.copyfile(ROOT / name, stage / name)
        for name in ASSET_DIRS:
            for path in sorted((ROOT / name).rglob("*")):
                if path.is_file() and not path.is_symlink() and path.suffix in EXTENSIONS:
                    destination = stage / path.relative_to(ROOT)
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(path, destination)
        reconcile(stage, ROOT / "raw/inbox")
        validate(stage)
        (stage / ".nojekyll").touch()
        stage.replace(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    build(args.output.resolve())
