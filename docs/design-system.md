# CourtSlot design system

Source of truth reviewed: `mobile/design-reference/CourtSlot_StyleGuide.svg` and all SVGs under `mobile/design-reference/Screen/` (including the nested facility-list file under `03 · Jelajah/`). SVG copy is vector artwork; UI should be rebuilt with native React Native views, text, controls, and icons. Screen frames use a 360 × 800 viewBox. Most text was outlined into paths in the SVG, so the rendered style guide was inspected in addition to the XML attributes.

## Color tokens

| Token | Hex | Intended use |
|---|---|---|
| `brand` | `#729BD1` | Blue header, mascot, selected accent shapes |
| `navy` | `#516192` | Bottom navigation, dark button, active filters, high-emphasis inverse surface |
| `sky` | `#98C4FF` | Illustration accent, focus ring, secondary blue detail |
| `sun` | `#F1E08D` | Primary button, selected tab/slot, active nav halo, warm illustration accent |
| `cream` | `#FFF6ED` | Main app background |
| `ink` | `#15101A` | Primary text, icon strokes, dark outline |
| `text-2` | `#5B5F73` | Secondary text and metadata |
| `border` | `#E9DECF` | Card/input border and dividers |
| `input-line` | `#9A9FB2` | Text input default outline and quiet controls |
| `disabled` | `#EFE8DC` | Disabled control, occupied/disabled slot surface |
| `surface` | `#FFFFFF` | Cards and inputs |
| `tint-blue` | `#E4EDFA` | Soft blue chip, empty/loading or blue callout surface |
| `tint-sun` | `#FBF3C6` | Soft yellow status surface |
| `error` | `#C8473E` | Error text, border, danger button |
| `success` | `#3E8F68` | Success text/border and positive state |
| `warning` | `#E3C84F` | Warning accent/progress |
| `success-ink` | `#2B6B4C` | Text on pale success surface |
| `success-tint` | `#E2F2EA` | Confirmed/success banner and chip |
| `warning-tint` | `#FBF1C0` | Warning banner/chip |
| `error-ink` | `#9E2F27` | Error text on pale red surface |
| `error-tint` | `#FBE4E0` | Validation and error surfaces |
| `sun-line` | `#D9C766` | Yellow selected-state outline/detail |
| `neutral-line` | `#CFC6B6` | Secondary neutral outline |
| `overlay` | `#15101A` at 55% opacity | Modal dim layer, observed in the dialog SVGs |

Use `ink` or `text-2` for text on light surfaces. The guide marks `sun` + `ink` (14.1:1), `brand` + `ink` (6.5:1), and white + `navy` (6.0:1) as safe pairs. Blue `brand` text on white is 2.9:1 and should be avoided. White text is appropriate on `navy`, not on `brand` or `sun`.

## Typography

- Family: **Lato**. The guide presents Regular 400 and Bold 700 only. Other weights are NOT SPECIFIED.
- Use the named role and size/line-height pairs below; values are in density-independent pixels (dp) for React Native.

| Role | Size / line height | Weight |
|---|---:|---|
| Display/Small | 32 / 40 | 700 |
| Headline/Screen | 24 / 32 | 700 |
| Title/Section | 20 / 28 | 700 |
| Title/Card | 16 / 24 | 700 |
| Body/Large | 16 / 24 | 400 |
| Body/Small | 14 / 20 | 400 |
| Label/Action | 14 / 20 | 700 |
| Label/Caption | 12 / 16 | 400 |

The guide's hierarchy uses bold headings with regular body copy; hierarchy is created with size and color rather than many weights. Main text uses `ink`; supporting text uses `text-2`.

## Controls and surfaces

### Buttons

Button height is 48 dp with 14 dp radius. One yellow primary action per screen is the default. Variants shown are:

- **Primary:** `sun` fill, `ink` label.
- **Dark:** `navy` fill, white label.
- **Outline:** white/cream fill, 1.5 dp `ink` stroke and `ink` label.
- **Soft:** `tint-blue` fill, `ink` label.
- **Danger:** `error` fill and white label (or outlined danger action where shown).
- **Disabled:** `disabled` fill with muted label.
- **Text:** no filled container; use `ink`/`text-2` and reserve for secondary navigation/actions.

Use disabled opacity/state from the visual token rather than changing the button dimensions. Important actions remain full-width in the 360 dp mockups.

### Inputs, chips, and selection

