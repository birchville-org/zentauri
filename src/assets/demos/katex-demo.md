# KaTeX-Beispiele für ZenTauri

ZenTauri rendert mathematische Ausdrücke lokal und ohne Netzwerkabhängigkeit mit **KaTeX**.

- **Inline-Mathematik:** `$ ... $` (im Fließtext)
- **Block-Mathematik:** `$$ ... $$` (zentriert, eigene Zeile)

---

## 1. Grundlagen, Brüche, Wurzeln & Potenzen

Inline: $a^2 + b^2 = c^2$, $x_{i,j}^{(n)}$, $\sqrt{2} \approx 1{,}4142$.

$$
x_{1,2} = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

Doppelbruch & n-te Wurzel:

$$
\cfrac{1}{1 + \cfrac{1}{1 + x}} \qquad \text{und} \qquad \sqrt[n]{x^m} = x^{\frac{m}{n}}
$$

---

## 2. Summen, Produkte, Grenzwerte & Integrale

$$
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}, \qquad \prod_{i=1}^{n} i = n!, \qquad \lim_{x \to \infty} \left(1 + \frac{1}{x}\right)^x = e
$$

$$
\int_{a}^{b} f(x)\,\mathrm{d}x = F(b) - F(a), \qquad \oint_C \mathbf{F} \cdot \mathrm{d}\mathbf{r}
$$

---

## 3. Griechische Buchstaben, Relationen & Mengenlogik

- Griechisch: $\alpha, \beta, \gamma, \delta, \varepsilon, \theta, \lambda, \mu, \pi, \sigma, \varphi, \psi, \omega$ und $\Gamma, \Delta, \Theta, \Lambda, \Sigma, \Phi, \Omega$
- Mengen & Logik: $\forall x \in \mathbb{R},\; \exists y \in \mathbb{N} : A \cap B \subseteq A \cup B,\; A \implies B \iff \neg B \implies \neg A$
- Vergleich & Näherung: $\approx, \equiv, \cong, \neq, \leq, \geq, \ll, \gg$

---

## 4. Matrizen, Fallunterscheidungen & mehrzeilige Gleichungen

Matrix und Determinante:

$$
A = \begin{pmatrix}
a_{11} & a_{12} \\
a_{21} & a_{22}
\end{pmatrix}, \qquad
\det(A) = \begin{vmatrix}
a & b \\
c & d
\end{vmatrix} = ad - bc
$$

Fallunterscheidung (`cases`):

$$
|x| = \begin{cases}
x & \text{für } x \geq 0, \\
-x & \text{für } x < 0.
\end{cases}
$$

Ausgerichtete Gleichungsumformung (`aligned`):

$$
\begin{aligned}
(a + b)^2 &= (a + b)(a + b) \\
          &= a^2 + 2ab + b^2
\end{aligned}
$$

---

## 5. Vektoren, Ableitungen & Akzente

$$
\vec{v} = \begin{bmatrix} v_x \\ v_y \\ v_z \end{bmatrix}, \qquad
\frac{\partial f}{\partial x}, \qquad
\hat{x}, \; \bar{x}, \; \tilde{x}, \; \dot{x}, \; \ddot{x}
$$

---

## 6. Text & Einheiten in Formeln

$$
E = m c^2 \quad \text{mit } c \approx 2{,}998 \times 10^8\,\text{m/s}
$$

---

## Weiterführende Referenz

Die vollständige Übersicht aller von KaTeX unterstützten Funktionen, Symbole und Umgebungen findet sich in der offiziellen Dokumentation:

- [KaTeX Supported Functions](https://katex.org/docs/supported.html)
- [KaTeX Support Table (Alphabetisch)](https://katex.org/docs/support_table.html)
