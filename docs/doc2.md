# Chapter 2: Models implemented in the calculator

App: "Transformer Designer" artifact (single HTML page, JavaScript engine `TX.design(state)`).
Toggles: Output / Power, EI / Toroid, Single-ended / Push-pull, DC on / off, Gap auto / manual / none. Each combination keeps its own design state.

## 1. Geometry
- EI (scrapless default: window w = a/2, h = 1.5a): A_c = a·S·k_st, l_c = 2(w+h) + (π/2)a (gives 5.57a for scrapless), MLT(z) = 2(a+S) + 2πz, z = distance from the leg.
- Toroid: A_c = (OD−ID)/2·HT·k_st, l_c = π(OD−ID)/ln(OD/ID), MLT(z) = 2((OD−ID)/2 + HT) + 2πz; turns per layer shrink with the inner circumference 2π(ID/2 − z).

## 2. Material and the vacuum/material split
B = μ0 H + J(H), J = μ0 M = J_s u/(1+u^p)^(1/p), u = χ(H) μ0 H / J_s,
χ(H) = χ_m − (χ_m − χ_i) exp(−|H|/H_r).
Magnetizing MMF: N i_m = (B/μ0)(l_c + l_g/F_f) − M l_c.
Fringing: F_f = 1 + (g/√A_c) ln(2G/g), g = l_g/2 (two gaps in the path).

## 3. DC bias, incremental permeability, gap
- DC MMF: F_dc = Σ N_k I_dc,k (PP halves opposite sign; imbalance as %).
- B_dc solves F_dc = H(B) l_c + B l_g/(μ0 F_f).
- Empirical incremental permeability: μ_Δ = μ_rev + (μ_a(B_ac) − μ_i) e^(−H_dc/H_r), μ_rev = 1 + (μ_i − 1)(1 − (J_dc/J_s)²). Reduces to the amplitude permeability μ_a = B/(μ0 H) without DC.
- L = N²/(l_c/(μ0 μ_Δ A_c) + l_g/(μ0 F_f A_c)).
- Auto gap: scan l_g, keep the largest L with B_dc + B_ac ≤ B_max (Hanna-type optimum, computed rather than charted).

## 4. Leakage (energy method)
F(z) = enclosed ampere-turns from the core outward, with Σ N_k i_k = 0.
W = ½ μ0 ∫ F(z)² g(z) dz, L = 2W/i².
- EI: g = MLT(z)/h_w (H = F/h_w).
- Toroid: H = F/(2πr) around the ring, g = (1/2π)[h/r_i + h/r_o + 2 ln(r_o/r_i)], with h, r_i, r_o at build depth x.
Outputs: primary group → load, each primary half → load, primary → each auxiliary winding, all short-circuit pairs, and the (M−1)×(M−1) matrix L′_kj = μ0 ∫ F_k F_j g dx relative to the first primary.

## 5. Copper: generalized Dowell per layer
Layer with boundary MMFs F_a, F_b (in phase):
P = (R_layer,dc / n²) Δ [ (F_a² + F_b²) G1 − 4 F_a F_b G2 ],
G1 = (sinh 2Δ + sin 2Δ)/(cosh 2Δ − cos 2Δ), G2 = (sinh Δ cos Δ + cosh Δ sin Δ)/(cosh 2Δ − cos 2Δ),
Δ = (h/δ)√η, h = (√π/2) d, η = h/pitch.
Limits: Δ→0 gives R_dc I²; F_a = (m−1)NI, F_b = mNI gives classic Dowell. Includes proximity loss in idle windings. This handles any interleaving pattern.

## 6. Lamination eddy currents (frequency-dependent L_m)
1D diffusion in a sheet: μ_eff = μ tanh(Γ_e)/Γ_e, Γ_e = (1+j) d/(2δ_Fe), δ_Fe = √(2ρ/(ω μ0 μ)).
Low-frequency limit gives the classical loss π² σ d² f² B²/6 per m³.

## 7. Core loss
P [W/kg] = k_h f B^β + π² d² f² B²/(6 ρ ρ_m) + k_ex (fB)^1.5.

## 8. Capacitance
Layer pair C = ε0 ε_r A/t_eff (t_eff = insulation + enamel + 0.26 d for round wire); section of m layers 4C_l(m−1)/(3m²); interwinding C at section interfaces; referred to the primary by energy, C (ΔV/V_p)².
Two-node split for the response: layer potentials follow the primary node A, except the loaded response winding's, which follow node B after the leakage. ½Σ C(aV_A − bV_B)² → C_A = q_AA + q_AB (A to ground), C_B = q_BB + q_AB (B to ground), C_AB = −q_AB (A to B); C_A + C_B = C_sh. For output transformers C_A ≈ C_sh. An entered C_sh override keeps the split proportions.

## 9. Circuits
- OPT response (two-node nodal solve): source R_src + φR_p(f) → node A [Z_m(f) ∥ R_hyst, C_A] → L_leak (bridged by C_AB) → node B [C_B] → R′_s(f) + R′_L. φ is the share of the primary copper outside the tube's winding feedback (1 for a plain source, ≈ 0 with cathode or separate screen windings; chapter 3). −3 dB is read from the 1 kHz level; a second curve with copper at DC resistance gives f_H as a SPICE netlist with plain resistors sees it.
- THD from the magnetizing current: harmonics of i_m(t) on the anhysteretic curve × (R_src+φR_p) ∥ (R′_s+R′_L).
- PT regulation: cantilever leakage per secondary, V = √(E² − (IX)²) − IR; turns of V-specified windings are iterated until the loaded voltage matches.
- Thermal: ΔT ≈ 450 (P/A_surface[cm²])^0.826 °C.

## Known limitations / next steps
- No hysteresis loop model yet (Jiles–Atherton would replace the empirical μ_Δ).
- Parallel sections assumed to share current equally.
- Capacitance potentials assume each winding starts at its innermost layer.
- Lumped C and copper: placing C ahead of or behind the primary copper brackets f_H by ≈ 4 % for a pentode source (chapter 3).
- Rectifier loads: user enters rms current; no waveform model.
- Material presets are approximate; fit them to datasheets.
