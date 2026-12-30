# On the Road · 104KM

104KM is a date-based radio programme archive with a two-month calendar, historical editions, and Chinese and English listening options.

Production address: https://hozen.github.io/ontheroad-104km/

## Editorial updates

Submit reviewed daily inputs to `raw/inbox/`. Use `YYYY-MM-DD.json` or a Markdown file containing one fenced JSON document. An input describes one date and has `date`, `theme`, and `items`. Existing legacy briefs with `recommendedDate` or a single `days` entry are also supported. See [the intake contract](docs/editorial.md). The historical `raw/archive/` is a link-only candidate catalogue. Review individual records before scheduling them.

The build deterministically reconciles inputs from the inbox. Previously archived dates get additive supplements. New dates get an edition and index entry. Edits to historical baselines require a reviewed change to `data/`. Additive imports keep episode IDs and prevent repeats for the same date. Use original release dates only when verified separately from the date on which a particular playable version appeared.

## Build and release

```sh
python -m unittest discover -s scripts -p "test_*.py"
python scripts/build.py --output _site
```

For local review mount the generated directory at `/ontheroad-104km/`. The Pages workflow validates pull requests and builds on pushes to main, scheduled reconciliation, and manual dispatch. Only the successful build artifact is eligible for deployment. GitHub repository Pages settings use **GitHub Actions** as the publishing source.

## Audio and external services

The site uses publisher links and site-compatible public players. It does not mirror private or third-party audio files. External players remain subject to the publisher's availability and device restrictions. Links to paid items lead to their official page.

GitHub Pages serves static content. The globe opens the unified radio directory with CNR1 and BBC episode playback. No radio control navigates outside the site. CNR1 uses the official HTTPS HLS stream in `js/site-config.js`, preferring native playback if supported. The official HLS response does not permit the Pages origin; mainland/vehicle playback remains unverified. Initial connection failures stop instead of retrying indefinitely. A Qingting candidate was rejected because its official mobile channel name did not match CNR1. Other unverified stations are disabled rather than linked externally. Radio starts only on user interaction. Podcast cards support direct publisher audio and Apple Podcasts episode embeds.

Private feedback collection and its database stay on the authorized service. The Pages site does not send feedback requests. Listening completion marks stay in the user's browser.
