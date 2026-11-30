"""Main navigation as plain data (no Django imports, so it is easy to test).

The context processor decides which entries a person may see; this module only orders them,
marks the one for the current page and caps badge counts.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class NavItem:
    label: str
    url: str
    badge: int = 0
    active: bool = False

    @property
    def badge_text(self) -> str:
        return "" if self.badge <= 0 else ("99+" if self.badge > 99 else str(self.badge))


def is_active(item_url: str, path: str, *, exact: bool = False) -> bool:
    """A link is active on its own page and below it (``/payroll/`` covers ``/payroll/2026/9/``)."""
    if not item_url or not path:
        return False
    if exact or item_url == "/":
        return path == item_url
    return path == item_url or path.startswith(item_url if item_url.endswith("/") else item_url + "/")


def build_nav(entries, path: str) -> list[NavItem]:
    """``entries``: (label, url, badge) tuples in display order. Only the most specific match is
    active, so ``/leave/`` and ``/leave/approvals/`` are never both highlighted."""
    entries = list(entries)
    matches = [i for i, (_, url, *_r) in enumerate(entries) if is_active(url, path, exact=(url == "/"))]
    best = max(matches, key=lambda i: len(entries[i][1])) if matches else None
    items = []
    for i, entry in enumerate(entries):
        label, url = entry[0], entry[1]
        badge = entry[2] if len(entry) > 2 else 0
        items.append(NavItem(label, url, int(badge or 0), i == best))
    return items
