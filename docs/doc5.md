# Chapter 5: Benchmark against Wolpert, Audio Transformer Design Manual (2004)

Source: Internet Archive OCR text (wolpert-audio-xfmr-design-manual-1). Some OCR values are garbled; the response plots are not in the text. Examples rebuilt in the engine with AWG → mm, scrapless EI from the lamination size, 29M6 ≈ "GO in EI" preset, winding length → end margin, turns/layer matched via the looseness factor. Script: wolpert.js (cloud workspace). Engine leakage figures below include the Rogowski winding-end factor (K ≈ 0.87 for these builds) unless marked.

## Results
| Quantity | Wolpert | Engine | Diff |
|---|---|---|---|
| Ex 2 (100 W UL PP, 1250 Ω, EI-1¾ sq): flux turns at 17 kG, 20 Hz | ≈1290 (OCR "290"), 1300 used | 1288 | 0 % |
| Ex 2 primary DCR | 54.13 Ω | 54.53 Ω | +0.7 % |
| Ex 2 16 Ω secondary (5 parallel sections) | 0.323 Ω | 0.328 Ω | +1.4 % |
| Ex 2 16 Ω output voltage, 157 T | 39.9 V | 40.07 V | +0.4 % |
| Ex 2 leakage | 3.93 mH (formula, S = 4) | 1.43 mH (energy, 8 interfaces, ×K) | interleave counting |
| Ex 2 fill | 86.5 % | 97.6 % | secondary layer packing / tube unknown |
| Ex 3 (70.7 V line, EI-1¼ × 1½"): turns 32 W at 15 kG, 30 Hz | 318 | 317.7 | 0 % |
| Ex 3 inner primary 318 T DCR | 6.628 Ω | 6.634 Ω | +0.1 % |
| Ex 3 outer primary 318 T DCR | 9.229 Ω | 9.503 Ω | +3 % |
| Ex 3 secondary 104 T DCR | 0.2539 Ω | 0.2596 Ω | +2 % |
| Ex 3 leakage 636 T → 104 T | ≈2.35 mH | 2.21 mH (×K); 2.44 mH without | −6 % / +4 % |
| Ex 3 f_H = Zr/2πL_l, Zr 1223 Ω | 82.9 kHz | 88.1 kHz (leakage only); 76 kHz full response (C, R_ac) | +6 % / −8 % |
| Ex 1 (600:600, EI-⅜ sq, 1000:1000): primary DCR | 43.82 Ω | 43.49 Ω | −0.8 % |
| Ex 1 secondary DCR | 55.27 Ω | 54.84 Ω | −0.8 % |
| Ex 1 flux at +10 dBm, 300 Hz | 215 G | 220 G | +2 % |
| Ex 1 leakage / f_H (Zr 1200 Ω) | ≈65 kHz | 2.72 mH (K = 0.873) → 70.3 kHz leakage only, 72 kHz full | +8 % / +11 % |
| Ex 1 insertion loss | 0.82 dB calc, **0.78 dB measured** | 0.68 dB copper only; 0.87–0.93 dB full circuit (before hysteresis rework) | ±0.1 dB of measured |
| Ex 1 THD at 300 Hz, gapped | <0.03 % calc, **≈0.03 % measured** | **0.030 %** with Jiles–Atherton (was 0.003 % anhysteretic) | ✓ |
| Ex 1 THD at 300 Hz, ungapped (no DC) | — | 0.30 % | hysteresis dominates without a gap |
| Demo (600 W line, EI-2⅛): f_H unleaved / 2:1 | calc 9.6 / 26.4 kHz, **measured 11 / 30 kHz** | (geometry not given) | his formula ≈13–15 % pessimistic, matching K ≈ 0.87 |

## Criteria comparison
- LF: Wolpert sizes L_p so X_L = Z_primary at f_−3dB (L = Z/2πf). Engine uses R_src ∥ Z_aa. Identical for a high-impedance (pentode) source; Wolpert's is 2× conservative for a matched source.
- Turns: both take the larger of the inductance turns and the flux turns (Ex 3: 337 vs 314 → 318 used; Ex 2: flux binds).
- Flux: same formula. Wolpert uses up to 17 kG (M6), 8 kG (50 % Ni), 5 kG (80 % Ni) at the lowest frequency with sine power; engine defaults are lower (0.55 T SE, 1.0 T PP) and user-set.
- Rating: Wolpert distinguishes sine and music power. The engine now uses **guitar power** by default for output transformers: a clipped square wave with the rated sine's peak (flux ×π/2, rms current ×√2, output 2P, heating weighted by duty). See chapter 4.
- Permeability: constant μ_ac = 4000 (M6) vs engine's B-dependent normal curve and incremental μ under DC.
- Wire: 650–1000 CM/A for sine (800 typical ≈ 2.5 A/mm², = engine default); ≈300 CM/A for music power (≈ 6.6 A/mm²). Engine sizes wire from √duty·I_ac under the guitar rating.
- Fill: 70–86.5 % in his examples; engine limit 85 %.
- Leakage: closed form with S interleaves vs engine's MMF-energy integral per layer; agree within 4–6 % for 2:1 interleaves. Engine now has a selectable winding-end correction: Rogowski K = 1 − (1 − e^(−πh/d))·d/(πh), a fixed factor (default 0.87), or off.
- f_H: first-order Zr/2πL_l vs engine's full response including C and R_ac(f).
- Not in the engine: longitudinal balance, shielding/hum. Not in Wolpert: capacitance, Dowell R_ac, lamination eddy μ(f), nonlinear B–H under DC, hysteresis loop shape, tube-stage coupling, feedback windings.

## Hysteresis model (Jiles–Atherton, B-driven)
- M = (1−c_JA)M_irr + c_JA·M_an(H), M_an = J(H)/μ0 from the material curve; dM_irr/dH = (M_an − M_irr)/(δk_JA) when δ(M_an − M_irr) > 0, else 0 (α = 0).
- k is calibrated per material so the loop energy at B_ref = min(1 T, 0.6 J_s) equals the Steinmetz k_h·B_ref^β·ρ, then re-tuned per amplitude so the loop follows W(B̂) = k_h ρ B̂^β · B̂/(B̂ + B_R) · (B_ref + B_R)/B_ref (Rayleigh ∝ B³ below B_R; B_R = 0.1 T steels, 0.05 T nickel). The same Rayleigh factor is applied to the Steinmetz hysteresis term in the core-loss sum.
- Material fields: hyst on/off, k (0 = auto), c (0.2 steels, 0.3 nickel), B_R.
- Check: default SE guitar design, JA loop power 310 mW vs Steinmetz 312 mW (after the cached-k speed-up).

## Actions taken / open
- Fixed: the response used the turns count as the load in ohms when the load winding was specified by turns (spec "N"). Now uses Z, V/I, or Z_aa reflected through the actual ratio.
- Changed after the SPICE validation (chapter 3): winding capacitance now split by node (C_A across the primary, C_B across the load, C_AB bridging), −3 dB read from the 1 kHz level, copper inside winding feedback. Full-response f_H moved: Ex 2 163 → 178 kHz, Ex 3 74 → 76 kHz, Ex 1 71.5 → 72.4 kHz (gapped 71.2 → 73.1); f_L Ex 1 7.5 → 7.2 Hz (gapped 110 → 105 Hz).
- Done: Jiles–Atherton hysteresis (Ex 1 THD now matches measurement); Rogowski / fixed winding-end leakage correction.
- Open: Steinmetz excess-loss term may over-predict core loss at very low flux (Ex 1 full-circuit insertion loss); small-signal L_p still uses incremental μ_Δ, not the minor-loop slope; Wolpert examples not yet available as presets.
