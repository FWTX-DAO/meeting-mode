# Design: meeting-mode GitHub Repo Setup

**Date:** 2026-05-20  
**Status:** Approved

## Goal

Publish the existing Meeting Mode planning documents to a new public GitHub repository under the FWTX-DAO organization so contributors can find, reference, and build from the spec.

## Repo

- **Org/name:** `FWTX-DAO/meeting-mode`
- **Visibility:** Public
- **Default branch:** `main`

## Contents at first push

| File | Notes |
|------|-------|
| `README.md` | Feature overview and contributor guide |
| `SPEC.md` | Full technical specification |
| `ROADMAP.md` | Phase status and ownership |
| `OPEN_QUESTIONS.md` | Unresolved decisions before Phase 5 can ship |
| `CLAUDE_CODE_SESSION.md` | Priming context for Claude Code sessions |
| `CLAUDE_MD_ADDENDUM.md` | Supplemental Claude Code instructions |
| `.gitignore` | Node/macOS standard — covers `.DS_Store`, `node_modules`, `.env*` |

**Excluded:** `.claude/` — session-local Claude Code config, not useful to contributors.

## Steps

1. `git init` in the local working directory
2. Add `.gitignore`
3. `gh repo create FWTX-DAO/meeting-mode --public --source=. --remote=origin`
4. Stage all files (excluding `.claude/`), initial commit, push to `main`

## Future

This repo is a temporary standalone home. Once the implementation matures, the `src/features/meetings/` code will move into `FWTX-DAO/dao-platform` and this repo will be archived or redirected.
