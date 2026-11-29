import { save } from '../exports';
import type { Plot } from '../chart';

function imageCanvas(root: Element, width: number, height: number, title: string, dates: string) {
  const card = root.closest('section') ?? root;
  const theme = getComputedStyle(card);
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = (height + 75) * 2;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  context.scale(2, 2);
  context.fillStyle = theme.backgroundColor;
  context.fillRect(0, 0, width, height + 75);
  context.fillStyle = theme.color;
  context.font = 'bold 17px system-ui';
  context.fillText(title, 12, 24, width - 24);
  context.font = '12px system-ui';
  context.fillText(dates, 12, 44, width - 24);
  return { canvas, context, theme };
}

export async function exportSvgPng(svgs: SVGSVGElement[], filename: string, title: string, dates: string) {
  const dimensions = svgs.map(svg => svg.getBoundingClientRect());
  const width = Math.max(320, ...dimensions.map(box => Math.ceil(box.width)));
  const heights = dimensions.map(box => Math.max(140, Math.ceil(box.height)));
  const render = imageCanvas(svgs[0], width, heights.reduce((a, b) => a + b, 0), title, dates);
  if (!render) return;
  let top = 60;
  for (const [index, svg] of svgs.entries()) {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const height = heights[index];
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    const copies = clone.querySelectorAll('*');
    for (const [index, element] of [...svg.querySelectorAll('*')].entries()) {
      const style = getComputedStyle(element);
      copies[index].setAttribute('fill', style.fill);
      copies[index].setAttribute('stroke', style.stroke);
    }
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      render.context.drawImage(image, 0, top, width, height);
    } finally {
      URL.revokeObjectURL(url);
    }
    top += height;
  }
  save(render.canvas.toDataURL('image/png'), filename + '.png');
}

export function exportCoveragePng(root: Element, title: string, periods: Plot[]) {
  const width = 880;
  const panel = 145;
  const dates = periods.map(period => period.rows[0]?.label + ' – ' + period.rows.at(-1)?.label).join(' · ');
  const render = imageCanvas(root, width, panel * periods.length, title, dates);
  if (!render) return;
  const { context, theme } = render;
  const accent = theme.getPropertyValue('--color-primary').trim();
  periods.forEach((period, index) => {
    const cell = (width - 140) / (period.rows.length || 1);
    const top = 60 + index * panel;
    period.names.slice(1).forEach((name, series) => {
      const y = top + series * 24;
      context.fillStyle = theme.color;
      context.fillText(name, 12, y + 12, 108);
      for (const [i, row] of period.rows.entries()) {
        context.fillStyle = row.values[series + 1] ? accent : theme.color;
        context.globalAlpha = row.values[series + 1] ? 0.8 : 0.14;
        context.fillRect(125 + i * cell, y, Math.max(1, cell - 1), 16);
        context.globalAlpha = 1;
      }
    });
  });
  save(render.canvas.toDataURL('image/png'), 'coverage.png');
}
