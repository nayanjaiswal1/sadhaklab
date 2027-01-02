# Frontend gotchas

Browser and CSS traps: the mistake, then the correct pattern.

## Scrollable popover inside a dialog

Mistake: a scrollable Popover, DropdownMenu or HoverCard opened in a Dialog ignores the mouse wheel, although its CSS is right. The
dialog's scroll lock cancels wheel events outside its own content, and the popover is portalled to `body`.

Correct: wrap only the scrolling region in `<RemoveScroll allowPinchZoom>` from `react-remove-scroll`. Do not use `modal={true}`: it
traps focus and hides the anchor, which breaks an input that lives in the trigger.

Check by dispatching a wheel event in the page. Browser automation can move `scrollTop` directly and pass falsely:

```js
const ev = new WheelEvent('wheel', { deltaY: 150, bubbles: true, cancelable: true })
document.querySelector('[cmdk-list]').dispatchEvent(ev) // pass: ev.defaultPrevented === false
```

The kit's `MultiSelectDropdown` is used inside dialogs; any new searchable dropdown there needs the same check.

## Select, menu or tooltip behind an open dialog

Mistake: a hardcoded z-index. Popper content is portalled to `body`, so it is the dialog's sibling and only the number decides.

Correct: the named layers, where `z-dropdown` (450) is above `z-modal` (400) on purpose. Never `z-50` or `z-[N]`.

## Long code, slug, UUID or email spills into the next column

Mistake: adding padding or gap. Flex and grid items have `min-width: auto` and do not shrink below an unbroken token.

Correct: `min-w-0` on the item, plus `truncate` or `break-all` on the text. Scrolling with `.table-responsive` is only for a real table.

## Double padding at the top of a page

Mistake: `py-*` on `.page-container` inside `(app)/` or `platform/`. `.app-content` already pads all four sides there.

Correct: no `py-*` on it. Pages outside that shell (`(public)`, `(site)`, `org/setup`) have no such padding and set their own. No lint
rule checks this.
