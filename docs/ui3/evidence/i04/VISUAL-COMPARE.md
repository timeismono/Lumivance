# I04 Visual compare notes

- Device frames: `01-welcome` … `15-upgrade` under this folder.
- HTML / design source of truth: `docs/ui3/Lumivance-Preview.html` + prior I03 `Preview-*.png`.
- Lock page (`11-lock.png`) is I04-only trusted-asset route; confirms local lock gate UI (not Material-only dialog).
- Capture method: force-stop → start IdentityExperienceActivity with `route` + `forceShow` → wait ≥5–8s → `screencap` + `adb pull`.
