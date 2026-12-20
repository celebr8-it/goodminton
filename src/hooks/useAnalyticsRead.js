import { useEffect, useState } from 'react';

export function useAnalyticsRead(key, load) {
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (!key) return;
        let active = true;
        load().then(
            data => { if (active) setResult({ key, attempt, data }); },
            error => { if (active) setResult({ key, attempt, error }); },
        );
        return () => { active = false; };
    }, [key, load, attempt]);
    const current = result?.key === key && result?.attempt === attempt ? result : null;
    return { ...current, loading: Boolean(key && !current), retry: () => setAttempt(value => value + 1) };
}
