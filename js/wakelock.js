// Hält den Bildschirm während des ganzen Spiels an, damit sich das Handy nicht sperrt.
// Der Browser darf das ablehnen, zum Beispiel im Energiesparmodus. Das Spiel läuft dann normal weiter.

let lock = null;
let requesting = false;

async function requestLock() {
    if (!navigator.wakeLock || lock || requesting || document.visibilityState !== 'visible') return;
    requesting = true;
    try {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
    } catch {
        // Abgelehnt: Beim nächsten Tippen kommt ein neuer Versuch
    } finally {
        requesting = false;
    }
}

export function keepScreenOn() {
    requestLock();
    // Beim Wechsel in eine andere App hebt der Browser die Sperre auf, danach neu anfordern
    document.addEventListener('visibilitychange', requestLock);
    // Manche Browser erlauben es erst nach einem Tippen
    document.addEventListener('click', requestLock);
}
