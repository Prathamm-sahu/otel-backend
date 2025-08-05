import { AsyncLocalStorage } from 'async_hooks';

const context = new AsyncLocalStorage<Map<string, unknown>>();

function getStoreMapOrThrow(): Map<string, unknown> | never {
    const storeMap = context.getStore();
    if (!storeMap)
        throw new Error(
            "Store is not initialized or in being called from outside of a request context."
        );
    return storeMap;
}

export function withRequestContext(callback: () => void) {
    context.run(new Map<string, unknown>(), callback);
}

export function geContextValue<T = unknown>(key: string): T {
    const storeMap = getStoreMapOrThrow();
    return storeMap.get(key) as T;
}

export function setContextValue<TValue = unknown>(key: string, value: TValue): void {
    const storeMap = getStoreMapOrThrow();
    storeMap.set(key, value);
}

export function useContext<TValue = unknown>(
    key: string,
    initialValue?: TValue
): [TValue, (value: TValue) => void] | never {
    if (geContextValue(key) === undefined) setContextValue(key, initialValue);
    return [(geContextValue(key) ?? null) as TValue, setContextValue.bind(null, key)];
}

export function endContext() {
    context.exit(() => {
        return;
    });
}