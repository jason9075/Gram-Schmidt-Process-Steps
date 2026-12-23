// All visible words, in both languages. Step text receives the recorded step
// and returns { title, body }. `s('v', 0)` typesets v with subscript 1.
const s = (symbol, index) => `<i>${symbol}</i><sub>${index + 1}</sub>`;
const r = (row, col) => `<i>r</i><sub>${row + 1}${col + 1}</sub>`;
const list = (symbol, count, joiner) => (
  Array.from({ length: count }, (_, i) => s(symbol, i)).join(joiner)
);

const en = {
  lang: 'en',
  title: 'Gram-Schmidt Process Lab',
  intro: 'Turn three vectors into three perpendicular unit vectors. Remove one shadow at a time, and the lengths you measure on the way fill in R.',
  whyLink: 'Why it works',
  otherLanguage: '中文',
  back: 'Back',
  next: 'Next step',
  play: 'Play',
  pause: 'Pause',
  restart: 'Restart',
  resetView: 'Reset view',
  box: 'Box spanned by A',
  drag: 'Drag to rotate',
  noWebgl: 'The 3D view needs WebGL, which this browser has turned off. The steps and matrices below still work.',
  stepOf: (i, n) => `Step ${i} of ${n}`,
  rail: { start: 'keep', project: (j) => `shadow on ${s('e', j)}`, subtract: 'subtract', normalize: 'normalize', finish: 'A = QR' },
  matrixQ: 'perpendicular, length 1',
  matrixR: 'the lengths you measured',
  matrixU: 'perpendicular, before scaling',
  sample: 'Example',
  samples: {
    worked: 'Whole-number R', perpendicular: 'First two perpendicular', parallel: 'Nearly parallel',
    reversed: 'Reversed order', dependent: 'Dependent vectors', identity: 'Identity', random: 'Random', custom: 'Your own numbers',
  },
  shuffle: 'New random',
  entry: (row, col) => `Vector ${col + 1}, component ${row + 1}`,
  workTitle: 'The work so far',
  workHint: 'Select a line to go back to that step.',
  workEmpty: (k) => `${s('v', k)} waits its turn.`,
  tryTitle: 'Predict, then check',
  load: 'Load this example',
  answer: 'Show the answer',
  experiments: [
    { sample: 'dependent', q: `Here ${s('v', 2)} = ${s('v', 0)} + ${s('v', 1)}. What will ${r(2, 2)} be?`,
      a: `Zero. The two shadows account for all of ${s('v', 2)}, so nothing is left to become ${s('u', 2)}. The rank is 2.` },
    { sample: 'perpendicular', q: `${s('v', 0)} and ${s('v', 1)} are already perpendicular. Which entry of R is 0?`,
      a: `${r(0, 1)}. A perpendicular vector casts no shadow, so ${s('u', 1)} = ${s('v', 1)}.` },
    { sample: 'reversed', q: 'Same three vectors, opposite order. Does Q stay the same?',
      a: `No. ${s('e', 0)} always points along whichever vector comes first, and every later direction depends on it.` },
    { sample: 'parallel', q: `${s('v', 0)} and ${s('v', 1)} almost coincide. How long is ${s('u', 1)}?`,
      a: `About 0.38, although ${s('v', 1)} is about 3.16 long. Subtracting two nearly equal vectors magnifies rounding error, which is why numerical libraries usually prefer Householder reflections.` },
  ],
  steps: {
    start: ({ k, dependent }) => (dependent ? {
      title: `${s('v', k)} is the zero vector`,
      body: 'It has no direction, so it cannot contribute to the basis.',
    } : k > 0 ? {
      title: `Keep ${s('v', k)} as it is`,
      body: `The vectors before it gave no direction, so there is nothing to remove. It becomes ${s('u', k)} unchanged.`,
    } : {
      title: `Keep ${s('v', 0)} as it is`,
      body: `Nothing comes before it, so there is nothing to remove. ${s('v', 0)} becomes the first direction, ${s('u', 0)}.`,
    }),
    project: ({ k, j, index, coefficient }) => {
      const title = `How much of ${s('v', k)} lies along ${s('e', j)}?`;
      if (Math.abs(coefficient) < 1e-9) {
        return { title, body: `None. They are already perpendicular, so the shadow has length 0 and ${r(j, k)} = 0.` };
      }
      const sign = coefficient < 0 ? ` It is negative because the shadow falls on the opposite side from ${s('e', j)}.` : '';
      return index === 0
        ? { title, body: `Drop a perpendicular from the tip of ${s('v', k)} onto the line through ${s('e', j)}. The dot product is the signed length of that shadow.${sign}` }
        : { title, body: `The remainder ${s('v', k)}′ casts the same shadow on ${s('e', j)} as ${s('v', k)} itself, because the part already removed was perpendicular to ${s('e', j)}.${sign}` };
    },
    subtract: ({ k, j, last, dependent, next }) => {
      if (dependent) {
        return { title: 'Nothing is left', body: `The shadows add up to all of ${s('v', k)}. It was already in the span of the earlier vectors, so it brings no new direction.` };
      }
      return last
        ? { title: 'Subtract the shadow', body: `What remains is perpendicular to every earlier direction. This is ${s('u', k)}.` }
        : { title: 'Subtract the shadow', body: `The remainder, ${s('v', k)}′, is perpendicular to ${s('e', j)}, but it can still lean along ${s('e', next)}. One more shadow to remove.` };
    },
    normalize: ({ k, norm, dependent }) => (dependent ? {
      title: `There is no ${s('e', k)}`,
      body: `A zero vector cannot be scaled to length 1. The diagonal entry ${r(k, k)} is 0, which is how R shows the missing rank.`,
    } : {
      title: Math.abs(norm - 1) < 1e-9 ? `${s('u', k)} already has length 1` : `${norm > 1 ? 'Shrink' : 'Stretch'} ${s('u', k)} to length 1`,
      body: `Divide by its length. The length goes on the diagonal of R, and the direction becomes ${s('e', k)}, column ${k + 1} of Q.`,
    }),
    finish: ({ rank, dependent }) => (dependent ? {
      title: 'A = QR, with a gap',
      body: `The product still rebuilds A, but only ${rank} of the 3 directions ${rank === 1 ? 'is' : 'are'} real. Each zero column in Q marks a vector that added nothing new.`,
    } : {
      title: 'Put it back together: A = QR',
      body: `Each column of R is a recipe: how much of ${list('e', 3, ', ')} to mix to get the original vector back.`,
    }),
  },
  why: `
    <h2 id="why-title">Why it works</h2>
    <div class="why-grid">
      <article><h3>A shadow is a dot product</h3>
        <p>When $e_j$ has length 1, $e_j \\cdot v_k$ is the signed length of the shadow of $v_k$ on the line through $e_j$. Subtracting that shadow leaves the part perpendicular to $e_j$. Do it for every earlier direction:</p>
        $$u_k = v_k - \\sum_{j=1}^{k-1} (e_j \\cdot v_k)\\, e_j, \\qquad e_k = \\frac{u_k}{\\lVert u_k \\rVert}$$
        <p>Many textbooks project onto $u_j$ and divide by $u_j \\cdot u_j$. The result is the same; normalizing first removes the division.</p></article>
      <article><h3>R was there all along</h3>
        <p>Rearrange the same formula to get $v_k$ back:</p>
        $$v_k = \\sum_{j=1}^{k-1} r_{jk}\\, e_j + r_{kk}\\, e_k$$
        <p>with $r_{jk} = e_j \\cdot v_k$ and $r_{kk} = \\lVert u_k \\rVert$. Written for all columns at once, this is $A = QR$. No $v_k$ uses a direction later than $e_k$, so everything below the diagonal is 0.</p></article>
      <article><h3>Why R = QᵀA</h3>
        <p>The columns of $Q$ are perpendicular and have length 1, so $Q^T Q = I$. Multiply $A = QR$ by $Q^T$ on the left:</p>
        $$Q^T A = Q^T Q R = R$$
        <p>R is therefore A measured in the coordinates of the new basis. If the vectors are dependent, some $r_{kk} = 0$ and that column of $Q$ is missing.</p></article>
      <article><h3>The whole method in code</h3>
        <pre tabindex="0"><code>function gramSchmidt(vectors) {
  const basis = [];
  for (const v of vectors) {
    let u = v;
    for (const e of basis) {
      u = subtract(u, scale(e, dot(e, v)));
    }
    const norm = Math.sqrt(dot(u, u));
    if (norm > 1e-9) basis.push(scale(u, 1 / norm));
  }
  return basis;
}</code></pre></article>
    </div>
    <p class="links"><a href="https://www.youtube.com/watch?v=PzqVLldlHTE" target="_blank" rel="noreferrer">Watch a walkthrough on YouTube</a>
    <a href="https://github.com/jason9075/Gram-Schmidt-Process-Steps" target="_blank" rel="noreferrer">Source on GitHub</a></p>`,
};

