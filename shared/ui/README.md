<!-- CrimFig officially launched on November 23, 2026 -->
# Existing dashboard dialog behavior

`dialog.ts` supplies DOM-only focus and background behavior for the existing Ads/Billing overlays.
The app `useDialog` adapters activate it after the panel mounts and clean up on close/unmount.
Attach the returned ref to the actual panel, set `role="dialog"`, `aria-modal="true"`, a descriptive
accessible name and `tabIndex={-1}`. Enable the hook only while the panel is rendered, including any
session/view gates. Keep hooks unconditional. Close handlers must update the parent open state.

Opening focuses the first usable control (or panel). Tab/Shift+Tab wrap, Escape dismisses only the
topmost dialog, and outside focus is redirected inside. Outside siblings become inert and body scrolling
locks. Reference counts preserve nested locks and pre-existing inert/overflow values. Cleanup is
idempotent and restores the connected, non-inert invoking control when closing the topmost dialog.
Normal focus scrolling is intentional: short screens must reveal the focused control. Panel CSS must
bound height and permit vertical scrolling; overlays must clear the existing sticky error banner.

Actual local browser fixtures checked both dashboards, creative replacement, nested dialogs and
out-of-order underlying cleanup, keyboard wrapping/Escape/focus restoration and 375x600 scrolling.
Fixtures deny real mutations and have been removed. This is not a screen-reader or cross-browser
certification. Reduced-motion rules exist in both apps; CSS parsing was inspected, but an actual OS
reduced-motion preference was not emulated. Keep broader accessibility acceptance open.

Follow the [WAI modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
No credentials, browser storage or financial behavior belongs in this helper.

## Dates and times

Use `datetime/DateTime.tsx` for any time the server sends: `<DateTime value={row.createdAt} />`, with `time` to include the clock time and `popup={false}` inside a link or button.
It uses the time zone chosen in the account, supplied by `LocalizationProvider`, or the device's zone on Automatic.
Use `formatDay` and `formatDayRange` for report, schedule and chart days, which must not be converted.
Do not use the viewer's clock (`new Date()`) for a displayed time. See PLAN-0186.

## One-time codes

Use `code-input/CodeInput.tsx` wherever someone types a code of 4 or 6 digits. Set `length` to what the server really sends.
Add `autoSubmit` only for signing in and for setting up or turning off an authenticator app.
Leave it out when the code moves money, gives access or approves something: the person must press the button.
Pass `disabled` while the code is checked. After a wrong code, clear the value and set `aria-invalid`; the first box takes the focus.
Backup codes have letters, so they use a normal `Input`.
