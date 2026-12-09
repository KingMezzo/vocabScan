import { useId, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore";
import SwapHoriz from "@mui/icons-material/SwapHoriz";
import East from "@mui/icons-material/East";
import StyleOutlined from "@mui/icons-material/StyleOutlined";
import { languages, type Language } from "../domain/models";

export function LanguageBadge({ code }: { code: string }) {
  const name = languages[code as Language] ?? code;
  return (
    <span className="language-badge" role="img" aria-label={name} title={name}>
      {code === "de" ? (
        <svg viewBox="0 0 30 20" aria-hidden="true">
          <path fill="#151515" d="M0 0h30v7H0z" />
          <path fill="#d32430" d="M0 7h30v6H0z" />
          <path fill="#ffce42" d="M0 13h30v7H0z" />
        </svg>
      ) : code === "fr" ? (
        <svg viewBox="0 0 30 20" aria-hidden="true">
          <path fill="#234899" d="M0 0h10v20H0z" />
          <path fill="#fff" d="M10 0h10v20H10z" />
          <path fill="#e43d48" d="M20 0h10v20H20z" />
        </svg>
      ) : code === "en" ? (
        <svg viewBox="0 0 30 20" aria-hidden="true">
          <path fill="#234078" d="M0 0h30v20H0z" />
          <path stroke="#fff" strokeWidth="5" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#ce3545" strokeWidth="2" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#fff" strokeWidth="8" d="M15 0v20M0 10h30" />
          <path stroke="#ce3545" strokeWidth="4" d="M15 0v20M0 10h30" />
        </svg>
      ) : (
        <span className="language-code">{code.toUpperCase()}</span>
      )}
    </span>
  );
}

export function DirectionGraphic({
  source,
  target,
  reverse = false,
  mixed = false,
}: {
  source?: string;
  target?: string;
  reverse?: boolean;
  mixed?: boolean;
}) {
  const side = (code: string | undefined, back: boolean) =>
    code ? (
      <LanguageBadge code={code} />
    ) : (
      <span className="card-side">
        <StyleOutlined />
        <small>{back ? "B" : "A"}</small>
      </span>
    );
  return (
    <span className="direction-graphic">
      {side(reverse ? target : source, reverse)}
      {mixed ? <SwapHoriz aria-hidden="true" /> : <East aria-hidden="true" />}
      {side(reverse ? source : target, !reverse)}
    </span>
  );
}

export function ChoiceGroup({
  label,
  children,
  compact = false,
}: {
  label: string;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <Box role="group" aria-label={label} className="choice-section">
      <Typography component="div" variant="subtitle2" sx={{ mb: 1 }}>
        {label}
      </Typography>
      <Box className={compact ? "choice-grid compact" : "choice-grid"}>
        {children}
      </Box>
    </Box>
  );
}

export function ChoiceTile({
  label,
  icon,
  selected,
  onClick,
  description,
  disabled = false,
}: {
  label: string;
  icon: ReactNode;
  selected?: boolean;
  onClick: () => void;
  description?: string;
  disabled?: boolean;
}) {
  const descriptionId = useId();
  return (
    <Button
      className="choice-tile"
      variant="outlined"
      aria-label={label}
      aria-describedby={description ? descriptionId : undefined}
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      sx={{
        borderColor: selected ? "primary.main" : "divider",
        color: selected ? "primary.main" : "text.primary",
        bgcolor: selected ? "action.selected" : "transparent",
      }}
    >
      <Box component="span" className="choice-icon" aria-hidden="true">
        {icon}
      </Box>
      <Typography component="span" fontWeight={650}>
        {label}
      </Typography>
      {description ? (
        <Typography
          id={descriptionId}
          component="span"
          variant="body2"
          color="text.secondary"
        >
          {description}
        </Typography>
      ) : null}
      {selected ? (
        <span className="choice-check" aria-hidden="true">
          ✓
        </span>
      ) : null}
    </Button>
  );
}

export function MoreOptions({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box component="details" className="more-options">
      <Box component="summary">
        <span className="details-label">
          {icon}
          {label}
        </span>
        <ExpandMore />
      </Box>
      <Box className="details-content">{children}</Box>
    </Box>
  );
}
