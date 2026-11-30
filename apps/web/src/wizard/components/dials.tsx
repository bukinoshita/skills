"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useId,
} from "react";
import { readDial } from "../dials";
import type {
  Dial,
  DialOf,
  DialValue,
  DialValues,
  EmailTheme,
} from "../schema";
import styles from "../wizard.module.css";

type DialsProps = {
  readonly dials: readonly Dial[];
  readonly values: DialValues;
  // the theme that bound dials read their starting point from.
  readonly theme?: EmailTheme;
  readonly onChange: (dial: Dial, value: DialValue) => void;
};

type ControlProps<Type extends Dial["type"], Value> = {
  readonly dial: DialOf<Type>;
  readonly value: Value;
  readonly onChange: (value: Value) => void;
};

type Point = { readonly x: number; readonly y: number };

// React's style type has no room for custom properties.
const variables = (values: Record<`--${string}`, number>) =>
  values as CSSProperties;

const Slider = ({ dial, value, onChange }: ControlProps<"slider", number>) => (
  <label
    className={styles.slider}
    style={variables({
      "--portion": (value - dial.min) / (dial.max - dial.min || 1),
    })}
  >
    <span className={styles.dialLabel}>{dial.label}</span>
    <span className={styles.dialValue}>
      {value}
      {dial.unit}
    </span>
    <input
      type="range"
      min={dial.min}
      max={dial.max}
      step={dial.step ?? 1}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className={styles.sliderInput}
    />
  </label>
);

const Segmented = ({
  dial,
  value,
  onChange,
}: ControlProps<"segmented", string>) => {
  const name = useId();

  return (
    <div role="radiogroup" aria-label={dial.label} className={styles.segmented}>
      <span className={styles.dialLabel}>{dial.label}</span>

      <span className={styles.segments}>
        {dial.options.map((option) => (
          <label key={option.id} className={styles.segment}>
            <input
              type="radio"
              name={name}
              checked={option.id === value}
              onChange={() => onChange(option.id)}
              className={styles.visuallyHidden}
            />
            {option.label}
          </label>
        ))}
      </span>
    </div>
  );
};

// The knob sweeps three quarters of a turn, like a volume dial: the first
// option sits at seven o'clock and the last at five.
const sweep = 270;

