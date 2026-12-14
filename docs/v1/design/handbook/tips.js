window.tipsChapter = {
  id: "tips",
  title: "编辑器技巧与设置",
  intro:
    "用《理想》第 1 小节末尾的两个音做一次练习。在第 1 小节后插入一小节，把第一拍分成两半，在第 3 弦依次写入 2 品和空弦，最后试着把第二个音改成休止。",
  sections: [
    {
      id: "shortcuts",
      title: "常用快捷键",
      html: `
        <h3>先看蓝框选中了几格</h3>
        <p>回到<a href="#score">六线谱</a>第一行，找到 G 和弦下方、靠近小节线的那对音。点第 4 拍第 3 弦的 <strong>2</strong>。如果上方的 P 和右边的 0 也一起选中了，按一次 <kbd>Esc</kbd>，把选区收回到 2 这一格。先别输入数字，原谱留着作对照。</p>
        <div class="pair">
          <figure><img src="./images/tips-range.webp" alt="第 1 小节末尾，蓝色虚线框包含 P 下方的 2 和 0"><figcaption>选中范围时，右侧「选区」显示「TAB 范围」。</figcaption></figure>
          <figure><img src="./images/tips-single.webp" alt="按 Esc 后，只有第 3 弦的 2 留有蓝色实线框"><figcaption>收回到单格后，侧栏显示「第 3 弦 · 第 2 品」。</figcaption></figure>
        </div>
        <p>下面的移动和录入操作都从选中六线谱弦格开始。如果刚在侧栏打过字或操作过浮窗，先回到谱面点一下目标弦格。光标留在文本框里时，撤销会优先处理框内的文字。</p>
        <table><thead><tr><th>操作</th><th>按键</th><th>使用时留意</th></tr></thead><tbody>
          <tr><td>换位置</td><td><kbd>←</kbd> <kbd>→</kbd> 或 <kbd>↑</kbd> <kbd>↓</kbd></td><td>左右走到相邻拍点，上下换弦。一拍有两个八分音符时，向右一次只走半拍。</td></tr>
          <tr><td>选多格</td><td><kbd>Shift</kbd> + 方向键</td><td>从起点向外扩选。按 <kbd>Esc</kbd> 收回到当前焦点格。</td></tr>
          <tr><td>写品位</td><td><kbd>0</kbd> 至 <kbd>9</kbd></td><td>按下即写入，位置不变。0 表示空弦。在同一格内相隔不超过 0.6 秒连按两位数字，可写 10 至 24 品。</td></tr>
          <tr><td>写标记</td><td><kbd>X</kbd> 或 <kbd>-</kbd></td><td>分别写入 × 弹奏标记或延音横线。只想改一根弦时，先确认只选了一格。</td></tr>
          <tr><td>清除选中内容</td><td><kbd>Backspace</kbd> 或 <kbd>Delete</kbd></td><td>可删除选中的音符或技巧。要让整个拍点停下来，见<a href="#rests">休止与空拍</a>。</td></tr>
          <tr><td>撤销与重做</td><td><kbd>Ctrl</kbd> + <kbd>Z</kbd><br><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd></td><td>在 Mac 上把 Ctrl 换成 ⌘。也可以点<a href="#toolbar">工具栏</a>左端的两个弯箭头。</td></tr>
        </tbody></table>
        <aside class="tip">想在两个位置分别写 2 和 0？中间记得按一次 <kbd>→</kbd>。如果在原地快速连按，可能会写成 20 品。按一次撤销就能退回这次两位数输入之前。</aside>`,
    },
    {
      id: "measures",
      title: "小节编辑",
      html: `
        <h3>在 G 和 C 之间留一小节</h3>
        <p>「新增小节」会在当前小节<strong>后面</strong>插入。我们要保留原来的 G 和 C 两小节，所以从 G 所在的第 1 小节操作。</p>
        <ol>
          <li>右键单击刚选中的 2，打开「谱面工具」，再点「小节工具」。</li>
          <li>看右边面板顶部，确认写着「第 1 小节」。如果显示第 2 小节，先关掉菜单，回到 G 下方重新右键。</li>
          <li>单击面板底部左侧的<strong>新增小节</strong>。点一次就插入一节。点右上角的 × 关闭小节工具，如果左边的菜单还在，再按 <kbd>Esc</kbd>。</li>
        </ol>
        <figure><img src="./images/tips-tools.webp" alt="从谱面工具打开小节工具，面板顶部显示第 1 小节，底部依次为新增小节、复制小节和删除小节"><figcaption>同一排还有「复制小节」和「删除小节」。这次要从空白开始，选最左边的「新增小节」。</figcaption></figure>
        <div class="pair">
          <figure><img src="./images/tips-before.webp" alt="插入前，G 小节之后紧接着 C 小节"><figcaption>插入前，C 在第 2 小节。</figcaption></figure>
          <figure><img src="./images/tips-insert.webp" alt="插入后，G 与 C 之间多出四个四分休止符"><figcaption>插入后，新第 2 小节有四个休止符，C 顺延到第 3 小节。</figcaption></figure>
        </div>
        <p>如果多插了一节，立即撤销一次，再数一遍 G 与 C 之间的小节。想从右侧操作，也可以选中谱面位置，打开<a href="#sidebar">「选区」侧栏</a>的「小节」页，向下滚动到「新增小节」一排。</p>
        <aside class="tip">小节线顶端的数字标在这一小节的末尾。新第 2 小节在标有 1 和 2 的两条竖线之间。插入后蓝框可能还在第 1 小节，下一步要手动选中新位置。</aside>`,
    },
    {
      id: "patterns",
      title: "常见节奏型",
      html: `
        <h3>把第一拍分成两个八分音符</h3>
        <p>先<a href="#measures">在 G 和 C 之间插入练习小节</a>。从上往下数到第 3 根弦，点新小节最左边的休止符与这根弦相交的位置。右侧「选区」应显示<strong>第 2 小节 · 第 1 拍</strong>。《理想》是 4/4 拍，两个八分音符合起来正好占一拍。</p>
        <div class="split">
          <figure><img src="./images/tips-template.webp" alt="工具栏的节奏型浮窗，拍内模板中勾选了两个八分，底部显示第 2 小节第 1 拍和应用节奏型按钮"><figcaption>先看蓝色勾选，再看底部的目标小节、拍数和模板名。</figcaption></figure>
          <div>
            <ol>
              <li>点顶部工具栏中两个音符连在一起的「节奏型」按钮，在浮窗中选择「普通节奏型」。</li>
              <li>在<strong>拍内模板</strong>第一行点「两个八分」。如果只想改这一拍，选这里。下方「整小节模板」里的「均匀八分」会安排整节四拍的节奏。</li>
              <li>核对底部写着「第 2 小节 · 第 1 拍 · 两个八分」。位置不对就点「取消」，重新选格。位置正确，再点<strong>应用节奏型</strong>。</li>
            </ol>
            <p>已有音符的小节也能套模板。先看预览中哪些技巧或连线会失效，决定是否应用。刚应用就发现选错，可以撤销一次退回原节奏。</p>
          </div>
        </div>
        <div class="pair">
          <figure><img src="./images/tips-quarter.webp" alt="应用前，选中第 2 小节四个四分休止符中的第一个"><figcaption>应用前，四拍各有一个相同的休止符。</figcaption></figure>
          <figure><img src="./images/tips-eighth.webp" alt="应用后，第一拍开头变成八分休止符，后三拍保持原样"><figcaption>应用后，最左边的休止符变短，后半拍留空，后三拍不变。</figcaption></figure>
        </div>
        <h3>在第 3 弦填上 2 和 0</h3>
        <p>模板只安排了落音的位置。即使蓝框还在，也请<strong>再点一次第 3 弦上第一个休止符的位置</strong>，让键盘输入回到六线谱。看左下角状态栏，确认是「第 2 小节，第 1 拍点，第 3 弦」。</p>
        <ol>
          <li>按 <kbd>2</kbd> 写入第 2 品，再按一次 <kbd>→</kbd>。蓝框会移到 2 右边的空格。此时侧栏显示「第 1 拍 + 1/2」，还没走到第 2 拍。</li>
          <li>按 <kbd>0</kbd> 写入空弦。检查第 3 弦上的两个数字，下方应有一条横线把两根符干连起来。</li>
        </ol>
        <div class="pair">
          <figure><img src="./images/tips-next.webp" alt="第 3 弦已写入 2，蓝框在同一拍的后半拍空格上"><figcaption>按 2，再向右一次。蓝框停在后半拍。</figcaption></figure>
          <figure><img src="./images/tips-done.webp" alt="第 2 小节开头的 2 和 0 由一条符杠连接，后面保留三个休止符"><figcaption>按 0 后，第一拍有两个音，接着休止三拍。</figcaption></figure>
        </div>
        <p>对照左边原谱，两个小节都有 2 和 0。原谱还带有 P 和弧线，这次只写了音高和节奏。可以用<a href="#playback">试听</a>听听新小节，跟着数「一、和、二、三、四」，两个音分别落在「一」和「和」上。</p>`,
    },
    {
      id: "rests",
      title: "休止与空拍",
      html: `
        <p>试着让刚才的第二个音停下来。打开「帮助」里的「快捷键」，搜索「休止」，就能同时查到设为休止和取消休止的按键。右上角可切换系统查看对应键位。</p>
        <figure><img src="./images/tips-search.webp" alt="快捷键窗口搜索休止，结果包括 R 设为休止和 Shift 加 R 取消休止"><figcaption>看按键下方的说明，可以确认操作影响的范围和恢复方法。</figcaption></figure>
        <ol>
          <li>关闭快捷键窗口，点第 2 小节刚写的 <strong>0</strong>。按 <kbd>R</kbd>，后半拍出现休止符。这个操作对同一拍点的所有弦生效，前半拍的 2 仍然保留。</li>
          <li>保持选中，按 <kbd>Shift</kbd> + <kbd>R</kbd>。休止符消失，位置留空，可以重新写品位。</li>
        </ol>
        <div class="pair">
          <figure><img src="./images/tips-rest.webp" alt="后半拍的 0 已换成八分休止符，前半拍的 2 保留"><figcaption>设为休止，后半拍明确标出休止符。</figcaption></figure>
          <figure><img src="./images/tips-empty.webp" alt="取消休止后，蓝框内没有休止符也没有 0"><figcaption>取消休止，留下空格。原来的空弦音没有回来。</figcaption></figure>
        </div>
        <h3>恢复刚才的两个音，或回到原谱</h3>
        <p>如果只按了 R，撤销一次就能找回 0。如果两步都做了，先撤销「取消休止」，再撤销「设为休止」。看到 2 和 0 重新连在一起，就回到了练习完成时的样子。</p>
        <p>想保留练习，可以按<a href="#files">文件与导出</a>的说明另存一份。想回到原谱，且中间没有做其他修改，就从两个音都在的状态继续撤销四次，依次退回输入 0、输入 2、应用模板和新增小节。看到 C 再次紧跟在 G 后面就停下。</p>`,
    },
    {
      id: "copy-measure",
      title: "复制小节",
      html: `
        <p>如果想让开头的 G 再弹一遍，可以把第 1 小节整节复制下来。先<a href="#rests">恢复原谱</a>，确认第 1 小节是 G，第 2 小节是 C。</p>
        <ol>
          <li>点第 1 小节开头的 3。点上方工具栏的「小节」按钮，在「小节工具」底部点「复制小节」。</li>
          <li>把「插入位置」设为「第 1 小节后」，再点「复制」。要把这段加在最后，可以改选「曲末」。</li>
        </ol>
        <div class="pair">
          <figure><img src="./images/tips-destination.webp" alt="复制第 1 小节，插入位置选为第 1 小节后"><figcaption>先确认要复制哪一节，再选副本放在哪儿。</figcaption></figure>
          <figure><img src="./images/tips-copied.webp" alt="复制后连续两个 G 小节都保留了末拍的勾弦，C 移到第 3 小节"><figcaption>现在顺序是 G、G、C。两处末拍都有 P。</figcaption></figure>
        </div>
        <p>只想改第二遍的弹法，就点新第 2 小节里的音。想取消刚才的复制，直接撤销一次。若已经做了其他编辑，先选中要移除的副本，打开「小节工具」，核对小节号后点「删除小节」，再点「确认删除」。</p>`,
    },
  ],
};
