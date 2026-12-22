# On the Road 104KM maintenance

Read README.md and docs/editorial.md before editing. Preserve the original date-based layout, two-month calendar, historical editions and compact listening controls. Check desktop, phone and landscape layouts through the actual built entry point.

Use the existing site structure. Before implementing material changes, record affected behavior, the plan and observable acceptance conditions. After implementation verify both the change and existing entry points, and record what actually passed.

Submit reviewed daily materials only to raw/inbox/. Put approved historical supplements in data/supplements/ when editing baseline data directly. Never replace an existing edition to publish another date. Keep one canonical episode identifier per intended programme and record date evidence independently of playback availability.

Treat this repository and its history as public. Keep personal context, private feedback, credentials and unpublished media outside it. Use public publisher URLs and review playback rights before enabling an audio URL. Do not introduce unpublished audio files or backend keys into the build.

Run python -m unittest discover -s scripts -p "test_*.py" and python scripts/build.py --output _site. Inspect the generated site under /ontheroad-104km/. Deployment runs through the Pages workflow.
