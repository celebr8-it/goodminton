const letterO = "M40 24a39 39 0 1 0 0 78 39 39 0 1 0 0-78Zm0 19a17.3 20 0 1 0 0 40 17.3 20 0 1 0 0-40Z";
const letterN = "M5 26h21v9c5-7 13-11 23-11 17 0 27 11 27 31v45H54V58c0-10-4-15-12-15-9 0-15 6-15 17v40H5Z";

export default function GoodmintonLogo({ dark = false, large = false }) {
    const violet = dark ? '#998BFF' : '#4934ED';
    const mint = dark ? '#32E0BA' : '#0DBFA2';

    return (
        <svg
            role="img"
            aria-label="Goodminton"
            viewBox="0 0 852 146"
            width={large ? 340 : 170}
            style={{ display: 'block', height: 'auto', maxWidth: '100%', minWidth: 0 }}
        >
            <g transform="scale(2.28) translate(30 34)" fill={violet}>
                <g transform="rotate(45)">
                    <path d="M0 14V30.35" stroke={violet} strokeWidth="3.9" />
                    <rect x="-4" y="24.85" width="8" height="14.5" rx="2.3" />
                </g>
                <g transform="scale(.741)">
                    {/* Omit the strings at header size to keep the G legible. */}
                    {large && (
                        <path fill="none" stroke={violet} strokeWidth="1.5" opacity=".52"
                            d="M-14 1 0 15M-14-6 6 14M-10-9 6 7M-7-13 6 0M0-13 11-2M7-13 10-10M-14-1-1-14M-14 6 6-14M-12 11 9.5-10.5M-6 12 9-3M0 13 12 1" />
                    )}
                    <path d="M17.75-13.6 10.5-7.55C7.6-13.05-.6-12.95-6.9-6.65-14.1.55-13.15 11.6-4.15 11.6Q4.4 11.6 9.2 4.2H-1V-3.7H19.2C17.5 9.7 5.3 20.6-7.2 20.6-24.1 20.6-24.8-.6-13.1-13.1-2.75-24.15 13.45-23.25 17.75-13.6Z" />
                    <g transform="translate(-18.5 -45.5)">
                        <path d="M4.1 27.38 12.8 6Q14.8 1 20 1H27Q32 1 30 6L23.1 21.21A23 23 0 0 0 4.1 27.38Z" />
                        <path fill={mint} d="M27.1 22.12 35.15 5.95Q37.3 1.7 41.4 4.2Q47.6 7.8 52 12.1Q55 15 51.4 18L37.62 29.22A23 23 0 0 0 27.1 22.12Z" />
                        <path d="M40 32.64 55.1 22.2Q59.8 19 61.1 24.4L62.85 31.8Q64 36.9 59.2 39L42.85 46.62A23 23 0 0 0 40 32.64Z" />
                    </g>
                </g>
            </g>
            <g transform="translate(179 34) scale(.8) skewX(-7)" fill={dark ? '#F8FAFC' : '#101936'} fillRule="evenodd">
                <path d="M92 16 75.5 30.5C70 23 62 19 52 19 35 19 23 32 23 50s12 31 30 31c13 0 23-7 25.5-20H51V42h50q1 5 1 10c0 29-20 50-50 50C22 102 0 80 0 50S22-2 52-2Q77-2 92 16Z" />
                <path transform="translate(108 0)" d={letterO} />
                <path transform="translate(193 0)" d={letterO} />
                <path transform="translate(278 0)" d="M58 -3h22v103H59v-9c-5 7-13 11-23 11C16 102 1 86 1 63s15-39 35-39c10 0 17 4 22 10Zm-17 46a18 20 0 1 0 0 40 18 20 0 1 0 0-40Z" />
                <path transform="translate(366 0)" d="M5 26h21v9c5-7 12-11 22-11 11 0 18 4 23 12 6-8 14-12 25-12 17 0 27 11 27 31v45h-22V58c0-10-4-15-12-15s-14 6-14 17v40H53V58c0-10-4-15-12-15s-14 6-14 17v40H5Z" />
                <path transform="translate(502 0)" d="M0 26h22v74H0Z" />
                <circle fill={mint} cx="513" cy="4" r="12.5" />
                <path transform="translate(533 0)" d={letterN} />
                <path transform="translate(616 0)" d="M11 7h22v19h19v18H33v28q0 10 10 10 4 0 9-2v19q-7 3-16 3-25 0-25-26V44H0V26h11Z" />
                <path transform="translate(674 0)" d={letterO} />
                <path transform="translate(759 0)" d={letterN} />
            </g>
        </svg>
    );
}