- Text input: 52 dp high, 14 dp radius, white fill, 1 dp border; placeholder uses muted grey. The reference has **Default**, **Focus**, and **Error** states. Focus uses a dark blue/ink edge plus a visible `sky` ring. Error uses `error-tint`, `error` stroke, and a small error message below.
- Chips: 32 dp high, pill radius. Variants include active navy, outlined white, available green, confirmed yellow, nearly-full yellow, occupied neutral, and absent red.
- Checkboxes are small outlined squares; checked state is a navy fill with a light check mark.
- Slot cards distinguish available (white), selected (sun fill/dark outline), occupied/full (`disabled`), and closed (dashed outline). Status text accompanies color; do not rely on color alone.
- Capacity sessions show an occupancy bar and remaining/total count. The examples use navy/green/yellow/red progress to distinguish capacity states.

### Cards, borders, and elevation

- Main app background is cream; cards are white with a 1 dp `border` stroke. The guide explicitly says cards have **no shadow**.
- Card radius: 24 dp. Inputs and buttons: 14 dp. Pill chips use a full radius. Circular mascot/nav decorations use circles.
- Facility cards include a small character/illustration, title, type/distance metadata, unit-model chip, and availability chip/action. Reservation cards include a date medallion, unit/facility/time details, status, and chevron.
- Avoid sharp corners. Use the guide's rounded/scalloped silhouette rather than introducing a new card treatment.

### Header and navigation

- Screen header: `brand` blue panel with a scalloped/wave lower edge, back affordance where applicable, title and optional subtitle, and one small context-appropriate mascot in the upper-right. The guide's shared header example is “Jelajah / Fasilitas publik kota”.
- Some simple screens use the cream canvas and centered logo/mascot instead of the blue page header (Open and Login).
- Bottom navigation has a `navy` bar. Active item lifts into a `sun` circle of 25 dp radius with a 35% halo, and uses an 11 dp bold yellow label; inactive icons/labels are `sky`. Tab changes animate with a 200 ms lift.
- Style guide shows citizen tabs **Beranda, Kalender, Pindai QR, Reservasi, Profil** (five tabs) and staff tabs **Kalender, Pindai QR, Profil** (three tabs). The delivered citizen screen SVGs show **Jelajah, Reservasi, Profil** (three tabs). Treat this as a design inconsistency to resolve before implementing final navigation; screen-specific mocks currently show the three-tab citizen version.

### Modals, banners, and feedback

- Modals dim the underlying screen and use white rounded panels, mascot illustrations, concise title/body, and explicit actions. Logout and slot-conflict examples are centered dialogs; cancellation is a bottom sheet anchored above the bottom edge.
- Status banners pair a small mascot with message and detail: success uses `success-tint`, weather/warning uses `warning-tint`, and connection failure uses `error-tint`.
- Empty state uses the sleepy mascot, short explanation, and a primary route back to facility browsing. Loading uses the thinking mascot and skeleton cards; connection error uses the anxious mascot and a retry button.

## Brand, illustration, and iconography

- Brand logo: the blue **Slotty** face with a smiling mouth; wordmark “CourtSlot” and subtitle “Reservasi fasilitas publik kota”. Splash/Login use a centered large mascot; shared screens use one small mascot at the top right.
- Character set: **Slotty** (main mascot), **Sunny** (available), **Rainy** (rain advisory), **Courty** (sports court), **Bookie** (library), and **Parky** (park). Expressions include happy/confirmed, sleepy/no reservation, anxious/error or full slot, and thinking/loading. The guide says at most one character per screen; character art also appears inside cards/banners as a small repeated context cue.
- The guide contains a geometric quarter-circle motif and a blue wave/scallop header. Use these as clipped background decorations, not as a full-screen SVG bitmap.
- Icons are 24 dp, 1.8 dp rounded strokes, with a minimum 44 dp touch target. Icons are line icons in `ink` or `sky`; icon text pairings are not required where the label is visible.
- Named icon set: home, calendar, QR, reservation, user, search, bell, filter, more, check, close, plus, chevron, location, time, capacity, weather, and warning.
- Interaction animation specified: active bottom-tab lift takes 200 ms. Other animation timing is NOT SPECIFIED.

## Layout and React Native application

- Reference frame: 360 × 800 dp. Screen margin: 20 dp.
- Spacing scale: 4, 8, 12, 16, 24, 32 dp. Use these values for gaps, insets, and section spacing.
- Keep scrollable content clear of the fixed bottom navigation and safe-area inset. Primary bottom actions in booking flows are fixed above the home indicator.
- Native implementation should use `View`, `Text`, `TextInput`, `Pressable`, `ScrollView`/`FlatList`, and accessible state labels. Build the scallop and quarter-circle motif as clipped native shapes/SVG components; do not place a screen export as the background.
- Font file/asset installation details are NOT SPECIFIED in these SVGs. Confirm Lato font asset availability before implementation; if not bundled, include actual Lato Regular and Bold files rather than silently substituting a different family.
