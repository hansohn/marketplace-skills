# 0013 — One file for each price provider, and a private file for its key

**Status:** Accepted. Builds on [0012](0012-sold-prices-from-compsniper.md).

## Context

CompSniper can stop or change without notice, so replacing it must be cheap. Its key was
read only from the environment, so each new terminal needed a shell profile entry, and
every program started from that shell could read the key.

## Decision

- Each service is one file in `scripts/providers/`. `index.js` states the format it returns.
  `sold-comps.js` and the skills do not name a service.
- `SOLD_PRICE_PROVIDER` selects one. CompSniper is the default and the only one now.
- Settings are read from `~/.config/marketplace-skills/.env`
  (`$XDG_CONFIG_HOME/marketplace-skills/.env` if set). The environment wins over the file.
- The script warns when other users can read the file.

## Alternatives

- **`.env` in the working folder.** Rejected. Listing folders are shared and synced, and
  each one would need a copy.
- **Plugin `userConfig` with `sensitive: true`.** It stores the key safely, but the docs
  export the value only to hooks, not to scripts that Claude runs.
- **A separate Claude Code plugin for each service.** Too much for one API call.

## Consequences

- To replace the service, add one file, register it and add tests.
- The key is plain text on disk, protected by file permissions.
