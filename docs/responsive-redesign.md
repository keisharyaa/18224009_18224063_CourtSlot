# CourtSlot responsive redesign blueprint

Open [`mobile/design-reference/responsive-redesign.html`](../mobile/design-reference/responsive-redesign.html) in a browser for the visual, interactive screen and component preview. The page switches between browse, slot selection, reservation list, empty state and profile. It uses the established CourtSlot palette and rounded shapes, with flexible content and a narrow-screen fallback.

## Layout rules

- Use a flexible page column with 16 dp minimum horizontal padding and a 720 dp maximum content width on wide screens. Let text wrap naturally; do not scale a 360 × 800 artboard.
- Place content in a scroll view. Keep only persistent navigation and the booking action in a safe-area anchored footer. The footer must reserve bottom inset space.
- Keep facility and reservation lists single-column. Allow the slot grid to grow from 3 to 4 columns when each cell remains at least 96 dp wide. The date strip is horizontally scrollable.
- Give cards a white surface, 1 dp border, 18–24 dp radius, no shadow. Use a status label with every status color.
- Prefer wrapping chips or horizontal scrolling to clipping. Keep action buttons at least 48 dp high and full width on narrow screens.
- Header content is intrinsic-height; title and subtitle can wrap. Keep back action and mascot out of the title's text width.

## Screen composition map

| Screens | Composition |
|---|---|
| Open, Login, Register | `BrandIntro` + `AuthForm` + `AuthActions`; vertically scroll on short screens; mascot is decorative and hidden from accessibility traversal. |
| Facility browse, Loading, Error | `PageHeader` + `SearchAndFilters` + `FacilityList`; swap list body for `FacilitySkeletonList` or `FeedbackState` while retaining search context. |
| Exclusive facility detail | `PageHeader` + `FacilitySummary` + `UnitSelector` + `DateStrip` + `SlotGrid` + `SelectionSummary` + `StickyAction`. |
| Capacity detail | Same shell with `CapacitySessionList`; capacity and participant limits are supported by Core schema v4. |
| Confirmation | `PageHeader` + `BookingSummary` + `StickyAction`. Quota, participant count, slot duration, and unit rate come from Core; do not imply payment simulation or consent persistence is implemented. |
| Reservation list, Empty | `PageHeader` + `ReservationTabs` + `ReservationList`; empty data swaps to `FeedbackState` with a browse action. |
| Reservation detail | `PageHeader` + `ReservationSummary` + `CancellationAction`. QR only when an API contract provides it. |
| Cancellation | `BottomSheet` with reservation summary and confirm/cancel actions. Omit reason selection until the API accepts it. |
| Profile, Logout | `PageHeader` + `AccountCard` + local account actions; logout is a `ConfirmDialog` and clears local credentials. |
| Conflict | Shared `ConfirmDialog` with anxious Slotty, retry / choose another slot action. |

## Component boundaries

```text
PageShell
├── PageHeader(title, subtitle?, backAction?, mascot?)
├── ScreenBody (ScrollView)
├── FeedbackState(kind, title, body, action?, mascotMood?)
└── CitizenTabBar(activeTab)

FacilityBrowseScreen
├── SearchAndFilters(query, categories, selectedCategory)
└── FacilityList
    └── FacilityCard(facility, onPress)

BookingScreen
├── UnitSelector(units, selectedUnit)
├── DateStrip(dates, selectedDate)
├── SlotGrid(slots, selectedSlot)
├── SelectionSummary(selection)
└── StickyAction(label, disabled, onPress)
```

Compose these from existing primitives where possible: `AppHeader`, `AppButton`, `AppInput`, `AppBadge`, `AppCard`, `AppModal`, `EmptyView`, `LoadingView`, `ErrorView`, and `CitizenTabBar`. Keep domain display pieces (`FacilityCard`, `ReservationCard`) in their feature folders. Extract a shared `PageShell`, `DateStrip`, `SlotGrid`, and `FeedbackState` when the actual screens need them; avoid making a general component for a one-off decoration.

## Character implementation

Slotty and the facility character variants are available as a scalable React Native shape component in [`mobile/src/components/Mascot.tsx`](../mobile/src/components/Mascot.tsx); [`mobile/src/components/SlottyMark.tsx`](../mobile/src/components/SlottyMark.tsx) remains available for existing Slotty-only usages. `Mascot` takes `kind`, optional `size` and optional `mood` (`happy | sleepy | anxious | thinking`). Keep face details proportional to the requested size; use its accessibility label for meaning-bearing instances and mark purely decorative instances inaccessible at the call site. Avoid embedding the full character-sheet SVG or any full-screen reference SVG in a screen.

The implemented component follows this contract rather than drawing each character at a fixed pixel size:

```tsx
type MascotKind = 'slotty' | 'sunny' | 'rainy' | 'courty' | 'bookie' | 'parky';
type MascotProps = { kind: MascotKind; size?: number; mood?: SlottyMood };
```

It uses a shared rounded body/face primitive and a small color/decoration map. Each variant has a body fill and at most one identifying detail (raindrop, court stripe, book spine or leaf). For larger editorial artwork, export each mascot as a standalone transparent SVG, not an artboard crop, and keep its canvas tightly framed.

## Tokens and responsive behavior

Continue using `mobile/src/theme/colors.ts`, `spacing.ts`, `radius.ts`, and `typography.ts` as token sources. Use Lato Regular/Bold per `docs/design-system.md`. Prefer `useWindowDimensions()` only where layout actually changes (such as slot columns); use flex, wrapping and scroll views for the rest. Keep copy, icon labels and validation text in native components so localization and accessibility remain possible.

## API constraints retained

The UI should only imply capabilities present in the backend contract. Capacity booking, calendar, multi-slot, quota, and participant counts are supported on the current citizen booking path. QR/check-in, payment, role workflows, profile statistics, completed/no-show handling, and notification management remain unavailable; do not present their reference visuals as live behavior.
