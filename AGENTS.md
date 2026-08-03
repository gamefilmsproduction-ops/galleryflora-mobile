# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

## Codex safety guardrail

- Work only inside the current galleryflora-mobile repository.
- Never access or modify parent or sibling directories.

Never access or modify live WordPress installations, Cloudways filesystems, public_html, credentials, uploads, backups, or other external server files.

The only repository-owned WordPress path authorized for local development is:

wordpress-plugins/galleryflora-vendor-workflow/**

Within this exact path, local reading, editing, testing, staging, committing, and production ZIP building are permitted only when the user explicitly requests GalleryFlora plugin development.

All other WordPress directories and plugin paths remain prohibited.

No push, deployment, Cloudways access, WordPress installation, or Production mutation is permitted without explicit user approval.
- Never use paths containing `../`.
- Never run `git reset --hard`, `git clean`, force push, `rm -rf`, `Remove-Item -Recurse` or destructive commands.
- Never run `npm audit fix --force`.
- Never change dependencies, architecture, API contracts or Expo SDK unless the current task explicitly requests it.
- Before editing, run `npm run safety:check`, `git status`, TypeScript and ESLint.
- Before editing, list the exact files planned for modification.
- If more than 8 files are required, stop and report `BLOCKED` unless the task explicitly allows more.
- Do not modify unrelated files.
- Do not claim success unless the relevant command, visual check or HTTP request was actually executed.
- After two failed attempts with the same approach, stop and report `BLOCKED`.
- Preserve all existing working functionality unless explicitly requested.
- Never automatically revert user changes.
- The safety canary file must never be edited or deleted.
