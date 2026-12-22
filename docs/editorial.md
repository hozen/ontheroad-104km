# Editorial intake

Prepare one reviewed edition per date in raw/inbox/. A JSON example follows. Replace example URLs with verified official episode pages.

```json
{
  "date": "2026-12-23",
  "theme": "主题名称",
  "items": [
    {
      "id": "publisher-episode-123",
      "type": "podcast",
      "title": "公开节目标题",
      "source": "节目发布方",
      "sourceUrl": "https://example.org/episode",
      "section": "primary",
      "rights": "link-only"
    }
  ]
}
```

Use ISO dates and stable publisher episode identifiers where available. If omitted, the build derives an ID from the episode source URL. Keep Chinese programming predominant, use a smaller English selection, and favor a mix of familiar programmes and editorial discovery. Label verified historical dates separately from scheduling and playback-version dates. Use `section: discovery` for discovery entries.

Set rights to link-only unless the publisher's policy permits in-site playback. To add a direct MP3 or a supported player, provide `rights: publisher-playback`, `rightsEvidence` with a public publisher URL, and `audio` or `embedUrl` as HTTPS. The editorial reviewer verifies rights and the actual URI before merging. Never upload copies of third-party media by default.

Candidates in raw/archive/ are link-only and excluded from the website artifact. Raw briefs with Markdown commentary may be ingested only after the complete file is safe to publish. The workflow reads fenced JSON and ignores the Markdown narrative. It does not generate programme ideas or operate the old site.
