// Independent app release notices; Official Sheet refreshes do not trigger this.
export function compareReleaseVersions(a, b) {
  const parse = value => /^\d+\.\d+\.\d+$/.test(String(value)) ? String(value).split('.').map(Number) : null;
  const left = parse(a), right = parse(b);
  if (!left || !right) return null;
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
  return 0;
}

export function installReleaseNotice({ currentVersion, isDirty = () => false, fetchImpl = fetch } = {}) {
  const key = 'AVA_CI_RELEASE_ACK';
  let busy = false;
  let currentDialog = null;
  async function check() {
    if (busy || currentDialog || navigator.onLine === false || isDirty()) return;
    busy = true;
    try {
      const response = await fetchImpl(new URL('./release.json', document.baseURI), { cache: 'no-store' });
      if (!response.ok) return;
      const info = await response.json();
      const relation = compareReleaseVersions(info.version, currentVersion);
      if (relation === null || relation < 0 || isDirty()) return;
      let seen = null;
      try { seen = localStorage.getItem(key); } catch { /* continue without persistence */ }
      if (relation === 0 && seen === currentVersion) return;
      const dialog = document.createElement(relation > 0 ? 'dialog' : 'section');
      const title = document.createElement('h2');
      title.textContent = relation > 0 ? '發現新版本' : `版本 ${currentVersion} 更新內容`;
      const detail = document.createElement('p');
      detail.textContent = relation > 0 ? `已有 ${info.version} 版本，請更新後繼續。` : String(info.notes || '頂欄預設收合，按一下可顯示原有導覽。');
      const button = document.createElement('button'); button.className = 'primary'; button.type = 'button'; button.textContent = relation > 0 ? '更新並重新載入' : '知道了';
      dialog.append(title, detail, button);
      if (relation > 0) document.body.append(dialog);
      else {
        dialog.setAttribute('role', 'status');
        Object.assign(dialog.style, { margin:'12px auto', padding:'16px', maxWidth:'min(90vw, 680px)', background:'#f1f7fa', borderRadius:'12px' });
        const main = document.querySelector('#main-content');
        if (main) main.before(dialog); else document.body.append(dialog);
      }
      currentDialog = dialog;
      button.addEventListener('click', () => {
        if (relation > 0) { window.location.reload(); return; }
        try { localStorage.setItem(key, currentVersion); } catch { /* notice may reappear */ }
        dialog.remove(); currentDialog = null;
      });
      dialog.addEventListener('cancel', event => { if (relation > 0) event.preventDefault(); });
      dialog.addEventListener('close', () => { if (currentDialog === dialog) { dialog.remove(); currentDialog = null; } });
      if (relation > 0) dialog.showModal();
    } catch { /* unavailable or offline: allow the existing shell to work */ }
    finally { busy = false; }
  }
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  const timer = window.setInterval(check, 60000);
  timer?.unref?.();
  check();
  return check;
}
