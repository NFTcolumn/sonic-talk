import { setNickname, setChannelCode, getChannelCode, generateChannelCode } from '../identity/identity';

export function renderOnboarding(container: HTMLElement, onComplete: () => void): void {
  const suggestedCode = getChannelCode() ?? generateChannelCode();

  container.innerHTML = `
    <div class="screen onboarding">
      <h1>Sonic Talk</h1>
      <p class="hint">No internet, no Bluetooth, no Wi-Fi — messages travel as sound between nearby phones.</p>
      <label>
        Nickname
        <input id="nickname-input" maxlength="15" placeholder="Your name" />
      </label>
      <label>
        Channel code
        <input id="channel-input" inputmode="numeric" maxlength="5" value="${suggestedCode}" />
      </label>
      <p class="hint">Share this code with your group so you all join the same channel.</p>
      <button id="join-button">Join</button>
    </div>
  `;

  const joinButton = container.querySelector<HTMLButtonElement>('#join-button')!;
  joinButton.addEventListener('click', () => {
    const nickname = container.querySelector<HTMLInputElement>('#nickname-input')!.value.trim();
    const channelRaw = container.querySelector<HTMLInputElement>('#channel-input')!.value.trim();
    const channelCode = Number(channelRaw);

    if (!nickname || Number.isNaN(channelCode) || channelCode < 0 || channelCode > 99999) {
      window.alert('Enter a nickname and a valid 5-digit channel code.');
      return;
    }

    setNickname(nickname);
    setChannelCode(channelCode);
    onComplete();
  });
}
