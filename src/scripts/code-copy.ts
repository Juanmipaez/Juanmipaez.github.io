/**
 * Copy buttons on code blocks in project write-ups ([slug].astro).
 *
 * Wraps each <pre> of the article that has `data-code-copy` in a `.code-block` div and adds a
 * real <button> (styles in prose.css). The labels come from the article's data attributes, so
 * they follow the page's language (src/i18n/ui.ts). Without JS, or without clipboard access,
 * there is simply no button.
 */

const article = document.querySelector<HTMLElement>('[data-code-copy]');

if (article && navigator.clipboard) {
  const { codeCopy = 'copy', codeCopied = 'copied', codeCopyAria = 'Copy the code' } = article.dataset;

  article.querySelectorAll<HTMLPreElement>('pre').forEach((pre) => {
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    pre.replaceWith(wrap);
    wrap.append(pre);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.textContent = codeCopy;
    button.setAttribute('aria-label', codeCopyAria);
    wrap.append(button);

    let timer: number | undefined;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText((pre.textContent ?? '').replace(/\n$/, ''));
      } catch {
        return; // permission denied: leave the label as it is
      }
      button.textContent = codeCopied;
      button.setAttribute('aria-label', codeCopied);
      button.dataset.copied = '';
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.textContent = codeCopy;
        button.setAttribute('aria-label', codeCopyAria);
        delete button.dataset.copied;
      }, 1600);
    });
  });
}
