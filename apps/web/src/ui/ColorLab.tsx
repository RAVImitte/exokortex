import { useEffect, useState } from "react";
import {
  normalizeHex,
  paletteFields,
  resetPalette,
  setPaletteColor,
  usePalette,
} from "../palette.js";

export function ColorFields() {
  const palette = usePalette();
  return (
    <div className="color-fields">
      {paletteFields.map((field) => (
        <ColorRow
          key={field.key}
          label={field.label}
          hint={field.hint}
          value={palette[field.key]}
          onChange={(value) => setPaletteColor(field.key, value)}
        />
      ))}
      <button type="button" className="color-reset" onClick={resetPalette}>
        Reset colors
      </button>
    </div>
  );
}

function ColorRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  return (
    <label className="color-row">
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <input
        className="color-hex"
        aria-label={`${label} hex`}
        value={text}
        spellCheck={false}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const color = normalizeHex(next);
          if (color) onChange(color);
        }}
      />
    </label>
  );
}
