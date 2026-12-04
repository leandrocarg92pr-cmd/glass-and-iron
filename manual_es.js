const MANUAL_HTML_ES = `
<div class="man">
<nav class="mantoc" aria-label="Contenido del manual">
  <a href="#" data-go="man-flow">1 · Flujo de trabajo</a><a href="#" data-go="man-laws">2 · Leyes de escala</a><a href="#" data-go="man-table">3 · Qué hace cada parámetro</a>
  <a href="#" data-go="man-recipes">4 · Recetas de optimización</a><a href="#" data-go="man-guitar">5 · Transformadores de salida para guitarra</a><a href="#" data-go="man-se-pp">6 · SE, PP, entrehierro y CC</a>
  <a href="#" data-go="man-hf">7 · Ancho de banda: inductancia dispersa y capacitancia</a><a href="#" data-go="man-dist">8 · Distorsión</a><a href="#" data-go="man-heat">9 · Calor, rendimiento, densidad de potencia</a><a href="#" data-go="man-checks">10 · Comprobaciones antes de bobinar</a><a href="#" data-go="man-tubes">11 · Laboratorio de válvulas, biblioteca y sesiones</a><a href="#" data-go="man-fom">12 · Figuras de mérito</a><a href="#" data-go="man-spice">13 · Modelos SPICE y validación</a><a href="#" data-go="man-refs">14 · Referencias</a>
</nav>

<h3 data-sec="man-flow">1 · Flujo de trabajo</h3>
<p>Trabaja de arriba hacia abajo; cada paso usa solo lo que quedó fijado arriba.</p>
<ol>
<li><b>Etapa de válvulas</b> (transformadores de salida): válvula, B+, corriente de reposo, carga de placa, alimentación de pantalla, bobinado de cátodo y dos deslizadores de excitación. La alimentación de pantalla puede ser una fuente fija (pentodo), una toma ultralineal en el primario (CC de pantalla desde B+), un bobinado de pantalla separado de relación k con su propia fuente V_s, o conexión en triodo; las curvas de la conexión y todos los resultados la siguen, y el botón de reconstruir agrega los bobinados de pantalla G2a/G2b al transformador. La <b>excitación máxima</b> es el punto de diseño a plena excitación: el transformador, el enlace con el transformador de alimentación y el Diagnóstico la usan. El <b>nivel de excitación</b> va de 0 a ese máximo para explorar; las tablas muestran ambas columnas. El inicio de corriente de rejilla (la excitación a la que V_g1k llega por primera vez a 0 V) se marca en el deslizador del máximo, y «Fijar el máximo en el inicio de corriente de rejilla» mantiene el máximo allí cuando el punto de operación se mueve. Con «Alimentar el transformador» marcado la etapa fija potencia, carga, CC y resistencia de fuente de forma continua; «Aplicar bobinados al transformador» reconstruye la lista de bobinados (tomas, bobinados de cátodo, corrientes) una vez.</li>
<li><b>Especificación</b> (tarjeta Especificación y material): potencia de salida, carga, impedancia de altavoz, frecuencia mínima a plena potencia f_pw, régimen (guitarra o senoidal), objetivo f_L.</li>
<li><b>Material</b>: J_s, permeabilidad, pérdidas y tu límite de flujo utilizable B_lim. El flujo de CA y el flujo pico se fijan como porcentajes de B_lim, así que cambiar de material mantiene el mismo margen.</li>
<li><b>Espiras</b>: el mayor entre la regla de flujo y la regla de f_L. Para transformadores de salida push-pull casi siempre gana la regla de flujo.</li>
<li><b>Núcleo</b>: en la sección <b>Optimización</b>, «Buscar el núcleo más liviano» o «Buscar el más pequeño» (volumen exterior), entre los materiales, tamaños y apilados marcados, diseñados como se especifica; o «Comparar núcleos y materiales» (peso o volumen frente a graves, con pérdidas, rendimiento, inductancia y DAT a bajo nivel).</li>
<li><b>Búsqueda combinada</b> (misma sección): marca los límites que el diseño debe cumplir (peso, volumen, rendimiento, aumento de temperatura, las frecuencias a −3 dB, pico de AF, pérdida de inserción, factor de amortiguamiento, inductancias, DAT; en transformadores de alimentación, regulación y corriente en vacío), fija cada uno como máximo o mínimo y elige la única magnitud que quieres hacer mínima o máxima. Un solo botón prueba material, tamaño y apilado, intercalado (órdenes de bobinado con distinto número de secciones), densidad de flujo y densidad de corriente; desmarca lo que deba quedar como está. El llenado de ventana, el flujo pico y ΔT<sub>max</sub> se exigen siempre. «Usar» aplica una fila, y se puede recuperar el diseño anterior. Si nada cumple todos los límites, se listan los diseños más cercanos con lo que le falta a cada uno, y una tabla muestra cuántos diseños cumplieron cada límite y el mejor valor visto, lo que indica qué límite relajar. Para una ventana de ancho de banda, marca las dos filas de −3 dB y ajusta sus sentidos.</li>
<li><b>Diagnóstico</b>: la tarjeta al inicio de la sección de diseño (botón en la barra de sección) califica el resultado frente a la buena práctica y señala entradas sin sentido.</li>
<li><b>Entrehierro</b> (single-ended): Auto da la mayor inductancia que mantiene B_dc + B_ac bajo el límite pico.</li>
<li><b>Hilo y construcción</b>: hilo según densidad de corriente J, capas y secciones según el orden de bobinado, entrelazado para reducir la inductancia dispersa.</li>
<li><b>Análisis</b>: respuesta en frecuencia, excursión B–H, corriente de magnetización, distorsión, rendimiento frente a nivel y frente a frecuencia, pérdidas y calor. Los deslizadores de análisis (frecuencia y nivel) son compartidos y siguen la frecuencia de diseño.</li>
</ol>

<h3 data-sec="man-laws">2 · Leyes de escala</h3>
<p>Explican casi todos los compromisos de la app. Símbolos: P potencia, f frecuencia, B̂ amplitud de flujo, J densidad de corriente, k_u llenado de ventana, A_c área de núcleo, A_w área de ventana, N espiras.</p>
<div class="eqs">
<p><b>Espiras según flujo.</b> N = k_f·√2·V / (2π f A_c B̂). k_f = 1 para senoidal, hasta π/2 para onda cuadrada (régimen de guitarra). El doble de frecuencia o de área de núcleo reduce las espiras a la mitad.</p>
<p><b>Producto de áreas.</b> A_p = A_wA_c ≈ 2k_fk_I·P / (4.44 f B̂ J k_u). El primario ocupa cerca de la mitad de la ventana. Tamaño lineal ∝ A_p^(1/4); peso ∝ A_p^(3/4).</p>
<p><b>Entonces el peso</b> ∝ (k_fk_I·P / (f B̂ J k_u))^(3/4). Ejemplos: f_pw 65 → 82 Hz ahorra 16 % de peso; B̂ +20 % ahorra 13 %; J 2,5 → 3,5 A/mm² ahorra 22 %; la régimen de guitarra de onda cuadrada (k_fk_I = 2,22) cuesta 82 % más de peso que una senoidal al mismo pico.</p>
<p><b>Densidad de potencia</b> P / peso ∝ P^(1/4)(f B̂ J k_u)^(3/4): los transformadores grandes son más eficientes en peso, igual que un flujo alto, J alta y buen llenado.</p>
<p><b>Inductancia del primario.</b> Sin entrehierro: L = μ_0μ N² A_c/l_c. Con entrehierro: L ≈ μ_0N²A_c/(l_g + l_c/μ). Con N fijada por el flujo, L ∝ μ(NA_c)²/(A_cl_c), así que un núcleo push-pull sin entrehierro da mucha más L de la que f_L necesita.</p>
<p><b>Esquina grave.</b> f_L = R_par/(2πL_p), R_par = R_src ∥ Z_aa. Menor resistencia de fuente (triodo, UL, realimentación de cátodo, realimentación negativa) baja f_L sin más espiras.</p>
<p><b>Inductancia dispersa.</b> L_l ≈ μ_0N²·MLT·(Σb/3 + Σt)/(h·m²): N² espiras, longitud media de espira MLT, alturas de bobinado b y huecos de aislamiento t, longitud de bobinado h, m interfaces primario–secundario. Entrelazar m = 2 → 4 reduce la inductancia dispersa a la cuarta parte.</p>
<p><b>Esquina aguda.</b> f_H ≈ (R_src + R′_L)/(2πL_l), y la resonancia 1/(2π√(L_lC)) con la capacitancia en paralelo C ∝ m·(área de capa)/(espesor de aislamiento). Casi toda la capacitancia de un transformador de salida la carga la alta tensión del primario, así que queda a través del primario, antes de la inductancia dispersa. Con una fuente de alta impedancia (pentodo) la esquina es entonces aproximadamente 1/(2πC·R_src ∥ R′_L).</p>
<p><b>Pérdidas.</b> Cobre P_cu = ρJ²·V_cu; núcleo P_fe = [k_hfB̂^(β) + (π²d²/6ρ)f²B̂² + k_ex(fB̂)^(1.5)]·masa. El rendimiento es máximo cuando P_cu ≈ P_fe.</p>
<p><b>Temperatura.</b> ΔT ≈ P_loss/(h_cA_surf). A J y B̂ fijos, las pérdidas crecen como tamaño³ pero la superficie como tamaño², así que ΔT ∝ tamaño: los transformadores grandes necesitan menor J.</p>
</div>

<h3 data-sec="man-table">3 · Qué hace cada parámetro</h3>
<p>Efecto de <b>subir</b> cada parámetro con todo lo demás fijo. ↑ más, ↓ menos, ≈ poco efecto. «Tamaño» es peso de núcleo y cobre; «Graves» es graves a plena potencia y f<sub>L</sub>; «Agudos» es f<sub>H</sub> y resonancia.</p>
<div class="scroll"><table class="res mant">
<tr><th>Subir…</th><th>Tamaño</th><th>Rendimiento</th><th>Graves</th><th>Agudos</th><th>Distorsión</th><th>ΔT</th><th>Notas</th></tr>
<tr><td>Potencia de salida P</td><td>↑ (P<sup>3/4</sup>)</td><td>≈</td><td>≈</td><td>↓</td><td>≈</td><td>↑</td><td>más voltios: más espiras por núcleo, más inductancia dispersa</td></tr>
<tr><td>Carga de placa Z<sub>aa</sub></td><td>↑ leve</td><td>≈</td><td>↓ (necesita más L)</td><td>≈ la inductancia dispersa ∝ Z, pero también R; la capacitancia pesa más</td><td>≈</td><td>≈</td><td>V = √(PZ): espiras ∝ √Z, corriente ∝ 1/√Z</td></tr>
<tr><td>Resistencia de fuente R<sub>fuente</sub></td><td>≈</td><td>≈</td><td>↓ (f<sub>L</sub> ↑)</td><td>↑ esquina, pero una resonancia más pronunciada</td><td>↑</td><td>≈</td><td>pentodo ≫ UL &gt; triodo / realimentación de cátodo</td></tr>
<tr><td>Frecuencia mínima de plena potencia f<sub>pw</sub></td><td>↓ (f<sup>−3/4</sup>)</td><td>↑</td><td>↓ margen de graves</td><td>↑ (menos espiras)</td><td>↑ en las notas más graves</td><td>↓</td><td>la palanca principal de tamaño en transformadores de guitarra</td></tr>
<tr><td>B<sub>ac</sub> % de B<sub>lim</sub></td><td>↓</td><td>≈ (más pérdida de núcleo, menos cobre)</td><td>↓ margen, satura antes</td><td>↑</td><td>↑ cerca de la saturación</td><td>≈</td><td>los de guitarra trabajan alto y saturan un poco a propósito</td></tr>
<tr><td>Flujo pico % de B<sub>lim</sub></td><td>↓ (SE: entrehierro menor)</td><td>≈</td><td>↑ L (SE)</td><td>≈</td><td>↑ cerca del codo</td><td>≈</td><td>margen para CC, desequilibrio y sobretensión de red</td></tr>
<tr><td>B<sub>lim</sub>, J<sub>s</sub> del material</td><td>↓</td><td>≈</td><td>↑</td><td>↑</td><td>≈</td><td>≈</td><td>GO 1,6 T &gt; M19 1,45 T &gt; 50 % Ni 1,2 T &gt; 80 % Ni 0,6 T</td></tr>
<tr><td>Permeabilidad inicial μ<sub>i</sub></td><td>≈</td><td>≈</td><td>↑ (sin entrehierro)</td><td>≈</td><td>↓ a bajo nivel</td><td>≈</td><td>pero una μ alta satura con el desequilibrio de CC</td></tr>
<tr><td>Espesor de lámina</td><td>≈</td><td>↓ (pérdida por parásitas ∝ d²)</td><td>≈</td><td>↓ (μ cae antes)</td><td>≈</td><td>↑</td><td>0,35 mm para audio; 0,1 mm para banda ancha</td></tr>
<tr><td>Profundidad de saturación</td><td>↑</td><td>↓</td><td>↓ margen</td><td>≈</td><td>—</td><td>↑</td><td>flujo ×1,31 (6 dB) … ×π/2 (cuadrada)</td></tr>
<tr><td>Tiempo a saturación plena</td><td>↑ (hilo)</td><td>↓</td><td>≈</td><td>≈</td><td>≈</td><td>↑</td><td>solo calentamiento; el flujo lo fija el pico</td></tr>
<tr><td>Objetivo de f<sub>L</sub> (más bajo)</td><td>↑ solo si manda</td><td>↓</td><td>↑</td><td>↓</td><td>↓</td><td>↑</td><td>en PP no suele mandar</td></tr>
<tr><td>Densidad de corriente J</td><td>↓ (J<sup>−3/4</sup>)</td><td>↓</td><td>≈</td><td>↑ (bobinado más delgado)</td><td>≈</td><td>↑</td><td>2,5 A/mm² continuo; 3–4 si ΔT lo permite</td></tr>
<tr><td>Límite de llenado de ventana</td><td>↓</td><td>≈</td><td>≈</td><td>≈</td><td>≈</td><td>≈</td><td>por encima del 85 % cuesta bobinar sobre carrete</td></tr>
<tr><td>Apilado S/a (más profundo, misma lámina)</td><td>≈ (más hierro, menos cobre)</td><td>↑ (menos espiras)</td><td>↑</td><td>↑ (menos espiras pesan más que la espira más larga)</td><td>≈</td><td>≈</td><td>1–2 típico; 1,25–1,5 un buen valor por defecto</td></tr>
<tr><td>Secciones de entrelazado m</td><td>↑ leve (aislamiento)</td><td>≈</td><td>≈</td><td>↑ (L<sub>l</sub> ∝ 1/m²) hasta que manda C</td><td>≈</td><td>≈</td><td>más C, más trabajo; 2–3 secciones para guitarra</td></tr>
<tr><td>Espesor de aislamiento</td><td>↑</td><td>≈</td><td>≈</td><td>↓ sube la inductancia dispersa, baja C</td><td>≈</td><td>≈</td><td>lo fija la tensión nominal</td></tr>
<tr><td>Entrehierro (SE)</td><td>≈</td><td>≈</td><td>↓ L</td><td>≈</td><td>↓ (linealiza), ↑ con L muy baja</td><td>≈</td><td>Auto: la mayor L que mantiene el pico dentro de los límites</td></tr>
<tr><td>Desequilibrio de CC (PP)</td><td>≈</td><td>≈</td><td>↓ (B<sub>dc</sub> come margen)</td><td>≈</td><td>↑ (armónicos pares)</td><td>≈</td><td>peor con núcleos de μ alta sin entrehierro</td></tr>
<tr><td>Toma UL / bobinado de cátodo</td><td>≈</td><td>≈</td><td>↑ (menor R<sub>fuente</sub>)</td><td>↑</td><td>↓</td><td>≈</td><td>los bobinados extra necesitan acoplamiento; entrelázalos</td></tr>
<tr><td>Toroide en lugar de EI</td><td>↓ (B más alto, sin entrehierro)</td><td>↑</td><td>↑</td><td>↑ (espira media corta, bobinado alrededor)</td><td>↓</td><td>≈</td><td>sin entrehierro: evitar con CC (SE)</td></tr>
</table></div>

<h3 data-sec="man-recipes">4 · Recetas de optimización</h3>
<p><b>El núcleo más liviano para el trabajo.</b></p>
<ul><li>Sube f_pw a la nota más grave que necesites a plena potencia (82 Hz en afinación estándar).</li><li>B_ac al 65–75 % de B_lim; pico al 95 %.</li><li>Profundidad de régimen 12 dB y un ciclo de trabajo realista; J 3–3,5 A/mm² si ΔT lo permite.</li><li>Acero de grano orientado; apilado 1,5–2 a; llenado 85 %.</li><li>Ejecuta «Comparar núcleos y materiales» (sección Optimización) y elige el codo de la curva.</li></ul>
<p><b>Más graves.</b></p>
<ul><li>Baja f_pw, mantén B_ac moderado y acepta el peso (∝ f^(−3/4)).</li><li>Baja la resistencia de fuente: toma UL, bobinado de cátodo, triodo.</li><li>Single-ended: más margen de pico deja que Auto cierre el entrehierro para más L.</li></ul>
<p><b>Mayor ancho de banda.</b></p>
<ul><li>Menos espiras: f_pw o B_ac más altos.</li><li>Más secciones entrelazadas (P–S–P–S–P), aislamiento fino, espira corta para el área (toroide; en una lámina dada un apilado más profundo reduce las espiras más rápido de lo que alarga cada espira).</li><li>Cuida la capacitancia: más secciones agregan C y bajan la resonancia.</li></ul>
<p><b>Menor distorsión.</b></p>
<ul><li>Más L a bajo nivel: mayor μ_i (pero cuida el desequilibrio de CC), menor resistencia de fuente.</li><li>Menor B_ac a la frecuencia más baja; un pequeño entrehierro lineariza los núcleos single-ended.</li><li>Revisa las columnas de DAT a 0,1 W y 1 W en la comparación.</li></ul>
<p><b>Mayor rendimiento.</b></p>
<ul><li>Menor J (pérdida de cobre ∝ J²) y un núcleo más grande; equilibra pérdidas de cobre y de núcleo.</li><li>Láminas finas y menor B_ac reducen la pérdida de núcleo.</li></ul>
<p><b>Mayor densidad de potencia.</b></p>
<ul><li>B_ac alto, J alta, buen llenado y un toroide; la temperatura pasa a ser el límite, así que cuida ΔT.</li></ul>
<p><b>Menor costo.</b></p>
<ul><li>EI no orientado o GO con láminas estándar, pocas secciones, sin hilo exótico.</li><li>Apilados más profundos son más baratos que láminas más grandes para la misma área.</li></ul>

<h3 data-sec="man-guitar">5 · Transformadores de salida para guitarra</h3>
<ul>
<li><b>Régimen.</b> Salida recortada: el flujo por semiciclo crece por k_f (1,31 a 6 dB, 1,44 a 12 dB, π/2 para onda cuadrada) y la salida por k_I² (1,56P … 2P). Los que tocan rítmica a plena saturación por largos tramos necesitan el límite de onda cuadrada y 100 % de ciclo; punteos y limpios pueden usar 6–12 dB y menos ciclo.</li>
<li><b>Graves.</b> Afinación estándar E2 = 82 Hz, drop D 73 Hz, drop C 65 Hz, 7 cuerdas B 62 Hz, bajo VI E1 41 Hz. Plena potencia por debajo de la nota más grave es peso desperdiciado.</li>
<li><b>La saturación como tono.</b> Los transformadores de guitarra clásicos trabajan con flujo alto y saturan un poco en las notas graves a plena saturación, lo que comprime y suaviza los graves. Un B_ac % «demasiado alto» para alta fidelidad puede ser intencional aquí.</li>
<li><b>Referencia.</b> Un transformador de EL34 de 50 W clásico es EI-96 (3¾") con apilado ≈39 mm y carga placa a placa ≈3,6 kΩ: unos 2 kg.</li>
<li><b>f_L.</b> Rara vez importa: las espiras que el flujo necesita ya dan decenas a centenas de henrios.</li>
</ul>

<h3 data-sec="man-se-pp">6 · Single-ended, push-pull, entrehierro y CC</h3>
<ul>
<li><b>Single-ended.</b> Toda la CC fluye en un sentido, así que el núcleo necesita entrehierro: B_dc = μ_0NI_dc/(l_g + l_c/μ). El entrehierro fija L, y la μ del material casi no importa; deciden J_s y B_lim. Espera cerca del doble de núcleo que un push-pull de la misma potencia.</li>
<li><b>Push-pull.</b> La CC se cancela, salvo el desequilibrio (5 % por defecto). Los núcleos sin entrehierro dan mucha L, pero las aleaciones de alta μ saturan con unos pocos miliamperios de desequilibrio, más aún con más espiras.</li>
<li><b>Modos de entrehierro.</b> Auto barre el entrehierro para la mayor L con el flujo pico bajo el límite; Manual toma tu entrehierro; Ninguno significa sin entrehierro ni residual.</li>
</ul>

<h3 data-sec="man-hf">7 · Ancho de banda: inductancia dispersa y capacitancia</h3>
<ul>
<li>Inductancia dispersa ∝ N²: todo lo que reduzca espiras (f_pw más alta, B_ac más alto, A_c mayor) ayuda.</li>
<li>El entrelazado divide la inductancia dispersa por m² pero agrega una capacitancia por interface; la tarjeta de respuesta muestra ambas.</li>
<li>La corrección de extremo de bobinado (Rogowski) baja la inductancia dispersa calculada 5–15 % en bobinados cortos y gruesos, acorde con las mediciones.</li>
<li>Las fuentes de pentodo (R_src alta) suben f_H pero hacen que la resonancia tenga pico; triodo y UL la amortiguan.</li>
</ul>

<h3 data-sec="man-dist">8 · Distorsión</h3>
<ul>
<li>La corriente de magnetización es no lineal; sus armónicos fluyen por R_src ∥ R_load. DAT ≈ R_par·|i_arm|/V, así que sube a baja frecuencia (i ∝ 1/f) y con la resistencia de fuente.</li>
<li>A muy bajo flujo dominan el pie plano de la curva (μ inicial) y el lazo de Rayleigh, así que la DAT a 0,1 W puede ser mayor que a 1 W. Los materiales de μ_i alta ayudan allí.</li>
<li>Cerca de la saturación la DAT sube abruptamente: es el límite de flujo haciendo su trabajo.</li>
<li>Un entrehierro hace el núcleo más lineal pero baja L, así que la corriente de magnetización sube.</li>
</ul>

<h3 data-sec="man-heat">9 · Calor, rendimiento, densidad de potencia</h3>
<ul>
<li>ΔT viene de todas las pérdidas sobre la superficie exterior. Los núcleos más grandes corren más calientes a igual J; baja J con el tamaño.</li>
<li>Calentamiento de la régimen de guitarra = tiempo a plena saturación × pérdidas a plena saturación + pérdida de cobre de CC.</li>
<li>La pérdida de inserción es cobre (R_p + R_s) contra la carga; el factor de amortiguamiento es la carga sobre la resistencia de salida.</li>
</ul>

<h3 data-sec="man-checks">10 · Comprobaciones antes de bobinar</h3>
<ul>
<li>Llenado bajo el límite con hilo y aislamiento reales (el dibujo de la ventana está a escala).</li>
<li>Flujo pico bajo el límite a la frecuencia mínima de plena potencia, incluyendo CC y desequilibrio.</li>
<li>ΔT bajo el límite para el ciclo de trabajo nominal.</li>
<li>f_H y el pico de resonancia con la resistencia de fuente real; inductancia dispersa con la corrección de extremo.</li>
<li>Aislamiento nominal para B+ más la excursión inductiva (unos 2–3 × B+ en una semiprimaria push-pull).</li>
</ul>
<p>La tarjeta <b>Diagnóstico</b> (botón en la barra de sección) ejecuta estas comprobaciones en cada cambio. Pasa el cursor (o tabula) sobre una fila para ver qué la impulsa, cómo arreglarla y de qué parámetros depende. </p>
<p>Cada comprobación recibe uno de cinco códigos. <b>Azul</b>: bien, con margen de sobra. <b>Verde</b>: bien, cerca del límite. <b>Amarillo</b>: aceptable pero por debajo de la especificación. <b>Rojo</b>: muy por debajo de la especificación. <b>Negro</b>: peligro, se supera un máximo absoluto (potencia, tensión, corriente o temperatura) y la pieza puede fallar de forma catastrófica. Solo las comprobaciones con un máximo absoluto pueden llegar a negro. Un sexto código, <b>Arcoíris</b>, marca una lectura sin sentido: una entrada que no puede ser física, un valor que no es un número o un resultado fuera de la física (rendimiento mayor al 100 %, inductancia negativa); está por encima del negro, porque mientras exista ningún otro número es confiable. Umbrales usados:</p>
<div class="scroll"><table class="res mant">
<tr><th>Comprobación</th><th>Azul</th><th>Verde</th><th>Amarillo</th><th>Rojo</th><th>Negro</th></tr>
<tr><td>Aumento de temperatura</td><td>≤ 30 °C</td><td>≤ 40 °C (y tu límite)</td><td>≤ 55 °C</td><td>≤ 65 °C</td><td>&gt; 65 °C (aislamiento clase A, 40 °C de ambiente)</td></tr>
<tr><td>Rendimiento a plena potencia (≥ 20 W; bandas menores a menor potencia)</td><td>≥ 93 %</td><td>≥ 90 %</td><td>≥ 85 %</td><td>por debajo</td><td>—</td></tr>
<tr><td>Pérdida de inserción (salida)</td><td>≤ 0,3 dB</td><td>≤ 0,5 dB</td><td>≤ 1 dB</td><td>&gt; 1 dB</td><td>—</td></tr>
<tr><td>Densidad de corriente</td><td>≤ 2,5 A/mm²</td><td>≤ 3 A/mm²</td><td>≤ 4,5 A/mm²</td><td>≤ 8 A/mm²</td><td>&gt; 8 A/mm²</td></tr>
<tr><td>Llenado de ventana (altura EI / ancho)</td><td>≤ 75 %</td><td>≤ 85 %</td><td>≤ 95 %</td><td>&gt; 95 % (&gt; 100 % no entra)</td><td>—</td></tr>
<tr><td>Tensión entre capas</td><td>≤ 3 kV/mm</td><td>≤ 5 kV/mm</td><td>≤ 8 kV/mm</td><td>≤ 12 kV/mm</td><td>&gt; 12 kV/mm</td></tr>
<tr><td>Flujo pico</td><td>≤ 0,9 × tu límite</td><td>≤ tu límite</td><td>≤ 1,1 × tu límite</td><td>≤ 0,97 J<sub>s</sub></td><td>&gt; 0,97 J<sub>s</sub> (saturación)</td></tr>
<tr><td>Magnetización ÷ corriente de carga en f<sub>pw</sub></td><td>≤ 15 %</td><td>≤ 30 %</td><td>≤ 45 %</td><td>&gt; 45 %</td><td>—</td></tr>
<tr><td>−3 dB bajo</td><td>≤ 0,35 f<sub>pw</sub></td><td>≤ ½ f<sub>pw</sub></td><td>≤ f<sub>pw</sub></td><td>&gt; f<sub>pw</sub></td><td>—</td></tr>
<tr><td>−3 dB alto</td><td>≥ 30 kHz</td><td>≥ 20 kHz</td><td>≥ 10 kHz (basta para guitarra)</td><td>&lt; 10 kHz</td><td>—</td></tr>
<tr><td>Pico de resonancia de AF</td><td>≤ 0,5 dB</td><td>≤ 1 dB</td><td>≤ 3 dB</td><td>&gt; 3 dB</td><td>—</td></tr>
<tr><td>R<sub>ca</sub>/R<sub>cc</sub> a 20 kHz</td><td>≤ 1,2</td><td>≤ 1,5</td><td>≤ 3</td><td>&gt; 3</td><td>—</td></tr>
<tr><td>Disipación de placa, pantalla, preamplificador y excitador</td><td>≤ 60 % del valor nominal</td><td>≤ 70 %</td><td>≤ 85 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Tensión de placa y pantalla</td><td>≤ 70 % del máximo</td><td>≤ 85 %</td><td>≤ 95 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Disipación de R<sub>k</sub> o del zener</td><td>≤ 40 % del valor nominal</td><td>≤ 50 %</td><td>≤ 75 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Margen del preamplificador y del excitador</td><td>≥ 6 dB</td><td>≥ 3 dB</td><td>≥ 0 dB</td><td>&lt; 0 dB (recorta)</td><td>—</td></tr>
<tr><td>Tensión filamento–cátodo del preamplificador y del excitador</td><td>≤ 60 % del máximo</td><td>≤ 80 %</td><td>≤ 95 %</td><td>≤ 100 %</td><td>&gt; 100 %</td></tr>
<tr><td>Red: corriente en vacío, regulación</td><td>≤ 5 %, ≤ 6 %</td><td>≤ 10 %, ≤ 10 %</td><td>≤ 18 %, ≤ 15 %</td><td>por encima</td><td>—</td></tr>
<tr><td>Red: flujo pico con red +10 %</td><td>≤ 0,85 J<sub>s</sub></td><td>≤ 0,92 J<sub>s</sub></td><td>≤ 0,95 J<sub>s</sub></td><td>≤ J<sub>s</sub></td><td>&gt; J<sub>s</sub></td></tr>
</table></div>
<p>También marca como falla las entradas que no pueden ser físicas (B<sub>lim</sub> por encima de J<sub>s</sub>, límite de CA por encima del límite pico, DI ≥ DE, aislamiento negativo, una pared de carrete que llena la ventana, single-ended con CC y sin entrehierro) y repite cada aviso de cálculo, como cobre que no entra en la ventana.</p>
<p>También rechaza entradas que no pueden ser físicas (B_lim por encima de J_s, límite de CA por encima del pico, ID ≥ OD, aislamiento negativo, una pared de carrete que llena la ventana, CC monofásica sin entrehierro) y repite toda advertencia de cálculo, como cobre que no entra en la ventana.</p>

<h3 data-sec="man-tubes">11 · Laboratorio de válvulas, biblioteca y sesiones</h3>
<p><b>Pestañas de la etapa de válvulas</b>, en el orden en que se toman las decisiones: <b>Conexión</b> (topología, válvula y modelo, alimentación de pantalla, toma UL y bobinado de cátodo, polarización, red de entrada, con el esquema al lado), <b>Recta de carga y punto de reposo</b> (B+, corriente de reposo, carga, excitación, alimentación del transformador), <b>Preamplificador</b>, <b>Excitador</b> y <b>Ganancia de tensión</b>, <b>Laboratorio de interpolación</b> y <b>Biblioteca de válvulas</b> (para traer o reajustar una válvula y volver a Conexión), y <b>Análisis</b> al final (potencia, distorsión, disipación, polarización y red de entrada, valores de pequeña señal).</p>
<p><b>Polarización.</b> La polarización fija lleva cada rejilla a una fuente negativa. La polarización por cátodo pone R<sub>k</sub> (desacoplada con C<sub>k</sub>) bajo el cátodo: las rejillas vuelven a masa, V<sub>g1k</sub> = −V<sub>k</sub> y placas y pantallas ven B+ − V<sub>k</sub>, por eso la recta de carga se dibuja en tensión placa-cátodo (también cuando un bobinado de cátodo mueve el cátodo, para que las curvas de hoja de datos, el límite V<sub>g1k</sub> = 0 y el lugar compartan un eje). En push-pull el elemento de polarización (fuente, R<sub>k</sub> ∥ C<sub>k</sub> o zener) es compartido o separado para cada válvula. Un zener en el cátodo mantiene V<sub>k</sub> fija (su resistencia dinámica r<sub>z</sub> y un capacitor opcional fijan su impedancia de pequeña señal). Deja R<sub>k</sub> o V<sub>z</sub> vacíos para que la corriente de reposo sea la decisión y la pieza la siga; escribe un valor para que la pieza sea la decisión y la corriente la siga. Con excitación, el capacitor de desacople mantiene V<sub>k</sub> en R<sub>k</sub> × la corriente media de cátodo, que sube en clase AB: la polarización se corre hacia más negativo y la salida cae (la app lo itera en cada nivel de excitación). Un zener no se corre.</p>
<p><b>Valores máximos en los gráficos.</b> Los gráficos de recta de carga de salida, excitador y preamplificador dibujan la tensión máxima de placa como una línea vertical y la corriente máxima de cátodo como líneas horizontales (continua: media en CC; a trazos: pico). Los máximos de tensión de placa y de corriente continua limitan valores medios, así que el recorrido instantáneo puede cruzarlos dentro de un ciclo; la tabla bajo el gráfico da la corriente de cátodo media y de pico (placa más pantalla) para comparar, mientras que la línea horizontal de un gráfico de pentodo no incluye la corriente de pantalla. Los valores vienen de TDSL y de hojas de datos, se editan en <b>Modelo y valores nominales</b> y quedan vacíos cuando no hay dato: la mayoría de las válvulas no publica un valor de pico.</p>
<p><b>Red de entrada y respuesta.</b> Resistencia de salida del excitador → acople C<sub>c</sub> → resistencia de rejilla R<sub>g</sub> → resistor de rejilla en serie R<sub>gs</sub> → la rejilla, cargada por C<sub>in</sub> + C<sub>ga</sub>(1 + |A|) (Miller). C<sub>in</sub>, C<sub>ga</sub> y R<sub>g</sub> máx vacíos toman valores típicos de hoja de datos para las válvulas incorporadas. El elemento de cátodo suma (1 + μ)Z<sub>k</sub> a la fuente que ve el transformador por debajo de la esquina de desacople (single-ended, o uno por válvula en push-pull; un cátodo push-pull compartido no lleva señal diferencial). La tarjeta de respuesta muestra el transformador, la etapa de válvulas o ambos combinados: cuando la etapa alimenta el transformador la combinación está acoplada (el transformador excitado a través de esa impedancia de fuente) y luego se multiplica por la red de entrada.</p>

<p><b>Excitador y ganancia de tensión.</b> La pestaña <b>Excitador</b> (después de la recta de carga, antes del laboratorio y la biblioteca) elige la etapa que alimenta las rejillas de salida. Sus salidas deben coincidir con lo que toma la etapa de salida: una etapa single-ended toma una señal de rejilla (cátodo común), una push-pull toma dos señales en contrafase (par diferencial o cathodyne). Las opciones que no encajan, o que llegan más adelante (cátodo común a un transformador interetapa con secundario dividido, parafase flotante), aparecen pero deshabilitadas. El acoplamiento es capacitivo por ahora; el acoplamiento en CC y por transformador ya tienen lugar en el mismo esquema. Cada salida está cargada por la resistencia de rejilla R<sub>g</sub> de la etapa de salida; la resistencia de salida del excitador pasa a ser la resistencia de fuente de la red de entrada de la etapa de salida. La app resuelve el punto de operación de CC de cada triodo, la ganancia de pequeña señal a cada salida, las resistencias de salida y el balance, la mayor salida limpia (la entrada a la que un triodo toma corriente de rejilla o se corta, verificada en los dos picos) y la distorsión a la excitación que necesita la etapa de salida en su máximo. La pestaña <b>Ganancia de tensión</b> muestra la cadena desde la entrada al altavoz a plena potencia, con la ganancia de cada etapa, y compara la sensibilidad de entrada con tu objetivo: la ganancia sobrante queda disponible como realimentación global (factor 10<sup>dB/20</sup>); la que falta pide una etapa preamplificadora o un excitador de μ mayor.</p>
<p><b>Preamplificador.</b> La pestaña <b>Preamplificador</b> agrega un triodo opcional en cátodo común antes del excitador (12AX7, 12AT7 o un triodo de la biblioteca), polarizado por cátodo con R<sub>k</sub>, con o sin capacitor de desacople C<sub>k</sub>, con carga de placa R<sub>a</sub> y un capacitor de acoplamiento C<sub>c</sub> hacia la rejilla del excitador y su resistencia R<sub>g</sub>. Necesita la etapa excitadora. La carga que alimenta es la resistencia de entrada del excitador: la propia R<sub>g</sub> en un excitador en cátodo común, y R<sub>g</sub>/(1 − k) en un par diferencial o un cathodyne, cuya resistencia de rejilla vuelve a un punto que sigue a la entrada en la fracción k (bootstrap). La esquina de acoplamiento es 1/(2πC<sub>c</sub>(R<sub>out</sub> + R<sub>in</sub>)), y la resistencia de salida del preamplificador en paralelo con esa carga pasa a ser la resistencia de fuente que excita la capacitancia Miller del excitador. La app da el punto de operación, la ganancia, la mayor salida y entrada limpias, la distorsión al nivel que necesita el excitador y la disipación de placa, y la etapa entra en la cadena de ganancia de tensión y en la respuesta de las etapas de válvulas. La distorsión se calcula etapa por etapa, cada una sobre una carga resistiva; en el circuito real los segundos armónicos de dos etapas pueden cancelarse en parte, así que la suma no predice la cadena completa. La ganancia sobrante que no uses en realimentación la absorbe un control de volumen, que no está modelado.</p>
<p><b>Laboratorio de interpolación</b> (etapa de válvulas, segunda pestaña). Carga una gráfica de hoja de datos, calíbrala con dos puntos de rejilla conocidos, agrega una familia de trazas y arrastra sus puntos sobre las curvas. Luego elige una familia de modelo y ajusta, o pulsa <b>Comparar todos los modelos</b> para ajustar cada familia a los mismos puntos y ver los errores RMS y de peor punto lado a lado.</p>
<div class="scroll"><table class="res mant">
<tr><th>Familia</th><th>Ley</th><th>Úsala cuando</th></tr>
<tr><td>Koren</td><td>física: I<sub>p</sub> a partir de E<sub>1</sub> = (v<sub>p</sub>/k<sub>P</sub>) ln(1 + e<sup>k<sub>P</sub>(1/μ + v<sub>g1</sub>/√(k<sub>VB</sub> + v²))</sup>), I = 2E<sub>1</sub><sup>x</sup>/k<sub>G1</sub> (pentodos: la pantalla fija E<sub>1</sub>, con un codo arcotangente en v<sub>p</sub>)</td><td>Por defecto: 5–6 parámetros, suave, y extrapola con sentido donde la recta de carga sale de tus trazas.</td></tr>
<tr><td>Ley de potencia</td><td>I = K (v<sub>g1</sub> + v<sub>x</sub>/μ + V<sub>0</sub>)<sup>x</sup>, pentodos × (1 − e<sup>−v<sub>p</sub>/V<sub>k</sub></sup>)(1 + λ v<sub>p</sub>)</td><td>Una ley rápida de 4–6 parámetros; menos precisa cerca del corte y en el codo.</td></tr>
<tr><td>Superficie polinómica (grado 2–4)</td><td>mínimos cuadrados de I<sup>2/3</sup> en la tensión de control y v<sub>p</sub> (√v<sub>p</sub> en pentodos), reponderados al error de corriente</td><td>Precisa dentro del área trazada. Puede curvarse mal fuera de ella: traza todo lo que visita la recta de carga, hasta el codo y el corte.</td></tr>
<tr><td>Tabla interpolada</td><td>cúbica monótona a lo largo de cada traza de placa y entre las tensiones de rejilla</td><td>Exacta en tus datos y nada más allá. Necesita trazas de curvas de placa a una tensión de pantalla; otras tensiones de pantalla la desplazan según μ<sub>s</sub>.</td></tr>
</table></div>
<p>Más parámetros siempre bajan el error en los puntos; lo que importa es la curva entre ellos y más allá. Un modelo ajustado pasa a la etapa con <b>Usar el modelo ajustado</b>, conservando los valores nominales de placa y pantalla y el filamento de la válvula en uso.</p>
<p><b>Biblioteca de válvulas</b> (tercera pestaña). Guarda la válvula actual, o cualquier modelo ajustado del laboratorio, con nombre y notas. Una válvula guardada aparece en el selector bajo <i>Tu biblioteca</i>; las ajustadas en el laboratorio conservan sus trazas e imagen calibrada, así que <b>Abrir en el laboratorio</b> las trae de vuelta. En la app de escritorio con acceso completo, cada válvula es un archivo <code>nombre.tube.json</code> en la carpeta de la biblioteca; eliminar lo manda a la Papelera. En un navegador la biblioteca se guarda en ese navegador, y Exportar / Importar mueven las válvulas como archivos.</p>
<p><b>Sesiones</b> (Notas y archivos). Un archivo de sesión <code>nombre.txsession.json</code> contiene cada diseño (todos los casos de salida y de alimentación), la topología del amplificador, tus ajustes y las imágenes de gráficas. En la app de escritorio se escribe en la carpeta de sesiones y se lista allí para reabrir; en un navegador se descarga y se reabre con <b>Abrir archivo de sesión</b>. Ambas carpetas se fijan en Ajustes → Archivos y carpetas.</p>

<h3 data-sec="man-fom">12 · Figuras de mérito</h3>
<p>Una figura de mérito es una razón que ordena diseños de forma justa según tamaño, potencia o fuente. La tarjeta <b>Figuras de mérito</b> las muestra para el diseño actual; la comparación de núcleos agrega potencia específica y L<sub>p</sub>/L<sub>l</sub> como columnas. Pulsa cualquier encabezado de tabla para ordenar por esa columna (de nuevo para invertir, una tercera vez para restaurar el orden).</p>
<div class="scroll"><table class="res mant">
<tr><th>Figura</th><th>Definición</th><th>Por qué es una comparación justa</th></tr>
<tr><td>Potencia específica</td><td>ρ<sub>m</sub> = P / (m<sub>Fe</sub> + m<sub>Cu</sub>)</td><td>De A<sub>p</sub> ∝ k<sub>f</sub>k<sub>I</sub>P/(f B̂ J k<sub>u</sub>) y m ∝ A<sub>p</sub><sup>3/4</sup>: ρ<sub>m</sub> ∝ P<sup>1/4</sup>(f B̂ J k<sub>u</sub>)<sup>3/4</sup>. Compara a potencias similares, u observa cómo la mueve un cambio.</td></tr>
<tr><td>Potencia volumétrica</td><td>ρ<sub>V</sub> = P / V<sub>box</sub></td><td>Escala igual que ρ<sub>m</sub>; para espacio en el chasis en lugar de peso.</td></tr>
<tr><td>Utilización de flujo, de ventana y térmica</td><td>B̂<sub>pk</sub>/B<sub>lim</sub>, altura/(k<sub>fill</sub>w), ΔT/ΔT<sub>max</sub></td><td>Cada una vale 100 % cuando ese recurso se agota. Un diseño tiene tamaño óptimo cuando la que manda está cerca del 100 %; una baja indica qué está sobredimensionado.</td></tr>
<tr><td>Balance de pérdidas</td><td>P<sub>Cu</sub>/P<sub>Fe</sub></td><td>Con P<sub>Cu</sub> ∝ N² y P<sub>Fe</sub> ∝ B̂<sup>β</sup> ∝ N<sup>−β</sup>, la pérdida total es mínima donde βP<sub>Fe</sub> = 2P<sub>Cu</sub>, cerca de pérdidas iguales. Los transformadores de salida van cargados de cobre porque sus espiras las fija el flujo, no la pérdida.</td></tr>
<tr><td>Densidad de pérdida superficial</td><td>q = P<sub>loss</sub>/A<sub>surf</sub></td><td>ΔT = q/h<sub>c</sub>: q compara la carga térmica sin fiarse del coeficiente de transferencia de calor h<sub>c</sub>.</td></tr>
<tr><td>Relación de inductancias</td><td>M<sub>L</sub> = L<sub>p</sub>/L<sub>l</sub></td><td>f<sub>L</sub> = R<sub>s</sub>R′<sub>L</sub>/((R<sub>s</sub>+R′<sub>L</sub>)2πL<sub>p</sub>), f<sub>H</sub> = (R<sub>s</sub>+R′<sub>L</sub>)/(2πL<sub>l</sub>), así que f<sub>H</sub>/f<sub>L</sub> = M<sub>L</sub>(R<sub>s</sub>+R′<sub>L</sub>)²/(R<sub>s</sub>R′<sub>L</sub>): la parte del ancho de banda que aporta el transformador, sea cual sea la válvula que lo excita.</td></tr>
<tr><td>Margen de resonancia</td><td>f<sub>r</sub>/20 kHz, f<sub>r</sub> = 1/(2π√(L<sub>l</sub>C<sub>sh</sub>))</td><td>L<sub>l</sub>C<sub>sh</sub> depende solo de la geometría del bobinado; acota el extremo superior útil y la oscilación amortiguada.</td></tr>
<tr><td>Relación de magnetización</td><td>I<sub>m,rms</sub>/I<sub>L</sub> en f<sub>pw</sub></td><td>La corriente no lineal que el núcleo suma a la recta de carga en la nota de plena potencia más grave.</td></tr>
<tr><td>DAT a bajo nivel, factor de amortiguamiento</td><td>DAT a 0,1 W y 1 W; FA = R<sub>L</sub>/Z<sub>out</sub></td><td>Permeabilidad inicial y lazo de Rayleigh a bajo nivel; resistencia del cobre vista desde el altavoz.</td></tr>
<tr><td>Regulación, corriente en vacío, margen de red (transformadores de alimentación)</td><td>(V<sub>0</sub>−V<sub>FL</sub>)/V<sub>FL</sub>, I<sub>0</sub>/I<sub>p,FL</sub>, J<sub>s</sub>/(1,1B̂<sub>pk</sub>)</td><td>Rigidez de la fuente, pérdidas en vacío y campo de zumbido, y margen a saturación con red al +10 %.</td></tr>
</table></div>

<h3 data-sec="man-spice">13 · Modelos SPICE y validación</h3>
<p><b>Familias de modelos de válvula.</b> El selector de la etapa ofrece el modelo propio de la válvula más Koren, Ayumi, Child–Langmuir y Lineal. Elegir una familia con la que la válvula no fue dada la reajusta a las curvas propias de la válvula sobre el rango de tensión y corriente de la gráfica (se muestra la diferencia RMS), para ver cuánto depende un resultado del modelo. El Laboratorio de interpolación ajusta las mismas familias a puntos digitalizados de hoja de datos.</p>
<div class="scroll"><table class="res mant">
<tr><th>Familia</th><th>Ley</th></tr>
<tr><td>Koren <sup class="cite">[1]</sup></td><td>I<sub>p</sub> = 2E<sub>1</sub><sup>x</sup>/k<sub>G1</sub>, E<sub>1</sub> = (v<sub>x</sub>/k<sub>P</sub>) ln(1 + e<sup>k<sub>P</sub>(1/μ + v<sub>g</sub>/v<sub>x</sub>)</sup>); pentodos × arctan(v<sub>p</sub>/k<sub>VB</sub>), pantalla (v<sub>g</sub> + v<sub>g2</sub>/μ)<sup>x</sup>/k<sub>G2</sub></td></tr>
<tr><td>Ayumi (v3) <sup class="cite">[2]</sup></td><td>por encima de la rejilla desplazada G = v<sub>g</sub> + G<sub>0</sub> ≥ 0: C (G + v<sub>x</sub>/μ)<sup>3/2</sup>; por debajo, una potencia de corte remoto K<sub>2</sub>(a<sub>1</sub>v<sub>x</sub>)<sup>b<sub>1</sub></sup>(a<sub>2</sub>(G + v<sub>x</sub>/μ<sub>2</sub>))<sup>1.5−b<sub>1</sub></sup>, continua en G = 0; limitada por la recta de diodo K<sub>d</sub>v<sub>p</sub><sup>3/2</sup>; los pentodos reparten la corriente con un codo e<sup>−15v<sub>p</sub>/v<sub>g2</sub></sup>, una fracción de pantalla y una pendiente de placa (v<sub>p</sub> + E<sub>A</sub>)/(v<sub>g2</sub> + E<sub>A</sub>)</td></tr>
<tr><td>Child–Langmuir <sup class="cite">[3,4]</sup></td><td>K (v<sub>g</sub> + v<sub>x</sub>/μ)<sup>3/2</sup>; pentodos (Leach/Rydel): cátodo K (v<sub>g</sub> + v<sub>g2</sub>/μ + v<sub>p</sub>/μ<sub>p</sub>)<sup>3/2</sup>, placa α·min(eso, K(v<sub>g2</sub>/μ)<sup>3/2</sup>v<sub>p</sub>/V<sub>k</sub>)</td></tr>
</table></div>
<p><b>Importar modelos SPICE.</b> Biblioteca de válvulas → Importar lee Koren (triodo y pentodo, incluida la variante Sofia), Ayumi v3 (formas LTspice y TINA) y subcircuitos Child–Langmuir de Leach/Rydel desde archivos .inc, .lib, .txt y .cir, y muestra una lista para elegir. Los archivos SPICE no traen valores nominales: los de placa y pantalla y los filamentos vienen de una tabla interna de válvulas comunes, o un marcador de 10 W con «?» para editar. Rectificadores, válvulas multisección y otras formulaciones se listan como no importadas.</p>
<p><b>Exportar netlist.</b> Notas y archivos → SPICE escribe la etapa de salida como netlist para LTspice o ngspice: las válvulas como subcircuitos de comportamiento del modelo en uso, la polarización (fuente de rejilla, o R<sub>k</sub> ∥ C<sub>k</sub> o un zener en el cátodo, arrancado en su tensión de reposo) y la excitación (excitación máxima, a una frecuencia de prueba), B+ y la fuente de pantalla, cada bobinado como inductor acoplado (L ∝ N², su resistencia de cobre, k según la inductancia dispersa, L_l = L_p(1 − k²)), la capacitancia del bobinado y la carga de altavoz. El archivo de gran señal termina con directivas .four y .meas (potencia de salida, corriente y disipación de placa, pantalla, fuente) y usa L_p al flujo de plena potencia. El de respuesta en frecuencia usa el mismo circuito de pequeña señal que la respuesta de la app: L_p al nivel de respuesta, pérdida de núcleo como resistencia a través del primario, y la división de capacitancia como en la app. Mide f_L y f_H 3 dB por debajo del nivel de 1 kHz. Importa el registro del simulador de vuelta: la tabla compara SPICE con la app línea por línea, y los resultados quedan con la sesión. El cobre del netlist está a resistencia de CC, así que f_H se compara con el valor de la app con cobre de CC; la app también muestra su propio f_H con pérdida pelicular y de proximidad al lado. Los magnéticos son lineales (sin saturación).</p>

<h3 data-sec="man-refs">14 · Referencias</h3>
<p>Los modelos del calculador siguen estas fuentes. Los números entre corchetes de las tablas de modelos remiten aquí.</p>
<h4>Modelos de válvula</h4>
<ol class="refs">
<li id="ref-koren">Koren, N. (1996). <i>Improved vacuum-tube models for SPICE simulations.</i> Glass Audio 8(5); versiones revisadas en normankoren.com.</li>
<li id="ref-ayumi">Nakabayashi, A. <i>Vacuum-tube SPICE models, version 3</i> (ley de corriente de cátodo con región de corte remoto, corriente de rejilla y limitación por recta de diodo), publicado en línea con archivos de modelo para LTspice y TINA.</li>
<li id="ref-cl">Child, C. D. (1911). <i>Discharge from hot CaO.</i> Phys. Rev. 32, 492. Langmuir, I. (1913). <i>The effect of space charge and residual gases on thermionic currents in high vacuum.</i> Phys. Rev. 2, 450. La ley de potencia tres medios.</li>
<li id="ref-leach">Leach, W. M. (1995). <i>SPICE models for vacuum-tube amplifiers.</i> J. Audio Eng. Soc. 43(3), 117–126. Rydel, C. (1995). <i>Simulation of electron tubes with SPICE.</i> AES 98th Convention, preprint 3965. La forma de pentodo Child–Langmuir que usa la importación SPICE.</li>
</ol>
<h4>Magnetismo y bobinados</h4>
<ol class="refs" start="5">
<li id="ref-dowell">Dowell, P. L. (1966). <i>Effects of eddy currents in transformer windings.</i> Proc. IEE 113(8), 1387–1394. Resistencia de CA del bobinado, extendida aquí a contornos de FMM de capa arbitrarios.</li>
<li id="ref-ja">Jiles, D. C. &amp; Atherton, D. L. (1986). <i>Theory of ferromagnetic hysteresis.</i> J. Magn. Magn. Mater. 61, 48–60. Lazo y pérdida de histéresis.</li>
<li id="ref-steinmetz">Steinmetz, C. P. (1892). <i>On the law of hysteresis.</i> Trans. AIEE 9. Exponente de pérdida en el núcleo. Venkatachalam, K., Sullivan, C. R., Abdallah, T. &amp; Tacca, H. (2002). <i>Accurate prediction of ferrite core loss with nonsinusoidal waveforms using only Steinmetz parameters.</i> IEEE COMPEL. La iGSE usada para el régimen de guitarra.</li>
<li id="ref-hanna">Hanna, C. R. (1927). <i>Design of reactances and transformers which carry direct current.</i> Trans. AIEE 46, 155–158. El óptimo del núcleo con entrehierro.</li>
<li id="ref-mclyman">McLyman, C. W. T. (2004). <i>Transformer and Inductor Design Handbook</i> (3.ª ed.). Marcel Dekker. Producto de áreas, utilización de ventana, aumento de temperatura.</li>
<li id="ref-snelling">Snelling, E. C. (1988). <i>Soft Ferrites: Properties and Applications</i> (2.ª ed.). Butterworths. Separación de pérdidas y permeabilidad incremental.</li>
</ol>
<h4>Etapas y transformadores de salida</h4>
<ol class="refs" start="11">
<li id="ref-wolpert">Wolpert, T. (2004). <i>Audio Transformer Design Manual.</i> Contrastado en las notas del proyecto, capítulo 5.</li>
<li id="ref-ul">Blumlein, A. D. (1937). Patente británica 496,883 (carga distribuida de pantalla). Hafler, D. &amp; Keroes, H. I. (1951). <i>An ultra-linear amplifier.</i> Audio Engineering, noviembre de 1951.</li>
<li id="ref-rdh">Langford-Smith, F. (ed.) (1953). <i>Radiotron Designer's Handbook</i> (4.ª ed.). Etapas de salida, rectas de carga, diseño de transformadores y fuentes.</li>
<li id="ref-blencowe">Blencowe, M. <i>Designing Valve Guitar Amplifiers</i>, y <i>Designing Power Supplies for Valve Amplifiers</i> (2.ª ed., 2022). Etapas de salida y fuentes para guitarra.</li>
</ol>
<p class="note">Los valores de parámetros de modelo (p. ej. la tabla publicada de Koren) siempre deben verificarse contra las curvas de la hoja de datos; los preajustes son puntos de partida.</p>
</div>`;
