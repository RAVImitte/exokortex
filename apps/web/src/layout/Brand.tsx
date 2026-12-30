import { Link } from "react-router-dom";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M9 5h22v20H9zM12 7v3h3V7zm6.5 0v3h3V7zM25 7v3h3V7zM12 20v3h3v-3zm6.5 0v3h3v-3zM25 20v3h3v-3z"
        />
        <path
          d="M6 8C13-1 37 0 38 14S21 30 10 26-2 12 11 5"
          fill="none"
          stroke="var(--grease)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      ExoKortex
    </Link>
  );
}
