# Review

All three effects implemented. Cole asked for fainter or smaller rain during review. Reduced both its slope and reach. No outstanding implementation decisions.

Focused water, wildlife and geometry checks passed. The full local headless run was stopped to reduce contention with concurrent tests. A fixed 1200 × 630 pond view with 15 droplets and rain took 1.4 ms median with and without those effects, with one additional draw call. Full game profiles were taken under different loads and cannot isolate the cost.
