# Real-world test files

Public CSV files downloaded on December 4, 2026 to check that DataTheater reads files from the web. The home page lists them under "Try these datasets". Each opens on the mapping screen with no preset mapping, exactly as an upload would. Unlike the bundled samples, they are not fictional, and they keep their own licences, not this repository's MIT licence.

| File | Source | Licence | Changes |
|---|---|---|---|
| `nobel-laureates.csv` | Nobel Prize API v1, [api.nobelprize.org/v1/laureate.csv](https://api.nobelprize.org/v1/laureate.csv) | [CC0](https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org) | None |
| `asoiaf-book1-edges.csv`, `asoiaf-all-edges.csv` | Andrew Beveridge, [Character Interaction Networks for "A Song of Ice and Fire"](https://github.com/mathbeveridge/asoiaf) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | None |
| `hmt-spend-over-25k-2024-01.csv` | HM Treasury, [spend greater than £25,000: January 2024](https://www.gov.uk/government/publications/hmt-spend-greater-than-25000-january-2024) | Open Government Licence v3.0 (gov.uk's default) | None |
| `hmpps-spend-over-25k-2024-03.csv` | HM Prison and Probation Service, [spend over £25,000, March 2024](https://assets.publishing.service.gov.uk/media/6914631feba5bda2026fc80b/HMPPS_-_spend_March_2024.csv) | Open Government Licence v3.0 (gov.uk's default) | Two-digit years in the Date column rewritten with four digits (`04/03/24` → `04/03/2024`). Every other byte is unchanged. |

Contains public sector information licensed under the Open Government Licence v3.0.
