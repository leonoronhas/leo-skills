# Seed the feature map

Create `verify-<app>/features/README.md` as an index, plus one file per top 3 to 5 user-facing features. Each has four sections, `Sub-features`, `How to get to it (user view)`, `Driving it` and `Gotchas`, and ends in the observable state that proves the feature works. A missing seed precondition fails the journey, with the reason in `Gotchas`; never weaken the journey to pass. A stand-in target (a container for a VM, local for remote) lists every setup step the real target will not do; those stay unverified.