const Radial = ({ dial, value, onChange }: ControlProps<"radial", string>) => {
  const name = useId();
  const { options } = dial;
  const angleOf = (index: number) =>
    (sweep * index) / (options.length - 1) - sweep / 2;
  const selected = Math.max(
    0,
    options.findIndex(({ id }) => id === value),
  );

  // Dragging anywhere on the knob turns it to the option nearest the pointer.
  const turn = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1) {
      return;
    }

    const box = event.currentTarget.getBoundingClientRect();
    const across = event.clientX - (box.left + box.width / 2);
    const up = box.top + box.height / 2 - event.clientY;
    const pointed = (Math.atan2(across, up) * 180) / Math.PI;
    const nearest = options.reduce(
      (best, _, index) =>
        Math.abs(angleOf(index) - pointed) < Math.abs(angleOf(best) - pointed)
          ? index
          : best,
      0,
    );
    const option = options[nearest];

    if (option && option.id !== value) {
      onChange(option.id);
    }
  };

  return (
    <div role="radiogroup" aria-label={dial.label} className={styles.radial}>
      <div className={styles.dialHeader}>
        <span className={styles.dialLabel}>{dial.label}</span>
        <span className={styles.dialValue}>{options[selected]?.label}</span>
      </div>

      <div className={styles.radialStage}>
        <div
          aria-hidden="true"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            turn(event);
          }}
          onPointerMove={turn}
          className={styles.knob}
          style={variables({ "--angle": angleOf(selected) })}
        />

        {options.map((option, index) => {
          const radians = (angleOf(index) * Math.PI) / 180;
          const across = Math.sin(radians);
          const side =
            across < -0.25 ? "left" : across > 0.25 ? "right" : "center";

          return (
            <label
              key={option.id}
              data-side={side}
              className={styles.stop}
              style={variables({ "--across": across, "--up": Math.cos(radians) })}
            >
              <input
                type="radio"
                name={name}
                checked={index === selected}
                onChange={() => onChange(option.id)}
                className={styles.visuallyHidden}
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </div>
  );
};

const clamp = (value: number) =>
  Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

const Pad = ({ dial, value, onChange }: ControlProps<"pad", Point>) => {
  const move = (x: number, y: number) => onChange({ x: clamp(x), y: clamp(y) });

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1) {
      return;
    }

    const box = event.currentTarget.getBoundingClientRect();

    move(
      (event.clientX - box.left) / box.width,
      1 - (event.clientY - box.top) / box.height,
    );
  };

  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, readonly [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const by = moves[event.key];

    if (by) {
      event.preventDefault();
      move(value.x + by[0], value.y + by[1]);
    }
  };

  return (
    <div className={styles.padDial}>
      <div className={styles.dialHeader}>
        <span className={styles.dialLabel}>{dial.label}</span>
        <span className={styles.dialValue}>
          {value.x.toFixed(2)} {value.y.toFixed(2)}
        </span>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label={dial.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value.x * 100)}
        aria-valuetext={`${Math.round(value.x * 100)}% toward ${dial.x[1]}, ${Math.round(value.y * 100)}% toward ${dial.y[1]}. arrow keys move it.`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={drag}
        onKeyDown={nudge}
        className={styles.pad}
        style={variables({ "--x": value.x, "--y": value.y })}
      >
        <span data-end="left" className={styles.padEnd}>
          {dial.x[0]}
        </span>
        <span data-end="right" className={styles.padEnd}>
          {dial.x[1]}
        </span>
        <span data-end="top" className={styles.padEnd}>
          {dial.y[1]}
        </span>
        <span data-end="bottom" className={styles.padEnd}>
          {dial.y[0]}
        </span>
        <span className={styles.padDot} />
      </div>
    </div>
  );
};

const Color = ({ dial, value, onChange }: ControlProps<"color", string>) => (
  <label className={styles.colorDial}>
    <span className={styles.dialLabel}>{dial.label}</span>
    <span className={styles.dialValue}>{value}</span>
    <input
      type="color"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={styles.colorInput}
    />
  </label>
);

// The one place a dial type meets its control. A value of the wrong shape for
// the dial falls back to the dial's own default.
const Control = ({
  dial,
  value,
  onChange,
}: {
  readonly dial: Dial;
  readonly value: DialValue | undefined;
  readonly onChange: (value: DialValue) => void;
}) => {
  const text = typeof value === "string" ? value : undefined;

  switch (dial.type) {
    case "slider":
      return (
        <Slider
          dial={dial}
          value={typeof value === "number" ? value : dial.min}
          onChange={onChange}
        />
      );
    case "segmented":
      return (
        <Segmented
          dial={dial}
          value={text ?? dial.options[0]?.id ?? ""}
          onChange={onChange}
        />
      );
    case "radial":
      return (
        <Radial
          dial={dial}
          value={text ?? dial.options[0]?.id ?? ""}
          onChange={onChange}
        />
      );
    case "pad":
      return (
        <Pad
          dial={dial}
          value={typeof value === "object" ? value : { x: 0.5, y: 0.5 }}
          onChange={onChange}
        />
      );
    case "color":
      return <Color dial={dial} value={text ?? "#000000"} onChange={onChange} />;
  }
};

export const Dials = ({ dials, values, theme, onChange }: DialsProps) => (
  // no heading: a stack of dials beside the email says what it is for.
  <aside aria-label="fine tune" className={styles.dials}>
    {dials.map((dial) => (
      <Control
        key={dial.id}
        dial={dial}
        value={readDial(dial, values, theme)}
        onChange={(value) => onChange(dial, value)}
      />
    ))}
  </aside>
);
