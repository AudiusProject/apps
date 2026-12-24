---
'@audius/fixed-decimal': patch
---

Fix `toLocaleString()` throwing when `maximumFractionDigits` is larger than the value's decimal places, and `round()`, `toFixed()` and `halfExpand` throwing when there are no digits to round off.
