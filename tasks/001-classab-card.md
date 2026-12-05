# Task 001: push-pull class AB design card (not started; acceptance numbers to be approved)

## Goal
A card in the tube stage Analysis tab (push-pull only) with the closed forms of the ideal straight-line model,
compared with the full simulation, plus a design helper.

## Definitions (match TUBE.ideal in tube.js)
$R_L=R_{aa}/4$, $\lambda=2I_qR_L/B$, $\alpha=\hat v/B$, $0\le\alpha\le\bar\alpha=1-V_s/B$ ($V_s$: knee voltage, $I_s=(B-V_s)/R_L$).
$P_{out}=\alpha^2B^2/(2R_L)$. Per tube $D=BI_q(1-\alpha^2/2\lambda)$ for $\alpha\le\lambda$, else
$D=BI_q[\frac2\pi\sin^{-1}\frac\lambda\alpha+\frac{2}{\pi\lambda}\sqrt{\alpha^2-\lambda^2}-\frac{\alpha^2}{2\lambda}]$.
$\eta=P_{out}/(2D+P_{out})$. Class A share: signal $\lambda/\bar\alpha$, power $(\lambda/\bar\alpha)^2$. $\lambda=0$: $D=\frac{B^2}{R_L}(\alpha/\pi-\alpha^2/4)$.
Local maximum (only $\lambda\le1/\pi$): $\alpha'=\frac{\sqrt2}{\pi}\sqrt{1+\sqrt{1-(\pi\lambda)^2}}$,
$D(\alpha')=BI_q f(\lambda)$, $f=\frac{\sin^{-1}\pi\lambda}{\pi}+\frac{1+\sqrt{1-\pi^2\lambda^2}}{\pi^2\lambda}$.
$f>1$ only for $\lambda<\lambda^*=0.23065$; above that idle is the worst case. Use $\min(\alpha',\bar\alpha)$.

## Design helper
Inputs $V_s$, $I_s$, rated $W$, $\gamma$ (idle $D/W$), $\rho$ (worst-case $D/W$), with $\rho>\gamma$.
Solve $f(\lambda)=\rho/\gamma$; $B=\frac{\gamma W}{\lambda I_s}[1+\sqrt{1-2\lambda V_sI_s/(\gamma W)}]$, $I_q=\gamma W/B$, $R_{aa}=4(B-V_s)/I_s$.
Refuse with a message when $\rho\le\gamma$, the root is complex, or $\alpha'>\bar\alpha$ (then say the worst case is at full drive).
"Apply" writes B+, $I_q$, $R_{aa}$.

## Card
Plot $P_{out}$, $D$, $\eta$ against $\alpha$ (ideal solid, full simulation dashed at the same $\alpha$); marks at $\lambda$, $\alpha'$, $\bar\alpha$.
$V_s,I_s$ default: intersection of the tube's $V_{g1}=0$ curve (this connection) with $I=(B-v)/R_L$; editable.
Spanish strings, help text, manual entry in both languages.

## Acceptance (reference: tasks/001-ref.py, closed form = numerical integration)
A. B 430 V, I_q 50 mA, R_aa 6.6 k, V_s 50 V: λ 0.38372, ᾱ 0.88372.
   α=λ: P 8.250 W, D 17.375 W, η 19.19 %. α=0.6: 20.171 W, 15.865 W, 38.86 %. α=ᾱ: 43.758 W, 12.665 W, 63.34 %.
   Worst D = 21.500 W at idle. Class A share: signal 43.4 %, power 18.9 %.
B. Same with I_q 30 mA: λ 0.23023, α' 0.5853, D(α') 12.917 W (idle 12.900 W).
C. Helper V_s 50 V, I_s 0.40 A, W 25 W, γ 0.6, ρ 0.8: λ 0.16206, α' 0.6140 (0.614047; first written 0.6141 by double rounding), B 405.8 V, I_q 36.97 mA, R_aa 3558 Ω, D(α') 20.000 W.
- Card values equal TUBE.ideal within 0.1 % at five drive levels.
- New check37.py asserts A, B, C. ./ship.sh ALL GREEN; classic designs unchanged; screenshot and design pass.

## Do not touch
Engine, tube models, the existing straight-line rows, classic designs. Overdrive past ᾱ is out of scope.
