export function renderListeningStatus(container: HTMLElement, channelCode: number): void {
  container.innerHTML = `<div class="status status--listening">Listening on channel ${channelCode}</div>`;
}

export function renderVolumeWarning(container: HTMLElement): void {
  container.insertAdjacentHTML(
    'beforeend',
    `
    <div class="status status--warning">
      Turn your volume up and keep this tab open — Sonic Talk sends and receives messages as sound.
    </div>
  `
  );
}
