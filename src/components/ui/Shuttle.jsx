/**
 * Shuttlecock glyph, pointing right (cork first). Used as the brand mark,
 * the loader and the little "in flight" markers around the app.
 */
export default function Shuttle({ size = 24, className = '', style, title }) {
    return (
        <svg
            className={`shuttle ${className}`}
            width={size}
            height={size * 0.62}
            viewBox="0 0 32 20"
            style={style}
            role={title ? 'img' : undefined}
            aria-label={title}
            aria-hidden={title ? undefined : true}
        >
            <path d="M20.5 6 3 1.2v17.6L20.5 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M20.5 8 3 5.6M20.5 10H3M20.5 12 3 14.4" fill="none" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
            <path d="M3 5.6v8.8" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
            <path d="M20 5.2h3.6a4.8 4.8 0 0 1 0 9.6H20z" fill="var(--shuttle-cork, var(--umpire))" />
        </svg>
    );
}
