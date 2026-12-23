# GrowCommunityBiz: visual direction

**The Modern Neighbourhood.** A local directory that feels like a well-kept street: confident colour, careful typesetting, real craft, nothing shouting.

Screens show local sample listings. The businesses are invented and exist only in the local emulator.

## All pages

### Public, desktop (1440)
![Public pages, desktop](screens/sheet-public-desktop.webp)

### Public, mobile (390)
![Public pages, mobile](screens/sheet-public-mobile.webp)

### Account and admin, desktop (1440)
![Account pages, desktop](screens/sheet-account-desktop.webp)

### Account and admin, mobile (390)
![Account pages, mobile](screens/sheet-account-mobile.webp)

### Before and after
Phase one on the left, the finished version on the right.
![Before and after](screens/before-after.webp)

### Gujarati
[Home](screens/gu-home-1440.webp) ([mobile](screens/gu-home-390.webp)), [directory](screens/gu-directory-1440.webp) ([mobile](screens/gu-directory-390.webp)), [profile](screens/gu-profile-1440.webp) ([mobile](screens/gu-profile-390.webp)), [list your business](screens/gu-new-listing-1440.webp) ([mobile](screens/gu-new-listing-390.webp))

### In motion
[Walking the street](recordings/street.mp4), [search and filter](recordings/search-and-filter.mp4), [a profile](recordings/profile.mp4), [building a storefront, in Gujarati](recordings/storefront-builder.mp4), [phone menu and language switch](recordings/mobile-navigation.mp4)

Tall pages are cropped in the sheets. Full-length stills are linked here.

| Page | Route | Opening colour | Stills |
|---|---|---|---|
| Home | `/` | Emerald | [desktop](screens/home-1440.webp), [mobile](screens/home-390.webp) |
| Directory | `/businesses` | Marigold | [desktop](screens/directory-1440.webp), [mobile](screens/directory-390.webp) |
| Directory, one trade | `/businesses?category=…` | Marigold | [desktop](screens/category-1440.webp), [mobile](screens/category-390.webp) |
| Business profile | `/businesses/name-id` | Sand | [desktop](screens/profile-1440.webp), [mobile](screens/profile-390.webp) |
| Profile without photos | `/businesses/name-id` | Sand | [desktop](screens/profile-no-photos-1440.webp), [mobile](screens/profile-no-photos-390.webp) |
| Community | `/posts` | Blush | [desktop](screens/community-1440.webp), [mobile](screens/community-390.webp) |
| About | `/about` | Emerald | [desktop](screens/about-1440.webp), [mobile](screens/about-390.webp) |
| Not found | any unknown address | Marigold | [desktop](screens/not-found-1440.webp), [mobile](screens/not-found-390.webp) |
| Sign in | `/login` | Emerald panel | [desktop](screens/login-1440.webp), [mobile](screens/login-390.webp) |
| Create an account | `/signup` | Emerald panel | [desktop](screens/signup-1440.webp), [mobile](screens/signup-390.webp) |
| Forgot password | `/forgot-password` | Emerald panel | [desktop](screens/forgot-password-1440.webp), [mobile](screens/forgot-password-390.webp) |
| Password updated | `/reset-password` | Emerald panel | [desktop](screens/reset-password-1440.webp), [mobile](screens/reset-password-390.webp) |
| Your account | `/profile` | Sand | [desktop](screens/account-1440.webp), [mobile](screens/account-390.webp) |
| Edit your details | `/edit-profile` | Sand | [desktop](screens/edit-profile-1440.webp), [mobile](screens/edit-profile-390.webp) |
| List your business | `/manage-business` | Sand | [desktop](screens/new-listing-1440.webp), [mobile](screens/new-listing-390.webp) |
| Edit a listing | `/manage-business?id=…` | Sand | [desktop](screens/edit-listing-1440.webp), [mobile](screens/edit-listing-390.webp) |
| Write a post | `/create-post?id=…` | Sand | [desktop](screens/create-post-1440.webp), [mobile](screens/create-post-390.webp) |
| Manage posts | `/business-posts?id=…` | Sand | [desktop](screens/business-posts-1440.webp), [mobile](screens/business-posts-390.webp) |
| Admin | `/admin` | Sand | [desktop](screens/admin-1440.webp), [mobile](screens/admin-390.webp) |

