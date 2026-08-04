import { DEFAULT_PRESETS, remainingChars, type PresetDefinition } from './presets';

const CUSTOM_TEXT_LIMIT = 15;

export interface HomeDeps {
  presets?: PresetDefinition[];
  onSendPreset: (messageType: number) => void;
  onSendCustom: (text: string) => void;
}

export function renderHome(container: HTMLElement, deps: HomeDeps): void {
  const presets = deps.presets ?? DEFAULT_PRESETS;

  container.innerHTML = `
    <div class="screen home">
      <div id="status-slot"></div>
      <div class="preset-grid">
        ${presets
          .map((p) => `<button class="preset-button" data-message-type="${p.messageType}">${p.label}</button>`)
          .join('')}
      </div>
      <div class="custom-message">
        <input id="custom-input" maxlength="${CUSTOM_TEXT_LIMIT}" placeholder="Custom message" />
        <span id="char-counter">${CUSTOM_TEXT_LIMIT}</span>
        <button id="send-custom-button">Send</button>
      </div>
      <div id="feed-slot"></div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('.preset-button').forEach((button) => {
    button.addEventListener('click', () => {
      deps.onSendPreset(Number(button.dataset.messageType));
    });
  });

  const customInput = container.querySelector<HTMLInputElement>('#custom-input')!;
  const charCounter = container.querySelector<HTMLSpanElement>('#char-counter')!;
  customInput.addEventListener('input', () => {
    charCounter.textContent = String(remainingChars(customInput.value, CUSTOM_TEXT_LIMIT));
  });

  container.querySelector<HTMLButtonElement>('#send-custom-button')!.addEventListener('click', () => {
    const text = customInput.value.trim();
    if (!text) return;
    deps.onSendCustom(text);
    customInput.value = '';
    charCounter.textContent = String(CUSTOM_TEXT_LIMIT);
  });
}
