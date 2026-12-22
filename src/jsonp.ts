// Minimal JSONP loader: the APIfy API (and the mock that stands in for it)
// answer with `callback(payload)`, so the data can be read cross-origin
// without CORS.
let counter = 0;

export function jsonpUrl(url: string, callbackName: string): string {
  const withoutPlaceholder = url.replace(/([?&])callback=\?(&|$)/, '$1').replace(/[?&]$/, '');
  const separator = withoutPlaceholder.includes('?') ? '&' : '?';
  return `${withoutPlaceholder}${separator}callback=${encodeURIComponent(callbackName)}`;
}

export function jsonp(url: string, timeoutMs = 10_000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const name = `__rubikJsonp${Date.now()}_${counter++}`;
    const callbacks = window as unknown as Record<string, unknown>;
    const script = document.createElement('script');

    const cleanup = () => {
      clearTimeout(timer);
      delete callbacks[name];
      script.remove();
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out loading ${url}`));
    }, timeoutMs);

    callbacks[name] = (data: unknown) => {
      cleanup();
      resolve(data);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error(`Could not load ${url}`));
    };
    script.src = jsonpUrl(url, name);
    document.head.append(script);
  });
}
