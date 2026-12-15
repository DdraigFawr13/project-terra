# Data sources

One row per data set, API or scraped source the project uses (SAFE-05). Fill every column; write `none` or `unknown`, never leave one blank. Licence is an SPDX id (such as `CC-BY-4.0` or `ODbL-1.0`) or `custom` with a link to the terms. Ask before adding a source whose terms forbid how the project uses it (SAFE-01).

| Name | Source URL | Licensor | Licence (SPDX or custom + link) | Retrieved (date, version) | Attribution | Share-alike | Caching limits | AI use allowed | Scraping basis | Personal data | Changes | Used in |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| D&D SRD 5.2 | <https://www.dndbeyond.com/srd> | Wizards of the Coast | CC-BY-4.0 | unknown date, SRD 5.2 / 5.2.1 | "This work includes material from the System Reference Document 5.2 by Wizards of the Coast LLC, licensed under CC BY 4.0" | no | none | unknown | licence | none | names and light radii only (D-010, D-047) | `src/`, `web-demo/` |
| game-icons.net token art | <https://game-icons.net> | Lorc, Delapouite and contributors | CC-BY-3.0 | unknown date, `@iconify-json/game-icons` 1.2.4 | credit the authors and game-icons.net (`web-demo/README.md`) | no | none | unknown | licence (npm package) | none | none | `web-demo/src/icons.ts` |
| Morgan's own books (MM, DMG, PHB 2024, adventures) | none (Morgan's PDFs) | Wizards of the Coast | custom: personal use of bought copies | 2026-10 onward | none (never published) | no | private repo only | personal use only, never shipped | owner's own copies | none | extracted and summarised | `project-terra-library` only, never this repo (D-010) |