## Colour

Taken from painted shopfronts. Colour arrives in whole fields, one per section, never as a gradient or a scatter of accents.

| Token | Value | Use |
|---|---|---|
| `--forest` | `#0C5C45` | Brand, home and About openings, main buttons |
| `--forest-deep` | `#06382B` | Closing section, footer, night |
| `--marigold` | `#F4B23C` | Directory, the walk, italics and buttons on green |
| `--terracotta` | `#B83F20` | Search button on green, destructive actions, small markers |
| `--blush` | `#F6CDB4` | Community, how it works |
| `--sand` | `#F2DFC0` | Profiles, account headings, picture grounds |
| `--paper` | `#FCF8EF` | Page ground |
| `--ink` | `#13211B` | Text |
| `--muted` | `#535C54` | Secondary text, on paper only |

Rules: ink on marigold, blush and sand. White or marigold on green. No muted text on marigold; it fails contrast.

## Type

- **Newsreader**, light weights (320 to 380), for headlines and names. The true italic carries the second half of a headline.
- **Manrope**, 450 to 600, for interface and reading text.
- Tracking tightens with size: about -0.038em at display size, -0.018em on card names, none on body.
- Body 17px at 1.6. Nothing on the page is set in all capitals.

## Spacing

Apple's approach: one idea per section, and space instead of lines.

| Step | Value |
|---|---|
| Between sections | 104 to 216px |
| Heading to content | 48 to 96px |
| Card grid, rows | 32 to 72px |
| Grid gutter | 20 to 40px |
| Page margin | 20 to 64px, content up to 1440px |

If a hairline can be replaced by space, it is. Hairlines stay in tables, contact lists and forms, where they help the eye track a row.

## The street

- Every trade has a building, drawn in code in elevation: cornice, windows, fascia, awning, door.
- Walls use six heritage colours: terracotta, ochre, emerald, peacock, blush and cream.
- Rows sit on the page grid. The first wall meets the left margin, all buildings share one ground line, and whole buildings only. Two rows travel past the edge on purpose: the walk on the home page, and the trade row on phones.
- Buildings are links to trades, never adverts for listings. A listing without photographs gets its own building with its name on the fascia, and it is the same building everywhere.

## Photography

Hands, tools, workshops and real streets. One subject per picture, contained in the grid and never the largest thing on the page. The words lead. Site photographs set the scene and never stand in for a listed business. Sources and licences are on the About page.

## Motion

| Moment | Behaviour |
|---|---|
| Headlines | Rise from behind their own baseline, 1s |
| Photographs | Unveil from the bottom edge, about 1s |
| Street | Buildings stand up in sequence on arrival |
| Hover on a building | Door opens, lights come on, awning drops a little |
| Hover on a card | The picture draws in behind a mat, its neighbours step back, the name is underlined |
| Hover on an action | The arrow leaves and arrives again |
| Press | Buttons give by 3% |
| The walk | Scroll moves along the street from morning to dusk to night |
| Card to profile | The chosen picture travels into place |

One curve throughout: `cubic-bezier(.22, 1, .36, 1)`. Native scrolling. With reduced motion everything is simply there.

## Two languages

English is the main language. Every page also exists in Gujarati under `/gu`, reached from the link in the header. What business owners type is shown exactly as they typed it.

- The English text in the code is the key: `t("Sign in")`. Its Gujarati is in `site/js/gu.mjs`; `npm test` fails when one is missing.
- Internal links start with `${at()}`, which is empty in English and `/gu` in Gujarati.
- Category values are stored in English and shown through `trade()`.
- The translations need a review by a native reader.

## Fonts

Newsreader, Manrope, Noto Sans and Noto Serif (Gujarati, Devanagari), all under the SIL Open Font License 1.1. `lang-name.woff2` is seven letters of Noto Sans Gujarati for the language link; make it again if that link's wording changes.

## Never

Gradients, glass, glow, floating shapes, pills, counters, invented ratings or badges, stock photos posing as listings, cartoon ornament.
