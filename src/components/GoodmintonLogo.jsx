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
            <g transform="scale(2.28)" fill={violet}>
                <path d="M22 39 17.7 43.3A7.8 7.8 0 1 0 22.2 52H15v-6h14l4.6 4.6-8 8A14.14 14.14 0 0 1 5.6 38.6l8-8Z" />
                <path d="M16 28 19 6Q19.7 1 24.5 1H33Q38 1 35.5 5.5L21.3 33.3Z" />
                <path fill={mint} d="M23.8 35.8 40 6.4Q42 3 45.5 5.5Q53.5 11 58.5 18.5Q61 22 57.6 24L28.2 40.2Z" />
                <path d="M30.7 42.7 58.5 28.5Q63 26 63 31V39.5Q63 44.3 58 45L36 48Z" />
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
