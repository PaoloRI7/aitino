const formatTags = new Set(['P', 'BR', 'STRONG', 'MARK']);

export function boldParts(text: string): string[] {
  return text.split(/\*\*(.+?)\*\*/g);
}

export function formatSummary(text: string): string {
  const container = document.createElement('div');
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    const paragraph = document.createElement('p');
    boldParts(block).forEach((part, index) => {
      if (index % 2 === 0) paragraph.append(part);
      else {
        const strong = document.createElement('strong');
        strong.textContent = part;
        paragraph.append(strong);
      }
    });
    container.append(paragraph);
  }
  return container.innerHTML;
}

export function cleanSavedSummary(html: string): string {
  const source = document.createElement('template');
  source.innerHTML = html;
  const output = document.createElement('div');
  function copy(node: Node, parent: HTMLElement) {
    if (node instanceof Text) parent.append(node.data);
    else if (node instanceof HTMLElement && formatTags.has(node.tagName)) {
      const clean = document.createElement(node.tagName.toLowerCase());
      if (node.tagName === 'MARK') clean.className = 'bg-yellow-200';
      node.childNodes.forEach((child) => copy(child, clean));
      parent.append(clean);
    }
  }
  source.content.childNodes.forEach((node) => copy(node, output));
  return output.innerHTML;
}