const zh = {
  lang: 'zh-Hant',
  title: 'Gram-Schmidt 正交化實驗室',
  intro: '把三個向量變成三個互相垂直的單位向量。每次扣掉一段影子，途中量到的長度會依序填滿 R。',
  whyLink: '為什麼成立',
  otherLanguage: 'English',
  back: '上一步',
  next: '下一步',
  play: '播放',
  pause: '暫停',
  restart: '重新開始',
  resetView: '重設視角',
  box: 'A 張成的平行六面體',
  drag: '拖曳可旋轉',
  noWebgl: '3D 畫面需要 WebGL，但這個瀏覽器沒有啟用。下方的步驟與矩陣仍可正常使用。',
  stepOf: (i, n) => `第 ${i} 步，共 ${n} 步`,
  rail: { start: '保留', project: (j) => `${s('e', j)} 上的影子`, subtract: '扣除', normalize: '正規化', finish: 'A = QR' },
  matrixQ: '互相垂直，長度為 1',
  matrixR: '途中量到的長度',
  matrixU: '互相垂直，尚未縮放',
  sample: '範例',
  samples: {
    worked: 'R 全為整數', perpendicular: '前兩個已垂直', parallel: '幾乎平行',
    reversed: '順序顛倒', dependent: '線性相依', identity: '單位矩陣', random: '隨機', custom: '自訂數字',
  },
  shuffle: '再隨機一次',
  entry: (row, col) => `第 ${col + 1} 個向量的第 ${row + 1} 個分量`,
  workTitle: '目前的計算過程',
  workHint: '點任一行可回到該步驟。',
  workEmpty: (k) => `${s('v', k)} 還沒輪到。`,
  tryTitle: '先猜，再驗證',
  load: '載入這個範例',
  answer: '看答案',
  experiments: [
    { sample: 'dependent', q: `這裡 ${s('v', 2)} = ${s('v', 0)} + ${s('v', 1)}，${r(2, 2)} 會是多少？`,
      a: `0。兩段影子加起來就是整個 ${s('v', 2)}，沒有剩下的部分能成為 ${s('u', 2)}，所以秩是 2。` },
    { sample: 'perpendicular', q: `${s('v', 0)} 和 ${s('v', 1)} 本來就垂直，R 的哪一格會是 0？`,
      a: `${r(0, 1)}。垂直的向量沒有影子，所以 ${s('u', 1)} = ${s('v', 1)}。` },
    { sample: 'reversed', q: '同樣三個向量，順序顛倒，Q 會一樣嗎？',
      a: `不會。${s('e', 0)} 一定沿著排在第一的向量，後面每個方向都受它影響。` },
    { sample: 'parallel', q: `${s('v', 0)} 和 ${s('v', 1)} 幾乎重疊，${s('u', 1)} 有多長？`,
      a: `約 0.38，而 ${s('v', 1)} 約有 3.16。兩個幾乎相等的向量相減會放大捨入誤差，所以數值函式庫通常改用 Householder 反射。` },
  ],
  steps: {
    start: ({ k, dependent }) => (dependent ? {
      title: `${s('v', k)} 是零向量`,
      body: '它沒有方向，無法成為基底的一部分。',
    } : k > 0 ? {
      title: `${s('v', k)} 直接保留`,
      body: `前面的向量沒有提供任何方向，所以沒有東西要扣，它直接成為 ${s('u', k)}。`,
    } : {
      title: `${s('v', 0)} 直接保留`,
      body: `它前面沒有別的向量，所以沒有東西要扣。${s('v', 0)} 就是第一個方向 ${s('u', 0)}。`,
    }),
    project: ({ k, j, index, coefficient }) => {
      const title = `${s('v', k)} 有多少落在 ${s('e', j)} 方向上？`;
      if (Math.abs(coefficient) < 1e-9) {
        return { title, body: `完全沒有。兩者已經垂直，影子長度是 0，所以 ${r(j, k)} = 0。` };
      }
      const sign = coefficient < 0 ? `數值為負，表示影子落在 ${s('e', j)} 的反方向。` : '';
      return index === 0
        ? { title, body: `從 ${s('v', k)} 的尖端，向 ${s('e', j)} 所在的直線作垂線。內積就是這段影子帶正負號的長度。${sign}` }
        : { title, body: `剩餘的 ${s('v', k)}′ 在 ${s('e', j)} 上的影子和原本的 ${s('v', k)} 相同，因為先前扣掉的部分與 ${s('e', j)} 垂直。${sign}` };
    },
    subtract: ({ k, j, last, dependent, next }) => {
      if (dependent) {
        return { title: '什麼都沒剩下', body: `影子加起來就是整個 ${s('v', k)}。它本來就在前面向量張成的空間裡，沒有帶來新方向。` };
      }
      return last
        ? { title: '扣掉影子', body: `剩下的部分與前面每個方向都垂直，這就是 ${s('u', k)}。` }
        : { title: '扣掉影子', body: `剩下的 ${s('v', k)}′ 已和 ${s('e', j)} 垂直，但仍可能偏向 ${s('e', next)}，還要再扣一次。` };
    },
    normalize: ({ k, norm, dependent }) => (dependent ? {
      title: `沒有 ${s('e', k)}`,
      body: `零向量無法縮放成長度 1。對角線上的 ${r(k, k)} 是 0，R 就是這樣顯示秩不足的。`,
    } : {
      title: Math.abs(norm - 1) < 1e-9 ? `${s('u', k)} 的長度已經是 1` : `把 ${s('u', k)} ${norm > 1 ? '縮短' : '拉長'}到長度 1`,
      body: `除以自己的長度。長度填入 R 的對角線，方向則成為 ${s('e', k)}，也就是 Q 的第 ${k + 1} 欄。`,
    }),
    finish: ({ rank, dependent }) => (dependent ? {
      title: 'A = QR，但有缺口',
      body: `乘積仍能還原 A，但 3 個方向中只有 ${rank} 個真的存在。Q 的每個零欄，都對應一個沒有帶來新方向的向量。`,
    } : {
      title: '組合回去：A = QR',
      body: `R 的每一欄都是一份配方：各取多少 ${list('e', 3, '、')}，就能調回原本的向量。`,
    }),
  },
  why: `
    <h2 id="why-title">為什麼成立</h2>
    <div class="why-grid">
      <article><h3>影子就是內積</h3>
        <p>當 $e_j$ 的長度是 1，$e_j \\cdot v_k$ 就是 $v_k$ 在 $e_j$ 所在直線上的影子長度（帶正負號）。扣掉影子，剩下的就與 $e_j$ 垂直。對前面每個方向都做一次：</p>
        $$u_k = v_k - \\sum_{j=1}^{k-1} (e_j \\cdot v_k)\\, e_j, \\qquad e_k = \\frac{u_k}{\\lVert u_k \\rVert}$$
        <p>許多課本是投影到 $u_j$，再除以 $u_j \\cdot u_j$。結果相同，先正規化只是省掉那次除法。</p></article>
      <article><h3>R 一直都在過程裡</h3>
        <p>把同一條公式移項，就能還原 $v_k$：</p>
        $$v_k = \\sum_{j=1}^{k-1} r_{jk}\\, e_j + r_{kk}\\, e_k$$
        <p>其中 $r_{jk} = e_j \\cdot v_k$，$r_{kk} = \\lVert u_k \\rVert$。把所有欄一起寫，就是 $A = QR$。$v_k$ 不會用到 $e_k$ 之後的方向，所以對角線以下全是 0。</p></article>
      <article><h3>為什麼 R = QᵀA</h3>
        <p>$Q$ 的各欄互相垂直且長度為 1，所以 $Q^T Q = I$。把 $A = QR$ 左乘 $Q^T$：</p>
        $$Q^T A = Q^T Q R = R$$
        <p>所以 R 就是 A 在新基底下的座標。如果向量線性相依，某個 $r_{kk}$ 會是 0，$Q$ 也會少掉那一欄。</p></article>
      <article><h3>完整方法的程式碼</h3>
        <pre tabindex="0"><code>${en.why.match(/<code>([\s\S]*?)<\/code>/)[1]}</code></pre></article>
    </div>
    <p class="links"><a href="https://www.youtube.com/watch?v=PzqVLldlHTE" target="_blank" rel="noreferrer">在 YouTube 看影片講解</a>
    <a href="https://github.com/jason9075/Gram-Schmidt-Process-Steps" target="_blank" rel="noreferrer">GitHub 原始碼</a></p>`,
};

export const copy = { en, zh };
