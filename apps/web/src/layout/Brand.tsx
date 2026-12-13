import { Link } from "react-router-dom";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <span className="brand-mark" aria-hidden="true">
        X
      </span>
      ExoKortex
    </Link>
  );
}
