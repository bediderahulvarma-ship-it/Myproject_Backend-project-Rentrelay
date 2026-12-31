export default function BrandLogo({ size = 32, showWordmark = true, onMedia = false }) {
  return (
    <span className={onMedia ? 'brand brand--on-media' : 'brand'}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="9" fill="#131926" />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke="rgba(34, 211, 238, 0.45)"
          strokeWidth="1.5"
        />
        <path
          d="M9 13.5H20.5C23.5376 13.5 26 15.9624 26 19"
          stroke="#F2F3F5"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M22.5 9.5L26.5 13.5L22.5 17.5"
          stroke="#22D3EE"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M27 22.5H15.5C12.4624 22.5 10 20.0376 10 17"
          stroke="#F2F3F5"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M13.5 26.5L9.5 22.5L13.5 18.5"
          stroke="#F59E0B"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="brand-wordmark">
          Rent<span className="brand-wordmark-accent">Relay</span>
        </span>
      )}
    </span>
  );
}
